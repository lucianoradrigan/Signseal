#!/usr/bin/env python
"""Pega en hojas las fotos del deletreo (la llama apps/web/audit/laminas_deletreo.ts con una carpeta que tiene plan.json)."""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

C, PIE = 130, 18


def main():
    d = Path(sys.argv[1])
    for h in json.loads((d / "plan.json").read_text()):
        cols, celdas = h["cols"], h["celdas"]
        filas = -(-len(celdas) // cols)
        hoja = Image.new("RGB", (cols * C, filas * (C + PIE)), (255, 255, 255))
        dr = ImageDraw.Draw(hoja)
        for k, c in enumerate(celdas):
            x, y = (k % cols) * C, (k // cols) * (C + PIE)
            hoja.paste(Image.open(d / c["f"]).convert("RGB").resize((C, C), Image.LANCZOS), (x, y + PIE))
            dr.text((x + 3, y + 2), c["texto"], font=ImageFont.load_default(12), fill=(170, 30, 30))
        hoja.save(h["salida"], quality=90)
        print(h["salida"], hoja.size)


if __name__ == "__main__":
    main()
