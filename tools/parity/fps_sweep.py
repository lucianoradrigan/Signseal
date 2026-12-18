#!/usr/bin/env python
"""
I2.8 — fps frente a tracking (regla preregistrada en docs/decisiones.md, D-I2-0x).

Para cada vídeo de la lista de paridad con hash (PopSign piloto, split val, CC BY 4.0) se corre MediaPipe Holistic
(Python, mediapipe 1.1.0, modo VIDEO con marcas de tiempo reales) sobre todos los frames, 1 de cada 2 (≈ 15 fps) y
1 de cada 3 (≈ 10 fps). Cada salida se lleva a la rejilla de 30 fps con el mismo remuestreo por marcas de tiempo del
navegador (TimeResampler, E14) y entra al preprocesado online + segmento + 96 + M2, como en tools/parity/eval.py.

Mide: (1) diferencia de landmarks frente a la pasada completa (en tamaños de mano, por parte, frames con ambas
detecciones) y tasas de detección; (2) acuerdo de top-1 de M2 con la pasada completa; (3) top-1 frente a la etiqueta.
Los frames solo viven en memoria; no se escribe ningún frame ni landmark: solo out/fps_sweep.json con métricas.

Uso:  /home/seven/asl/.venv/bin/python tools/parity/fps_sweep.py
"""
import argparse
import hashlib
import json
import os
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from prep import PKG, XODEC_DATA, decode, read_bytes  # noqa: E402
from eval import iso, m2_features  # noqa: E402
from pose_extractor import MediaPipeHolisticExtractor  # noqa: E402

PARTS = {"mano_izq": slice(0, 21), "mano_der": slice(21, 42), "pose": slice(42, 67), "cara": slice(67, 132)}


def resample30(x, ts, fps=30.0, max_gap_ms=250.0):
    """Puerto de packages/vision/src/resample.ts (TimeResampler): x [T,K,4], ts ms → rejilla t0 + k/30 s."""
    out = [x[0]]
    t0, dt, k = ts[0], 1000.0 / fps, 1
    for i in range(1, len(x)):
        p_ts, c_ts = ts[i - 1], ts[i]
        if c_ts <= p_ts:
            continue
        while True:
            tk = t0 + k * dt
            if tk > c_ts + 1e-6:
                break
            if c_ts - p_ts > max_gap_ms:
                out.append(np.full_like(x[i], np.nan))
            else:
                w = (tk - p_ts) / (c_ts - p_ts)
                out.append(x[i - 1] if w <= 1e-6 else (1 - w) * x[i - 1] + w * x[i])
            k += 1
    return np.stack(out).astype(np.float32)


def lm_diff(a, b, w, h):
    """a, b [T,132,4] en la misma rejilla → por parte: mediana/p95 de distancia en tamaños de mano, tasas de detección."""
    T = min(len(a), len(b))
    a, b = a[:T], b[:T]
    A, B = iso(a, w, h), iso(b, w, h)
    hs = []
    for s in (slice(0, 21), slice(21, 42)):
        z = np.linalg.norm(A[:, s][:, 9] - A[:, s][:, 0], axis=-1)
        hs.append(z[~np.isnan(z)])
    ref = float(np.median(np.concatenate(hs))) if sum(len(x) for x in hs) else np.nan
    out = {}
    for name, s in PARTS.items():
        da, db = ~np.isnan(a[:, s, 0]).any(1), ~np.isnan(b[:, s, 0]).any(1)
        both = da & db
        d = (np.linalg.norm(A[both][:, s] - B[both][:, s], axis=-1) / ref).ravel() if both.any() else np.zeros(0)
        out[name] = {"det_full": float(da.mean()), "det_sub": float(db.mean()), "n": int(both.sum()),
                     "med": float(np.median(d)) if len(d) else None, "p95": float(np.percentile(d, 95)) if len(d) else None}
    return out


def main(a):
    import onnxruntime as ort
    man = json.loads((PKG / "manifest.json").read_text())
    classes = man["modelos"]["m2_palabras_v4"]["classes"]
    lex = json.loads((PKG / "datos" / "lexico.json").read_text())["senas"]
    by_gloss = {s["glosa"]: s["sign_id"] for s in lex}
    s2 = ort.InferenceSession(str(PKG / "modelos" / "m2_palabras_v4.onnx"), providers=["CPUExecutionProvider"])
    vids = json.loads(Path(a.list).read_text())["videos"]
    rows = []
    t_start = time.time()
    for v in vids[: a.n or None]:
        data = read_bytes(v["path_xodec"], XODEC_DATA)
        if hashlib.sha256(data).hexdigest() != v["video_sha256"]:
            raise SystemExit(f"{v['id']}: SHA-256 distinto")
        frames, ts, fps = decode(data, Path(v["path_xodec"].split("::")[-1]).suffix, True)
        h, w = frames[0].shape[:2]
        gloss = v["path_xodec"].split("::")[-1].split("/")[0]
        label = by_gloss.get(gloss)
        r = {"id": v["id"], "gloss": gloss, "label": label, "n_frames": len(frames), "fps_video": fps, "by_stride": {}}
        full30 = None
        for stride in (1, 2, 3):
            fr, tt = frames[::stride], ts[::stride]
            t0 = time.time()
            lm = MediaPipeHolisticExtractor()._run_video(zip(fr, tt)).astype(np.float32)
            ms = (time.time() - t0) * 1000 / len(fr)
            g = resample30(lm, np.asarray(tt, np.float64))
            if stride == 1:
                full30 = g
            x, valid = m2_features(g, {"fps": 30.0, "width": w, "height": h, "source": v["source"]}, "right")
            p = s2.run(["probs"], {"features": x, "valid": valid})[0][0]
            top = classes[int(p.argmax())]
            r["by_stride"][stride] = {"fps_eff": fps / stride, "frames": len(fr), "ms_per_frame": ms, "top1": top,
                                      "p_top1": float(p.max()), "p_label": float(p[classes.index(label)]) if label in classes else None,
                                      "correct": top == label, "lm": lm_diff(full30, g, w, h) if stride > 1 else None}
        rows.append(r)
        print(v["id"][:50], gloss, {s: (d["top1"] == r["by_stride"][1]["top1"], d["correct"]) for s, d in r["by_stride"].items()}, flush=True)
    summ = {}
    n = len(rows)
    acc1 = sum(r["by_stride"][1]["correct"] for r in rows) / n
    for s in (1, 2, 3):
        agree = sum(r["by_stride"][s]["top1"] == r["by_stride"][1]["top1"] for r in rows) / n
        acc = sum(r["by_stride"][s]["correct"] for r in rows) / n
        lm = {}
        if s > 1:
            for part in PARTS:
                meds = [r["by_stride"][s]["lm"][part]["med"] for r in rows if r["by_stride"][s]["lm"][part]["med"] is not None]
                lm[part] = {"med_of_med": float(np.median(meds)) if meds else None,
                            "det_full": float(np.mean([r["by_stride"][s]["lm"][part]["det_full"] for r in rows])),
                            "det_sub": float(np.mean([r["by_stride"][s]["lm"][part]["det_sub"] for r in rows]))}
        summ[s] = {"fps_eff_med": float(np.median([r["by_stride"][s]["fps_eff"] for r in rows])), "agree_top1_vs_full": agree,
                   "top1_vs_label": acc, "loss_points_vs_full": (acc1 - acc) * 100, "lm": lm}
    rule = summ[2]["agree_top1_vs_full"] >= 0.95 and summ[2]["loss_points_vs_full"] <= 1.0
    res = {"n_videos": n, "lista": str(a.list), "mediapipe": "python 1.1.0 (CPU, modo VIDEO, marcas reales)", "summary": summ,
           "regla": "15 fps válido si acuerdo top-1 ≥ 0,95 y top-1 pierde ≤ 1 punto frente a 30 fps", "regla_cumple": rule,
           "segundos": time.time() - t_start, "videos": rows}
    (HERE / "out" / "fps_sweep.json").write_text(json.dumps(res, indent=1, default=float))
    print(json.dumps({k: v for k, v in res.items() if k != "videos"}, indent=1, default=float))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--list", default=str(PKG / "paridad" / "videos_ci_distribuibles.json"))
    ap.add_argument("--n", type=int, default=0)
    main(ap.parse_args())
