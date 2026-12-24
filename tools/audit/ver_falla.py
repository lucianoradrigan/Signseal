#!/usr/bin/env python
"""
Compone las tomas de ver_falla.ts: por palabra, una fila con el video y otra por avatar, en los cuadros de la falla. Uso: ver_falla.py <carpeta> [palabras por hoja]
Todo queda en tools/audit/out (fuera de git): lleva fotogramas de videos con derechos reservados.
"""
import json
import sys
from pathlib import Path

import cv2
from PIL import Image, ImageDraw, ImageFont

from lamina import recorte, torso

K = 250


def main():
    d, por = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 4
    plan = sorted((p for f in d.glob("plan_*.json") for p in json.loads(f.read_text())), key=lambda p: p["n"])
    fuente = ImageFont.load_default(size=16)
    for h in range(0, len(plan), por):
        hoja = plan[h:h + por]
        celdas = []
        for p in hoja:
            filas = 1 + max(len(f["quienes"]) for f in p["filas"])
            im = Image.new("RGB", (max(len(p["filas"]) * K, 700), filas * K + 24), "white")
            ImageDraw.Draw(im).text((4, 3), f"{p['n'] + 1}. {p['glosa']}  ({p['detalle']})", fill="black", font=fuente)
            for c, f in enumerate(p["filas"]):
                v = cv2.imread(str(d / f["video"]))
                if v is not None:
                    v = cv2.cvtColor(v, cv2.COLOR_BGR2RGB)
                    x = recorte(v, f["mano"], f["palma"]) if f["vista"] == "mano" else torso(v, {"centro": f["centro"], "hombros": f["hombros"]})
                    if x is not None:
                        im.paste(Image.fromarray(x).resize((K, K), Image.LANCZOS), (c * K, 24))
                for r, q in enumerate(f["quienes"]):
                    im.paste(Image.open(d / f"{f['base']}_{q}_{f['vista']}.png").convert("RGB").resize((K, K), Image.LANCZOS), (c * K, 24 + (r + 1) * K))
            celdas.append(im)
        cols = 2 if max(c.width for c in celdas) <= 1000 else 1
        ancho = max(c.width for c in celdas)
        out = Image.new("RGB", (cols * ancho, sum(max(c.height for c in celdas[i:i + cols]) for i in range(0, len(celdas), cols))), "white")
        y = 0
        for i in range(0, len(celdas), cols):
            for j, c in enumerate(celdas[i:i + cols]):
                out.paste(c, (j * ancho, y))
            y += max(c.height for c in celdas[i:i + cols])
        out.save(d / f"hoja_{h // por + 1:02d}.jpg", quality=85)


main()
