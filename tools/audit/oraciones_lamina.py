"""Arma las láminas de oraciones.ts: una por oración, con el video, la captura y el piloto. Uso: /home/seven/asl/.venv/bin/python -I tools/audit/oraciones_lamina.py"""
import json
from pathlib import Path
from PIL import Image, ImageDraw
D = Path(__file__).resolve().parent / "out/oraciones"; F = ["0_video", "1_captura", "2_woman", "3_man", "4_cara"]; W, H = 230, 200
for x in json.load(open(D / "info.json")):
    n = len(x["columnas"]); o = Image.new("RGB", (n * W, len(F) * H + 18), "white"); d = ImageDraw.Draw(o); d.text((4, 3), f"{x['text']}   {' '.join(x['glosa'])}", fill="black")
    for r, f in enumerate(F):
        for i in range(n):
            o.paste(Image.open(D / f"{x['id']}.{f}.{i}.png").convert("RGB").resize((W, H)), (i * W, 18 + r * H))
            if r >= 2: d.text((i * W + 4, 20 + r * H), x["columnas"][i], fill="red")
        d.text((4, 18 + r * H + H - 14), f[2:], fill="blue")
    o.save(D / f"{x['id']}.jpg", quality=88); print(D / f"{x['id']}.jpg")
