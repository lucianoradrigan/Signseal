#!/usr/bin/env python
"""I5 F4: láminas de comparación por variante (fondo blanco, misma iluminación toon).
  <var>_1_principal.png  hoja (frente | perfil)  ‖  render ortográfico (frente | perfil) a la misma escala, + silueta
  <var>_2_cabeza.png     recorte de cabeza de la hoja (frente, perfil) ‖ render cabeza frente, ¾, perfil, espalda
  <var>_3_espalda.png    ¾ frontal, espalda, ¾ posterior
  <var>_4_manos.png      manos tal como salieron (frente y lado)
Uso: laminas.py DIR_FINISH DIR_SALIDA [variantes…]"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
FIN, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
try:
    F = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 26)
    FS = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 20)
except Exception:
    F = FS = ImageFont.load_default()
INP = json.loads((ROOT / "tools/avatars/gen/input/inputs.json").read_text())


def white(p):
    i = Image.open(p).convert("RGBA")
    b = Image.new("RGBA", i.size, (255, 255, 255, 255))
    b.alpha_composite(i)
    return b.convert("RGB")


def row(ims, h, labels=None, pad=12):
    ims = [i.resize((max(1, int(i.width * h / i.height)), h), Image.LANCZOS) for i in ims]
    W = sum(i.width for i in ims) + pad * (len(ims) + 1)
    s = Image.new("RGB", (W, h + 2 * pad + 34), "white")
    x = pad
    d = ImageDraw.Draw(s)
    for k, i in enumerate(ims):
        s.paste(i, (x, pad + 34))
        if labels:
            d.text((x + 4, pad), labels[k], fill=(40, 30, 60), font=FS)
        x += i.width + pad
    return s


def title(img, text):
    s = Image.new("RGB", (img.width, img.height + 48), "white")
    s.paste(img, (0, 48))
    ImageDraw.Draw(s).text((14, 10), text, fill=(20, 10, 40), font=F)
    return s


def fit(img, maxw=2000):
    if img.width > maxw:
        img = img.resize((maxw, int(img.height * maxw / img.width)), Image.LANCZOS)
    return img


names = sys.argv[3:] or sorted(p.stem for p in FIN.glob("*.json") if "renders" in json.loads(p.read_text()))
for v in names:
    j = json.loads((FIN / f"{v}.json").read_text())
    who = j["personaje"]
    sheet = Image.open(ROOT / "docs/referencia" / INP[who]["hoja"]).convert("RGBA")
    bg = Image.new("RGBA", sheet.size, (255, 255, 255, 255))
    bg.alpha_composite(sheet)
    sheet = bg.convert("RGB")
    cut = INP[who]["corte_x"]
    R = {k: Path(p) for k, p in j["renders"].items()}
    sil = j["silueta"]
    head = None
    tag = f"{v} — {j['triangulos']:,} triángulos — silueta IoU frente {sil['front']['iou']:.2f} / perfil {sil['side']['iou']:.2f}".replace(",", ".")
    # 1 principal: misma escala (los renders están alineados píxel a píxel con cada mitad de la hoja)
    fr, sd = white(R["front"]), white(R["side"])
    m = row([sheet.crop((0, 0, cut, sheet.height)), sheet.crop((cut, 0, sheet.width, sheet.height)), fr, sd], 900,
            ["hoja frente", "hoja perfil", "render frente", "render perfil"])
    fit(title(m, tag)).save(OUT / f"{v}_1_principal.png")
    # 2 cabeza
    hf = Image.open(ROOT / f"tools/avatars/gen/input/{who}/head_front.png")
    hs = Image.open(ROOT / f"tools/avatars/gen/input/{who}/head_side.png")
    hf, hs = (Image.alpha_composite(Image.new("RGBA", i.size, "white"), i.convert("RGBA")).convert("RGB") for i in (hf, hs))
    ims = [hf, hs] + [white(R[k]) for k in ("head_front", "head_34", "head_side", "head_back") if k in R]
    fit(title(row(ims, 520, ["hoja frente", "hoja perfil", "frente", "¾", "perfil", "espalda"][: len(ims)]), v + " — cabeza")).save(OUT / f"{v}_2_cabeza.png")
    # 3 espalda
    ks = [k for k in ("front_34", "back", "back_34") if k in R]
    if ks:
        fit(title(row([white(R[k]) for k in ks], 900, ["¾ frente", "espalda", "¾ espalda"][: len(ks)]), v + " — lo que la hoja no muestra")).save(OUT / f"{v}_3_espalda.png")
    # 4 manos
    ks = [k for k in ("hand_R", "hand_R_lado", "hand_L", "hand_L_lado") if k in R]
    if ks:
        fit(title(row([white(R[k]) for k in ks], 420, ["mano der. frente", "mano der. lado", "mano izq. frente", "mano izq. lado"][: len(ks)]),
                  v + " — manos tal como salieron (se reemplazan en la fase de rig)")).save(OUT / f"{v}_4_manos.png")
    print(v, "ok")
