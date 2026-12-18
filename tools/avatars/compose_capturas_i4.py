#!/usr/bin/env python
"""I4: arma las láminas de capturas del paquete (≤ 60 PNG) desde tools/avatars/out/capturas_i4/raw (web) y
tools/avatars/out/comic/val (Blender). Uso: compose_capturas_i4.py <dir_salida>"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "tools/avatars/out/capturas_i4/raw"
VAL = ROOT / "tools/avatars/out/comic/val"
OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
try:
    FONT = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
except Exception:
    FONT = ImageFont.load_default()
REF = {"female": ROOT / "docs/referencia/refrencia_mujer.png", "male": ROOT / "docs/referencia/refrencia_hombre.png"}
NAME = {"female": "woman", "male": "man"}


def label(im, text):
    im = im.convert("RGB")
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 12 + 13 * len(text), 32], fill=(255, 255, 255))
    d.text((6, 4), text, fill=(30, 20, 40), font=FONT)
    return im


def grid(ims, cols, h=360, pad=6, bg=(245, 243, 250)):
    ims = [i.resize((int(i.width * h / i.height), h)) for i in ims]
    if len(ims) <= cols:   # una fila: celdas a su ancho
        s = Image.new("RGB", (sum(i.width for i in ims) + pad * (len(ims) + 1), h + 2 * pad), bg)
        x = pad
        for i in ims:
            s.paste(i, (x, pad)); x += i.width + pad
        return s
    w = max(i.width for i in ims)
    rows = (len(ims) + cols - 1) // cols
    s = Image.new("RGB", (cols * (w + pad) + pad, rows * (h + pad) + pad), bg)
    for k, i in enumerate(ims):
        s.paste(i, (pad + (k % cols) * (w + pad), pad + (k // cols) * (h + pad)))
    return s


def crop_fig(img, alpha=None):
    a = np.asarray(img.convert("RGBA"))
    m = a[..., 3] > 128 if alpha else (np.abs(a[..., :3].astype(int) - a[2, 2, :3].astype(int)).sum(-1) > 30)
    ys, xs = np.where(m)
    return img.crop((max(0, xs.min() - 20), max(0, ys.min() - 20), min(img.width, xs.max() + 20), min(img.height, ys.max() + 20)))


n = 0
for av in ("female", "male"):
    nm = NAME[av]
    if REF[av].exists():   # (a) hoja ↔ render ortográfico, misma altura y pose (brazos abajo)
        ref = Image.open(REF[av])
        for view, half in (("front", (0, 0, ref.width // 2, ref.height)), ("side", (ref.width // 2, 0, ref.width, ref.height))):
            r = crop_fig(ref.crop(half), alpha=True)
            r = Image.alpha_composite(Image.new("RGBA", r.size, (245, 243, 250, 255)), r.convert("RGBA"))
            m = crop_fig(Image.open(VAL / f"{av}_{view}.png"))
            sil = Image.open(VAL / f"sil_{av}_{view}.png")
            g = grid([label(r, "hoja"), label(m, "personaje (toon)"), label(sil, "silueta: gris=ambos")], 3, h=700)
            g.save(OUT / f"a_{nm}_{'frente' if view == 'front' else 'perfil'}.png"); n += 1
    for v, t in (("threeq", "tres_cuartos"), ("half", "medio_cuerpo")):   # (a2)
        label(Image.open(VAL / f"{av}_{v}.png"), f"{nm} {t}").save(OUT / f"a2_{nm}_{t}.png"); n += 1
    faces = ["neutral", "smile", "brows_up", "brows_down", "mouth_open", "lips_round", "blink"]   # (b)
    grid([label(Image.open(VAL / f"{av}_face_{f}.png"), f) for f in faces], 4, h=420).save(OUT / f"b_{nm}_caras.png"); n += 1
    L = "ASTMNEIYKPGQB5CO"   # (c)
    for side in ("front", "side"):
        ims = [label(Image.open(RAW / f"c_{nm}_{x}_{side}.png"), x) for x in L if (RAW / f"c_{nm}_{x}_{side}.png").exists()]
        grid(ims, 8, h=300).save(OUT / f"c_{nm}_manos_{'frente' if side == 'front' else 'lado'}.png"); n += 1
    W = ["hello", "thank_you", "please", "yes", "no", "mom", "dad", "happy", "eat", "drink"]   # (d)
    for part, ws in (("1", W[:5]), ("2", W[5:])):
        ims = [label(Image.open(RAW / f"d_{nm}_{w}_{k}.png"), f"{w} {k + 1}/3") for w in ws for k in range(3)]
        grid(ims, 3, h=330).save(OUT / f"d_{nm}_palabras_{part}.png"); n += 1
    ims = [label(Image.open(RAW / f"d_{nm}_{w}_{k}.png"), f"{w} {k + 1}/3") for w in ("J", "Z") for k in range(3)]   # (e)
    grid(ims, 3, h=330).save(OUT / f"e_{nm}_J_Z.png"); n += 1
    for w in (1440, 390):   # (f)
        Image.open(RAW / f"f_lookup_{nm}_{w}.png").save(OUT / f"f_lookup_{nm}_{w}.png"); n += 1
    grid([label(Image.open(RAW / f"g_{nm}_i3_thankyou.png"), "I3"), label(Image.open(RAW / f"g_{nm}_thankyou.png"), "I4")], 2, h=500).save(OUT / f"g_{nm}_i3_vs_i4.png"); n += 1   # (g)
print(n, "PNG")
