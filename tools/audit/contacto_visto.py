#!/usr/bin/env python
"""Compone las láminas a ciegas de contacto_visto.ts (P-30, D-I8-58): una por palabra, solo con un número. Uso: contacto_visto.py <carpeta>
Todo queda en tools/audit/out (fuera de git): lleva fotogramas de videos con derechos reservados."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

K, d = 250, Path(sys.argv[1])
fuente = ImageFont.load_default(size=16)
for p in sorted((p for f in d.glob("plan_*.json") for p in json.loads(f.read_text())), key=lambda p: p["n"]):
    im = Image.new("RGB", (max(3, len(p["filas"])) * K, 5 * K + 24), "white")
    for c, f in enumerate(p["filas"]):
        ImageDraw.Draw(im).text((c * K + 4, 3), f"n.º {p['n'] + 1} · tramo {f['tramo']}", fill="black", font=fuente)
        v = cv2.imread(str(d / f"{f['base']}_v.png"))
        if v is not None:
            H = v.shape[0]
            x, y, r = f["cara"]["c"][0] * H, -f["cara"]["c"][1] * H, 2.1 * f["cara"]["ry"] * H
            M = np.float32([[K / (2 * r), 0, K / 2 - x * K / (2 * r)], [0, K / (2 * r), K / 2 - y * K / (2 * r)]])
            im.paste(Image.fromarray(cv2.cvtColor(cv2.warpAffine(v, M, (K, K), flags=cv2.INTER_CUBIC), cv2.COLOR_BGR2RGB)), (c * K, 24))
        for r, s in enumerate(("woman_f", "woman_l", "man_f", "man_l")):
            im.paste(Image.open(d / f"{f['base']}_{s}.png").convert("RGB").resize((K, K), Image.LANCZOS), (c * K, 24 + (r + 1) * K))
    im.save(d / f"visto_{p['n'] + 1:02d}.jpg", quality=88)
