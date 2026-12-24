#!/usr/bin/env python
"""
Compone la lámina antes/después de las letras (la llama apps/web/audit/antes_despues.ts con una carpeta que tiene plan.json).
Escribe en tools/audit/out/laminas, ignorada por git: contiene fotogramas de un video con derechos reservados.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from lamina import FONDO, leer, recorte

CELDA, TITULO = 230, 26


def celda(im):
    return Image.fromarray(im).resize((CELDA, CELDA), Image.LANCZOS)


def texto(d, xy, t, tam=17, color=(30, 30, 30)):
    d.text(xy, t, font=ImageFont.load_default(tam), fill=color)


def main():
    d = Path(sys.argv[1])
    plan = json.loads((d / "plan.json").read_text())
    dest = Path(plan["salida"])
    vid = lambda v: celda(recorte(leer(d / v["f"]), v["centro"], v["palma"])) if v else Image.new("RGB", (CELDA, CELDA), FONDO)

    # una fila por letra: video | antes (Woman y Man a -40°, 0° y 40°) | ahora
    filas = plan["filas"]
    cab = 58
    lam = Image.new("RGB", (CELDA * 13 + 20, cab + (CELDA + 6) * len(filas)), (255, 255, 255))
    dr = ImageDraw.Draw(lam)
    texto(dr, (8, 30), "video")
    for k, v in enumerate(["ANTES", "AHORA"]):
        x0 = CELDA + 10 + k * (CELDA * 6 + 10)
        texto(dr, (x0 + 4, 4), v, 22, (170, 30, 30) if k == 0 else (20, 110, 50))
        for i in range(6):
            texto(dr, (x0 + i * CELDA + 4, 32), f"{'Woman' if i < 3 else 'Man'} {('desde su derecha 40°', 'de frente', 'desde su izquierda 40°')[i % 3]}", 14)
    for n, f in enumerate(filas):
        y = cab + n * (CELDA + 6)
        lam.paste(vid(f["video"]), (0, y))
        texto(dr, (8, y + 4), f["nombre"], 30, (170, 30, 30))
        for k, c in enumerate(f["celdas"]):
            for i, a in enumerate(c["fotos"]):
                lam.paste(celda(leer(d / a)), (CELDA + 10 + k * (CELDA * 6 + 10) + i * CELDA, y))
    sal = dest / f"antes_despues{plan['sufijo']}.jpg"
    lam.save(sal, quality=90)
    print(sal)

    # los trazos de J y Z: instantes repartidos por igual en el video y en cada versión
    for t in plan["trazos"]:
        fs = ([("video", [vid(v) for v in t["video"]])] if t["video"] else []) + [(f["titulo"], [celda(leer(d / a)) for a in f["fotos"]]) for f in t["filas"]]
        lam = Image.new("RGB", (CELDA * len(fs[0][1]), (CELDA + TITULO) * len(fs)), (255, 255, 255))
        dr = ImageDraw.Draw(lam)
        for n, (nombre, ims) in enumerate(fs):
            texto(dr, (6, n * (CELDA + TITULO) + 3), nombre)
            for k, im in enumerate(ims):
                lam.paste(im, (k * CELDA, n * (CELDA + TITULO) + TITULO))
        sal = dest / f"antes_despues_trazo_{t['letra']}.jpg"
        lam.save(sal, quality=90)
        print(sal)


if __name__ == "__main__":
    main()
