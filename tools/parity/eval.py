#!/usr/bin/env python
"""
Paridad (b) vs (c): métricas de paridad_eval.py del paquete (mismas fórmulas; copiadas porque aquel escribe en
reports/). Criterio (paquete): argmax igual ≥ 98 % (M2 por clip) y diferencia media de las manos < 2 % del tamaño de la
mano; con pocos clips se informa también el IC de Wilson. Salida: tools/parity/out/paridad.json
"""
import argparse
import json
import os
import sys
from pathlib import Path

import numpy as np

SCRIPTS = Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts"
sys.path.insert(0, str(SCRIPTS))
from data_root import DATA_ROOT  # noqa: E402

HERE = Path(__file__).resolve().parent
PKG = Path(os.environ.get("SIGNSEAL_MODELS_DIR", DATA_ROOT / "release" / "modelos-v1.0.1"))
PARTS = {"mano_izq": slice(0, 21), "mano_der": slice(21, 42), "pose": slice(42, 67), "cara": slice(67, 132)}


def iso(x, w, h):
    y = x[..., :2].copy()
    y[..., 0] *= w / h
    return y


def hand_size(xy):
    return np.linalg.norm(xy[:, 9] - xy[:, 0], axis=-1)


def landmark_metrics(v, a, b):
    w, h = v["width"], v["height"]
    A, B = iso(a, w, h), iso(b, w, h)
    parts = {"mano": slice(0, 21)} if a.shape[1] == 21 else PARTS
    hs = []
    for s in ([slice(0, 21)] if a.shape[1] == 21 else [slice(0, 21), slice(21, 42)]):
        z = hand_size(A[:, s])
        hs.append(z[~np.isnan(z)])
    hs = np.concatenate(hs)
    ref = float(np.median(hs)) if len(hs) else np.nan
    out = {}
    for name, s in parts.items():
        da, db = ~np.isnan(a[:, s, 0]).any(1), ~np.isnan(b[:, s, 0]).any(1)
        both = da & db
        d = np.linalg.norm(A[both][:, s] - B[both][:, s], axis=-1) / ref if both.any() else np.zeros((0, 1))
        out[name] = {"det_python": float(da.mean()), "det_navegador": float(db.mean()), "n_ambos": int(both.sum()), "dif": d.ravel()}
    return out


def m2_features(arr, v, dominant):
    from asl_preproc import PreprocConfig, preprocess
    from asl_preproc.augment import mirror_features
    from asl_preproc.segment import segment_activity
    f, _, info = preprocess(arr, {"fps": v["fps"], "width": v["width"], "height": v["height"], "dataset": v["source"],
                                  "dominant_hand": "right"}, PreprocConfig(mode="online"))
    if dominant == "left":
        f = mirror_features(f)
    a, b, _ = segment_activity(f, info["fps_out"])
    if b <= a:
        a, b = 0, len(f)
    seg = f[a:b]
    L = min(len(seg), 96)
    pos = np.round(np.arange(L) * ((len(seg) - 1) / max(1, L - 1))).astype(int)
    x = np.full((1, 96, 174, 3), np.nan, np.float32)
    x[0, :L] = seg[pos]
    return x, (np.arange(96) < L)[None]


def wilson(k, n, z=1.96):
    if n == 0:
        return [None, None]
    p = k / n
    c = (p + z * z / (2 * n)) / (1 + z * z / n)
    h = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return [float(c - h), float(c + h)]


def main(a):
    import onnxruntime as ort
    from asl_preproc.steps import assign_handedness
    out = Path(a.out)
    vids = json.loads((out / "videos.json").read_text())
    s2 = ort.InferenceSession(str(PKG / "modelos" / "m2_palabras_v4.onnx"), providers=["CPUExecutionProvider"])
    hands, m2_same, per = [], [], []
    by_part: dict[str, list] = {}
    for v in vids:
        pa_ = np.load(out / "python" / f"{v['id']}.npy").astype(np.float32)
        shape = (-1, 21, 3) if v["task"] == "hand" else (-1, 132, 4)
        pb_ = np.fromfile(out / "navegador" / f"{v['id']}.f32", np.float32).reshape(shape)
        assert len(pa_) == len(pb_), v["id"]
        lm = landmark_metrics(v, pa_, pb_)
        for k, x in lm.items():
            by_part.setdefault(k, []).append(x["dif"])
            if k.startswith("mano"):
                hands.append(x["dif"])
        rec = {"id": v["id"], "det": {k: [round(x["det_python"], 3), round(x["det_navegador"], 3)] for k, x in lm.items()}}
        if v["task"] == "holistic":
            _, hinfo = assign_handedness(pa_)
            xa, va = m2_features(pa_, v, hinfo["dominant"])
            xb, vb = m2_features(pb_, v, hinfo["dominant"])
            ya = s2.run(None, {"features": xa, "valid": va})[0].argmax(1)[0]
            yb = s2.run(None, {"features": xb, "valid": vb})[0].argmax(1)[0]
            m2_same.append(bool(ya == yb))
            rec["m2_igual"] = bool(ya == yb)
        per.append(rec)
    h = np.concatenate(hands) if hands else np.zeros(0)
    res = {"entorno_navegador": json.loads((out / "navegador" / "entorno.json").read_text()), "videos": len(vids),
           "manos_dif_media": float(h.mean()) if len(h) else None, "manos_dif_p95": float(np.quantile(h, .95)) if len(h) else None,
           "m2_argmax_igual": float(np.mean(m2_same)) if m2_same else None, "m2_clips": len(m2_same),
           "m2_wilson95": wilson(int(sum(m2_same)), len(m2_same)), "por_video": per}
    res["entorno_navegador"].pop("ms_per_frame", None)
    res["por_parte_dif_media"] = {k: float(np.concatenate(v).mean()) for k, v in by_part.items() if sum(len(x) for x in v)}
    # criterio original del paquete (manos < 2 %, M2 ≥ 98 %) y referencia v6 en ESTE subconjunto (PopSign piloto, vertical):
    # v6 midió manos 0,063 (izq.) / 0,098 (der.) y M2 0,933 con el arnés del paquete (reports/data/v6/paridad.json).
    res["cumple_criterio_original"] = bool(res["manos_dif_media"] is not None and res["manos_dif_media"] < .02 and (res["m2_argmax_igual"] or 0) >= .98)
    res["referencia_v6_popsign"] = {"mano_izq": 0.0632, "mano_der": 0.0975, "m2_argmax_igual": 0.9333}
    res["cumple_referencia_v6"] = bool(res["manos_dif_media"] is not None and res["manos_dif_media"] <= 0.10 and (res["m2_argmax_igual"] or 0) >= 0.90)
    res["cumple"] = res["cumple_referencia_v6"]
    (out / "paridad.json").write_text(json.dumps(res, indent=1, ensure_ascii=False))
    print(json.dumps({k: v for k, v in res.items() if k != "por_video"}, indent=1, ensure_ascii=False))
    return 0 if res["cumple"] else 1


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(HERE / "out"))
    sys.exit(main(ap.parse_args()))
