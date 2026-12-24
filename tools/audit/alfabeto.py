#!/usr/bin/env python
"""
Compone las láminas A–Z para la revisión (la llama apps/web/audit/alfabeto.ts con una carpeta que tiene plan.json).
Escribe en tools/audit/out/laminas, ignorada por git: contiene fotogramas de un video con derechos reservados.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from lamina import FONDO, leer, recorte

C, TITULO, MARGEN, COLS = 210, 30, 12, 5
LADOS = (", desde su derecha", ", desde su izquierda")


def main():
    d = Path(sys.argv[1])
    plan = json.loads((d / "plan.json").read_text())
    dest = Path(plan["salida"])

    def celda(im):
        return Image.fromarray(im).resize((C, C), Image.LANCZOS)

    for vista, con_video in (("mano", True), ("lados", False), ("cuerpo", False)):
        n = len(plan["bloques"])
        quienes = list(plan["bloques"][0]["fotos"])
        celdas = int(con_video) + sum(len(plan["bloques"][0]["fotos"][q][vista]) for q in quienes)
        cols = COLS if celdas > 2 else COLS + 2
        w, h = celdas * C + MARGEN, C + TITULO + MARGEN
        filas = -(-n // cols)
        lam = Image.new("RGB", (cols * w + MARGEN, filas * h + MARGEN), (255, 255, 255))
        dr = ImageDraw.Draw(lam)
        for k, b in enumerate(plan["bloques"]):
            x, y = MARGEN + (k % cols) * w, MARGEN + (k // cols) * h
            dr.text((x, y), b["nombre"], font=ImageFont.load_default(24), fill=(170, 30, 30))
            ims = []
            if con_video:
                v = b["video"]
                ims.append(("video", celda(recorte(leer(d / v["f"]), v["centro"], v["palma"])) if v else Image.new("RGB", (C, C), FONDO)))
            for q in quienes:
                ims += [(q + (LADOS[i] if vista == "lados" else ""), celda(leer(d / f))) for i, f in enumerate(b["fotos"][q][vista])]
            for i, (nombre, im) in enumerate(ims):
                lam.paste(im, (x + i * C, y + TITULO))
                dr.text((x + i * C + 6, y + TITULO + C - 20), nombre, font=ImageFont.load_default(13), fill=(110, 110, 110))
        sal = dest / f"alfabeto_{vista}.jpg"
        lam.save(sal, quality=90)
        print(sal, lam.size)


if __name__ == "__main__":
    main()
