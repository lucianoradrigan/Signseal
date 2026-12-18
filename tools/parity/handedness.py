#!/usr/bin/env python
"""
I2.8 (D-I1-12) — ¿cómo etiqueta MediaPipe JS (HandLandmarker) la mano en una imagen SIN espejo?

Verdad anatómica: MediaPipe Holistic (Python) sobre los mismos frames; la mano que ve HandLandmarker se asigna a la
muñeca de la pose más cercana (15 = izquierda de la persona, 16 = derecha). Se prueba con los frames originales y con
los mismos frames espejados (cv2.flip): en el espejado la mano anatómica es la misma, pero la imagen es la de una
cámara "selfie". Frames (con personas) en un directorio temporal que se borra siempre; solo queda out/handedness.json.

Uso: /home/seven/asl/.venv/bin/python tools/parity/handedness.py   (requiere el servidor de desarrollo en :5173)
"""
import hashlib
import json
import shutil
import subprocess
import tempfile
from collections import Counter
from pathlib import Path

import cv2
import numpy as np

from prep import PKG, XODEC_DATA, decode, read_bytes
from pose_extractor import MediaPipeHolisticExtractor

HERE = Path(__file__).resolve().parent
NODE = str(Path.home() / ".local/node/node-v24.21.0-linux-x64/bin/node")


def main():
    vids = json.loads((PKG / "paridad" / "videos_ci_distribuibles.json").read_text())["videos"]
    tmp = Path(tempfile.mkdtemp(prefix="signseal-hand-", dir="/dev/shm" if Path("/dev/shm").exists() else None))
    try:
        meta, truth = [], {}
        for v in vids:
            data = read_bytes(v["path_xodec"], XODEC_DATA)
            assert hashlib.sha256(data).hexdigest() == v["video_sha256"]
            frames, ts, _ = decode(data, Path(v["path_xodec"].split("::")[-1]).suffix, True)
            hol = MediaPipeHolisticExtractor()._run_video(zip(frames, ts)).astype(np.float32)
            for kind in ("orig", "mirror"):
                vid = f"{v['id']}__{kind}"
                d = tmp / vid
                d.mkdir()
                for i, fr in enumerate(frames):
                    cv2.imwrite(str(d / f"{i:05d}.png"), cv2.flip(fr, 1) if kind == "mirror" else fr, [cv2.IMWRITE_PNG_COMPRESSION, 1])
                wl, wr = hol[:, 42 + 15, :2].copy(), hol[:, 42 + 16, :2].copy()
                if kind == "mirror":
                    wl[:, 0], wr[:, 0] = 1 - wl[:, 0], 1 - wr[:, 0]
                truth[vid] = (wl, wr)
                meta.append({"id": vid, "task": "hand", "n_frames": len(frames), "ts": ts, "width": int(frames[0].shape[1]), "height": int(frames[0].shape[0])})
        (tmp / "videos.json").write_text(json.dumps(meta))
        subprocess.run([NODE, str(HERE / "handedness.mjs"), "--frames", str(tmp)], check=True)
        labels = json.loads((tmp / "labels.json").read_text())
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    res = {}
    for kind in ("orig", "mirror"):
        c = Counter()
        for vid, lab in labels.items():
            if not vid.endswith(kind):
                continue
            wl, wr = truth[vid]
            for t, o in enumerate(lab):
                if not o or not o["label"] or np.isnan(wl[t, 0]) or np.isnan(wr[t, 0]):
                    continue
                w = np.asarray(o["wrist"])
                dl, dr = np.linalg.norm(w - wl[t]), np.linalg.norm(w - wr[t])
                if min(dl, dr) > 0.15 or abs(dl - dr) < 0.05:          # asignación dudosa: no cuenta
                    continue
                c[(o["label"], "izquierda" if dl < dr else "derecha")] += 1
        n = sum(c.values())
        inv = c[("Left", "derecha")] + c[("Right", "izquierda")]
        res[kind] = {"frames": n, "tabla": {f"{a}→{b}": k for (a, b), k in sorted(c.items())},
                     "frac_etiqueta_invertida": inv / n if n else None}
    out = {"n_videos": len(vids), "criterio": "muñeca de la pose más cercana (≤ 0,15; margen ≥ 0,05)", "resultado": res}
    (HERE / "out" / "handedness.json").write_text(json.dumps(out, indent=1))
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
