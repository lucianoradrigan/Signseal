"""Láminas compactas de mirar.ts (D-DIC-05): por palabra, hoy a la izquierda y la candidata a la derecha; filas: video, Woman y Man, de cerca.
  python tools/audit/compacta.py <carpeta de mirar.ts> [palabras por lámina]     escribe compacta_NN.jpg. Lleva fotogramas reservados: no sale de tools/audit/out"""
import json
import sys
from pathlib import Path

import numpy as np
from lamina import recorte
from PIL import Image, ImageDraw

D, POR, S = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 6, 150
J = sorted((json.loads(p.read_text()) for p in D.glob('[0-9]*.json')), key=lambda j: j['n'])
J = [j for j in J if 'plan' in j]


def video(j, k):
    im, p = Image.open(D / f"{j['n']}_{k}_v.png").convert('RGB'), j['plan'][k]
    return Image.fromarray(recorte(np.asarray(im), p['mano'], p['palma'])).resize((S, S)) if p['mano'] else im.resize((S, S))


pares = [(J[i], J[i + 1]) for i in range(0, len(J) - 1, 2)]
for c in range(0, len(pares), POR):
    g = pares[c:c + POR]
    o = Image.new('RGB', (12 * S + 12, (3 * S + 18) * len(g)), 'white')
    d = ImageDraw.Draw(o)
    for f, par in enumerate(g):
        for lado, j in enumerate(par):
            x0, y0 = lado * (6 * S + 12), f * (3 * S + 18)
            d.text((x0 + 4, y0 + 3), j['nombre'], fill='black')
            for k in range(6):
                fs = [video(j, k) if (D / f"{j['n']}_{k}_v.png").exists() else Image.new('RGB', (S, S), 'gray')]
                fs += [Image.open(D / f"{j['n']}_{k}_{q}_m.png").convert('RGB').resize((S, S)) for q in ('woman', 'man')]
                for r, im in enumerate(fs):
                    o.paste(im, (x0 + k * S, y0 + 18 + r * S))
    o.save(D / f'compacta_{c // POR + 1:02d}.jpg', quality=88)
print(len(pares), 'palabras')
