#!/usr/bin/env python
"""
Láminas a ciegas (P-25, D-I8-48): el video y dos versiones de la misma palabra, A y B, en orden por hash. No dice cuál es cuál.
Uso: ciego.py <carpeta de salida> <prefijo de antes> <prefijo de la candidata> <palabras.json>. Con "-" en lugar de la candidata, una sola versión
y solo un número en vez de la palabra (T14, D-I8-57). Todo queda en tools/audit/out (fuera de git).
"""
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

LAM = Path(__file__).resolve().parent / "out/laminas"
L, COLS, K = 420, (0, 2, 4, 6, 8), 190


def seguro(s):
    return re.sub(r"[^\w-]+", "_", unicodedata.normalize("NFKD", s), flags=re.A)


def invertida(g):
    """True: A es la candidata"""
    return int(hashlib.sha256(f"P25-ciego:{g}".encode()).hexdigest(), 16) % 2 == 1


def una(out, prefijo, lista, f, por=3):
    for h in range(0, len(lista), por):
        im = Image.new("RGB", (10 * K + 20, len(lista[h:h + por]) * (3 * K + 26)), "white")
        for n, g in enumerate(lista[h:h + por]):
            y0 = n * (3 * K + 26)
            ImageDraw.Draw(im).text((4, y0 + 4), f"n.º {h + n + 1}   filas: video, Woman, Man", fill="black", font=f)
            for b, que in enumerate(("mano", "cuerpo")):
                t = Image.open(LAM / f"{prefijo}_palabra_{seguro(g)}_tira_{que}.jpg")
                for q in range(3):
                    for c, k in enumerate(COLS):
                        im.paste(t.crop((k * L, 34 + q * L, (k + 1) * L, 34 + (q + 1) * L)).resize((K, K), Image.LANCZOS), (b * (5 * K + 20) + c * K, y0 + 26 + q * K))
        im.save(out / f"ciego_{h // por + 1:02d}.jpg", quality=85)


def main():
    out, antes, nueva, lista = Path(sys.argv[1]), sys.argv[2], sys.argv[3], json.loads(Path(sys.argv[4]).read_text())
    out.mkdir(parents=True, exist_ok=True)
    f = ImageFont.load_default(size=16)
    if nueva == "-":
        return una(out, antes, lista, f)
    for h in range(0, len(lista), 2):
        par = lista[h:h + 2]
        im = Image.new("RGB", (10 * K + 40, len(par) * (5 * K + 26)), "white")
        d = ImageDraw.Draw(im)
        for n, g in enumerate(par):
            y0 = n * (5 * K + 26)
            d.text((4, y0 + 4), f"{h + n + 1}. {g}   filas: video, Woman A, Woman B, Man A, Man B", fill="black", font=f)
            v = [nueva, antes] if invertida(g) else [antes, nueva]
            for b, que in enumerate(("mano", "cuerpo")):
                T = [Image.open(LAM / f"{p}_palabra_{seguro(g)}_tira_{que}.jpg") for p in v]
                filas = [(T[0], 0), (T[0], 1), (T[1], 1), (T[0], 2), (T[1], 2)]
                for r, (t, q) in enumerate(filas):
                    for c, k in enumerate(COLS):
                        x = t.crop((k * L, 34 + q * L, (k + 1) * L, 34 + (q + 1) * L)).resize((K, K), Image.LANCZOS)
                        im.paste(x, (b * (5 * K + 20) + c * K, y0 + 26 + r * K))
        im.save(out / f"ciego_{h // 2 + 1:02d}.jpg", quality=85)


if __name__ == "__main__":
    main()
