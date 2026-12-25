#!/usr/bin/env python
"""Compone una lámina de la auditoría de los avatares (T15). La llama apps/web/audit/auditoria_malla.ts con un plan.json; escribe en tools/audit/out/t15 (fuera de git)."""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def main():
    p = json.loads(Path(sys.argv[1]).read_text())
    c, m, t = p["lado"], 8, 26
    izq = 90
    cols = max(len(f["celdas"]) for f in p["filas"])
    lam = Image.new("RGB", (izq + cols * (c + m), 40 + len(p["filas"]) * (c + t + m)), (255, 255, 255))
    d = ImageDraw.Draw(lam)
    # la letra por defecto de Pillow no tiene ñ ni tildes
    letra = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    hay = Path(letra).exists()
    g, n = (ImageFont.truetype(letra, 22), ImageFont.truetype(letra, 13)) if hay else (ImageFont.load_default(24), ImageFont.load_default(15))
    d.text((m, 8), p["titulo"], font=g, fill=(20, 20, 20))
    for i, f in enumerate(p["filas"]):
        y = 40 + i * (c + t + m)
        d.text((m, y + c // 2), f["nombre"], font=g if len(f["nombre"]) < 4 else n, fill=(170, 30, 30))
        for k, x in enumerate(f["celdas"]):
            im = Image.open(x["f"]).convert("RGB")
            im.thumbnail((c, c), Image.LANCZOS)
            lam.paste(im, (izq + k * (c + m), y))
            d.text((izq + k * (c + m), y + c + 2), x["dice"], font=n, fill=(70, 70, 70))
            if x.get("aviso"):
                d.text((izq + k * (c + m) + 60, y + c + 2), x["aviso"], font=n, fill=(200, 0, 160))
    lam.save(p["salida"], quality=90)
    print(p["salida"], lam.size)


if __name__ == "__main__":
    main()
