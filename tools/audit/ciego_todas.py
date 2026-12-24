#!/usr/bin/env python
"""Compone las láminas de ciego_todas.ts (P-32, D-I8-60): 8 palabras por hoja, solo con un número. Uso: ciego_todas.py <carpeta>
Filas: video, Woman, Man. Cuatro instantes de la mano y dos del cuerpo. Todo queda en tools/audit/out (fuera de git)."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from lamina import recorte, torso

d, K, POR = Path(sys.argv[1]), 130, 8
f = ImageFont.load_default(size=15)
P = {p["n"]: p for p in (json.loads(x.read_text()) for x in d.glob("[0-9]*.json"))}
for h in range(0, max(P) + 1, POR):
    sale = d / f"hoja_{h // POR + 1:03d}.jpg"
    if sale.exists() or not all(n in P for n in range(h, min(h + POR, max(P) + 1))):
        continue
    im = Image.new("RGB", (12 * K + 12, POR // 2 * (3 * K + 18)), "white")
    for n in range(h, min(h + POR, max(P) + 1)):
        x0, y0 = (n - h) % 2 * (6 * K + 12), (n - h) // 2 * (3 * K + 18)
        ImageDraw.Draw(im).text((x0 + 4, y0 + 1), f"n.º {n + 1}", fill="black", font=f)
        for c, (k, que) in enumerate(((0, "mano"), (1, "mano"), (2, "mano"), (3, "mano"), (0, "cuerpo"), (2, "cuerpo"))):
            v, e = cv2.imread(str(d / f"{n}_{k}_v.png")), P[n]["video"][k]
            if v is not None and e:
                v = cv2.cvtColor(v, cv2.COLOR_BGR2RGB)
                x = recorte(v, e["centro"], e["palma"]) if que == "mano" else torso(v, e.get("cuerpo"))
                if x is not None:
                    im.paste(Image.fromarray(np.asarray(x)).resize((K, K), Image.LANCZOS), (x0 + c * K, y0 + 18))
            for r, q in enumerate(("woman", "man")):
                im.paste(Image.open(d / f"{n}_{k}_{q}_{que}.png").convert("RGB").resize((K, K), Image.LANCZOS), (x0 + c * K, y0 + 18 + (r + 1) * K))
    im.save(sale, quality=86)
