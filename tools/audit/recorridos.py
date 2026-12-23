#!/usr/bin/env python
"""Dibuja los recorridos de las muñecas (apps/web/audit/recorridos.ts), sin números, para juzgar la amplitud a ojo (T06).
Uso: recorridos.py <json> <png>. Azul: mano derecha; naranja: izquierda; punto lleno: inicio. Misma escala en todos los cuadros."""
import json
import sys

from PIL import Image, ImageDraw, ImageFont

C, ESC = 300, 78                                      # lado del cuadro y píxeles por ancho de hombros
filas = json.load(open(sys.argv[1]))
fu, cols = ImageFont.load_default(size=17), 2
im = Image.new("RGB", (cols * (3 * C + 40), -(-len(filas) // cols) * (C + 30)), "white")
d = ImageDraw.Draw(im)
for n, f in enumerate(filas):
    ox, oy = (n % cols) * (3 * C + 40), (n // cols) * (C + 30)
    d.text((ox + 6, oy + 4), f["glosa"], fill=(20, 20, 20), font=fu)
    for k, q in enumerate(("video", "woman", "man")):
        x0, y0 = ox + k * C, oy + 28
        d.rectangle((x0, y0, x0 + C - 6, y0 + C - 6), outline=(200, 200, 200))
        d.text((x0 + 6, y0 + 4), q, fill=(120, 120, 120), font=fu)
        P = lambda p: (x0 + C / 2 + p[0] * ESC, y0 + C * 0.42 - p[1] * ESC)
        d.line((*P((-0.5, 0)), *P((0.5, 0))), fill=(170, 170, 170), width=3)
        a, b = P((-0.3, 1.0)), P((0.3, 0.25))
        d.ellipse((*a, *b), outline=(190, 190, 190), width=2)
        for mano, color in zip(f[q], ((224, 122, 30), (31, 95, 191))):
            ant, ini = None, True
            for p in mano:
                if p is None:
                    ant = None
                    continue
                u = P(p)
                if ini:
                    d.ellipse((u[0] - 5, u[1] - 5, u[0] + 5, u[1] + 5), fill=color)
                    ini = False
                if ant:
                    d.line((*ant, *u), fill=color, width=3)
                ant = u
im.save(sys.argv[2])
