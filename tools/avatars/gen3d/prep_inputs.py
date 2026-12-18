#!/usr/bin/env python
"""I5 F1: recortes de entrada desde las hojas (privadas) → tools/avatars/gen/input/<personaje>/.
Frente/perfil por la columna vacía central (alfa); cabeza (coronilla→cuello, todo el pelo) ampliada; torso (hombros→cadera).
Salida RGBA centrada en lienzo cuadrado con 10 % de margen + inputs.json con dimensiones."""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
REF = ROOT / "docs/referencia"
OUT = ROOT / "tools/avatars/gen/input"
SHEETS = {"woman": ["refrencia_mujer.png", "referencia_mujer.png"], "man": ["refrencia_hombre.png", "referencia_hombre.png"]}


def find(names):
    for n in names:
        if (REF / n).exists():
            return REF / n
    raise SystemExit(f"falta la hoja: {names}")


def bbox(m):
    ys, xs = np.where(m)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def square(im, pad=0.1, size=None):
    w, h = im.size
    s = int(max(w, h) * (1 + 2 * pad))
    c = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    c.paste(im, ((s - w) // 2, (s - h) // 2))
    return c.resize((size, size), Image.LANCZOS) if size else c


def clean_alpha(im):
    a = np.asarray(im).copy()
    a[..., 3] = np.where(a[..., 3] > 128, 255, np.where(a[..., 3] < 24, 0, a[..., 3]))   # bordes nítidos, sin halo
    a[a[..., 3] == 0, :3] = 255
    return Image.fromarray(a)


CUTS = {"woman": (0.22, 0.17, 0.51), "man": (0.23, 0.20, 0.55)}   # (cabeza hasta, torso desde, torso hasta)
info = {}
for who, names in SHEETS.items():
    p = find(names)
    sheet = Image.open(p).convert("RGBA")
    A = np.asarray(sheet)[..., 3] > 128
    W = sheet.width
    cols = A.sum(0)
    mid = [c for c in np.where(cols == 0)[0] if 0.3 * W < c < 0.7 * W]
    cut = (mid[0] + mid[-1]) // 2
    o = OUT / who
    o.mkdir(parents=True, exist_ok=True)
    rec = {"hoja": p.name, "hoja_px": sheet.size, "corte_x": int(cut)}
    for view, x0, x1 in (("front", 0, cut), ("side", cut, W)):
        half = sheet.crop((x0, 0, x1, sheet.height))
        m = np.asarray(half)[..., 3] > 128
        bx = bbox(m)
        fig = clean_alpha(half.crop(bx))
        fh = bx[3] - bx[1]
        # cortes medidos a ojo sobre una regla en % de la altura de cada hoja (la detección por ancho falla con el pelo largo)
        hc, t0, t1 = CUTS[who]
        head = fig.crop((0, 0, fig.width, int(hc * fh)))
        head = head.crop(bbox(np.asarray(head)[..., 3] > 128))
        torso = fig.crop((0, int(t0 * fh), fig.width, int(t1 * fh)))
        torso = torso.crop(bbox(np.asarray(torso)[..., 3] > 128))
        square(fig).save(o / f"{view}.png")
        square(fig, size=1024).save(o / f"{view}_1024.png")
        square(head, pad=0.12, size=1024).save(o / f"head_{view}.png")
        square(torso, pad=0.08, size=1024).save(o / f"torso_{view}.png")
        rec[view] = {"bbox_hoja": [int(v) + (x0 if k % 2 == 0 else 0) for k, v in enumerate(bx)], "alto_figura_px": int(fh),
                     "corte_cabeza": hc, "torso": [t0, t1], "cabeza_px": list(head.size), "torso_px": list(torso.size),
                     "cabeza_ampliacion": round(1024 / (max(head.size) * 1.24), 2)}
    # hacia dónde mira el perfil: las punteras de los zapatos sobresalen hacia adelante respecto de las canillas
    sm = np.asarray(sheet.crop((cut, 0, W, sheet.height)))[..., 3] > 128
    ys = np.where(sm.any(1))[0]
    y0_, y1_ = ys.min(), ys.max()
    hh = y1_ - y0_
    shin = np.where(sm[int(y0_ + 0.80 * hh): int(y0_ + 0.88 * hh)].any(0))[0]
    foot = np.where(sm[int(y0_ + 0.975 * hh): y1_].any(0))[0]
    c = np.median(shin)
    rec["perfil_mira"] = "derecha" if (foot.max() - c) > (c - foot.min()) else "izquierda"
    info[who] = rec
(OUT / "inputs.json").write_text(json.dumps(info, indent=1, default=int))
print(json.dumps(info, indent=1, default=int))
