#!/usr/bin/env python
"""Convierte un vídeo de la lista distribuible (PopSign piloto, CC BY 4.0) en .y4m para la cámara falsa de Chromium.
El .y4m se escribe en un directorio TEMPORAL que el llamador borra (e2e/global-teardown.ts); nunca se commitea.
Se rellena a horizontal (los vídeos PopSign son verticales; palabras exige cámara horizontal, D3)."""
import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from prep import PKG, XODEC_DATA, _resize, decode, read_bytes  # noqa: E402


def main(a):
    lst = json.loads(Path(a.list).read_text())["videos"]
    v = next(x for x in lst if x["id"] == a.id)
    frames, _, fps = decode(read_bytes(v["path_xodec"], XODEC_DATA), Path(v["path_xodec"].split("::")[-1]).suffix, False)
    frames = [_resize(f) for f in frames]                  # ≤ 960 px, como el entrenamiento
    h, w = frames[0].shape[:2]
    W = max(w, int(round(h * 4 / 3)))
    W += W % 2
    H = h + h % 2
    with open(a.out, "wb") as f:
        f.write(f"YUV4MPEG2 W{W} H{H} F30:1 Ip A1:1 C420jpeg\n".encode())
        for _ in range(a.loops):
            for fr in frames:
                c = np.zeros((H, W, 3), np.uint8)
                x0 = (W - w) // 2
                c[:h, x0:x0 + w] = fr
                f.write(b"FRAME\n")
                f.write(cv2.cvtColor(c, cv2.COLOR_BGR2YUV_I420).tobytes())
    print(a.out, W, H, len(frames) * a.loops)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--id", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--loops", type=int, default=1)
    ap.add_argument("--list", default=str(PKG / "paridad" / "videos_ci_distribuibles.json"))
    main(ap.parse_args())
