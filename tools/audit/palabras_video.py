#!/usr/bin/env python
"""
Distancia, encuadre y cuadros por segundo del banco de palabras (N02, D-PN-13.18), con videos de PopSign (CC BY 4.0, piloto `val`).
Pega cada video en un cuadro de 960x540, como el de la cámara de la app, y extrae los puntos con el mismo Holistic y el mismo adaptador
que el entrenamiento (la paridad con el navegador se mide aparte). Los cuadros solo viven en memoria. Escribe, fuera de git,
<datos>/derived/palabras_n02/pop_<condición>.{f16,json}.

  /home/seven/asl/.venv/bin/python tools/audit/palabras_video.py [--por-grupo 6] [--procesos 6] [--solo d30,d20]     (~8 min las 7)
"""
import argparse
import hashlib
import json
import os
import sys
import tarfile
import tempfile
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

os.environ.setdefault("GLOG_minloglevel", "2")
import numpy as np  # noqa: E402

sys.path.insert(0, str(Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts"))
D = Path(os.environ.get("ASL_DATA_ROOT", "/mnt/datos/asl-datset"))
OUT = D / "derived" / "palabras_n02"
TAR = Path(os.environ.get("POPSIGN_VAL", "/mnt/datos/xodec_datos/adquisicion_20261013_001/popsign_piloto_ccby/game/val"))
W, H = 960, 540
# ancho de hombros (fracción del ancho), altura de los hombros (fracción del alto), corrida hasta el borde, cuadros por segundo
COND = {"d30": (.30, .65, False, 30), "d20": (.20, .65, False, 30), "d13": (.13, .65, False, 30), "corrida": (.30, .65, True, 30),
        "baja": (.30, .85, False, 30), "d30_15": (.30, .65, False, 15), "d30_8": (.30, .65, False, 8)}


def poses(items, frames):
    """Mediana por video de los hombros (x, y normalizadas) y de qué lado está la mano que se ve."""
    x = np.memmap(OUT / "popsign.f16", np.float16, "r").reshape(-1, 132, 3)
    out = {}
    for it in items:
        s = np.asarray(x[it["off"]:it["off"] + it["T"]], np.float32)
        l, r = np.nanmedian(s[:, 53, :2], 0), np.nanmedian(s[:, 54, :2], 0)
        izq = np.mean(~np.isnan(s[:, 0, 0])) > np.mean(~np.isnan(s[:, 21, 0]))
        out[it["id"]] = (l, r, bool(izq))
    return out


def work(job):
    os.nice(10)
    import cv2
    cv2.setNumThreads(1)
    from pose_extractor import MediaPipeHolisticExtractor
    it, (l, r, izq), conds = job
    g, name = it["id"].split(":", 1)[1].split("/")
    with tarfile.open(TAR / f"{g}.tar") as t:
        data = t.extractfile(next(m for m in t.getmembers() if m.name.endswith(f"/{name}.mp4") or m.name == f"{g}/{name}")).read()
    with tempfile.NamedTemporaryFile(suffix=".mp4", dir="/dev/shm") as f:
        f.write(data); f.flush()
        cap, frames = cv2.VideoCapture(f.name), []
        while True:
            ok, fr = cap.read()
            if not ok:
                break
            frames.append(cv2.resize(fr, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
        cap.release()
    h, w = frames[0].shape[:2]
    sw, cx, cy = abs(l[0] - r[0]) * w, (l[0] + r[0]) / 2 * w, (l[1] + r[1]) / 2 * h
    res = {}
    for c in conds:
        frac, alto, corrida, fps = COND[c]
        s = frac * W / sw
        x0, y0 = W / 2 - cx * s, alto * H - cy * s
        if corrida:                                  # el hombro del lado que firma queda justo en el borde
            hx = (l if izq else r)[0] * w * s + x0
            x0 += (W - hx) if hx > W / 2 else -hx
        M, idx, k = np.float32([[s, 0, x0], [0, s, y0]]), [], 0.0
        while round(k) < len(frames):
            idx.append(round(k)); k += 30 / fps
        # achicar antes con INTER_AREA evita el dentado de warpAffine
        z = min(1.0, max(s, .05))
        P = np.float32([[s / z, 0, x0], [0, s / z, y0]])
        seq = ((cv2.warpAffine(cv2.resize(frames[i], None, fx=z, fy=z, interpolation=cv2.INTER_AREA) if z < 1 else frames[i], P, (W, H)),
                int(i * 1000 / 30)) for i in idx)
        res[c] = (MediaPipeHolisticExtractor()._run_video(seq)[:, :, :3], idx)
        del M
    return it["id"], res


def main(a):
    src = json.loads((OUT / "popsign.json").read_text())
    groups = {}
    for it in src["items"]:
        groups.setdefault((it["persona"], it["y"]), []).append(it)
    items = [it for g in groups.values() for it in sorted(g, key=lambda x: hashlib.sha256(x["id"].encode()).hexdigest())[:a.por_grupo]]
    conds = a.solo.split(",") if a.solo else list(COND)
    P, t0, got = poses(items, None), time.time(), {}
    with ProcessPoolExecutor(a.procesos) as ex:
        for n, (i, r) in enumerate(ex.map(work, [(it, P[it["id"]], conds) for it in items])):
            got[i] = r
            if n % 20 == 0:
                print(n, "/", len(items), f"{time.time() - t0:.0f} s", flush=True)
    for c in conds:
        rows, off = [], 0
        with open(OUT / f"pop_{c}.f16", "wb") as f:
            for it in items:
                x, idx = got[it["id"]][c]
                f.write(np.ascontiguousarray(x, "<f2").tobytes())
                rows.append({**{k: it[k] for k in ("id", "persona", "mitad", "y")}, "off": off, "T": len(x), "idx": idx})
                off += len(x)
        (OUT / f"pop_{c}.json").write_text(json.dumps({"fuente": f"PopSign val, {c}", "fps": COND[c][3], "w": W, "h": H, "items": rows}))
    print("listo", len(items), "videos", f"{time.time() - t0:.0f} s")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--por-grupo", type=int, default=6)
    ap.add_argument("--procesos", type=int, default=6)
    ap.add_argument("--solo", default="")
    main(ap.parse_args())
