"""Monta las filas que dibuja tira.ts: tira.py <carpeta> <salida.jpg> <título> <fila>…"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
d, salida, titulo, *filas = sys.argv[1:]; d = Path(d); F = [[Image.open(p).convert("RGB") if (p := d / f"{f}_{k}.jpg").exists() else None for k in range(len(list(d.glob(f"{filas[-1]}_*.jpg"))))] for f in filas]
w, h = F[-1][0].size; im = Image.new("RGB", (w * len(F[-1]), 22 + h * len(F)), "white"); g = ImageDraw.Draw(im); g.text((6, 5), titulo, fill="black")
for y, (f, L) in enumerate(zip(filas, F)):
    for x, t in enumerate(L):
        if t: im.paste(t, (x * w, 22 + y * h))
    g.rectangle((0, 22 + y * h, 9 * len(f) + 6, 38 + y * h), fill="white"); g.text((4, 24 + y * h), f, fill="red")
im.save(salida, quality=88)
