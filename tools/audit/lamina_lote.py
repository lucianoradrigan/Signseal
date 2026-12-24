#!/usr/bin/env python
"""
Compone las láminas de un lote (T11). Uso: lamina_lote.py <carpeta del lote>; la llama tools/audit/lotes.mjs.
Por palabra, tres instantes con la mano en el video, hoy, nueva y nueva a 40° de lado, y el cuerpo en el pico: video, hoy, Woman y Man nuevos.
En la quinta vuelta (D-I8-37), además, hasta dos contactos con la cara: video, Woman hoy de frente y de lado, Woman nuevo, Man hoy, y Man nuevo de frente y de lado.
Desde D-I8-38, y salvo en la quinta vuelta, también los dos cuadros en que más cambia el doblez de un dedo, en el mismo orden.
Fuera de git: contiene fotogramas de videos con derechos reservados.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

LADO, POR_HOJA, PALMAS, FONDO = 184, 5, 3.4, (241, 241, 238)


def leer(f):
    im = cv2.imread(str(f))
    return np.full((LADO, LADO, 3), FONDO, np.uint8) if im is None else cv2.cvtColor(im, cv2.COLOR_BGR2RGB)


def chico(im):
    return cv2.resize(im, (LADO, LADO), interpolation=cv2.INTER_AREA)


def mano(im, v):
    if not v or not v.get("centro"):
        return np.full((LADO, LADO, 3), FONDO, np.uint8)
    H = im.shape[0]
    k = LADO / max(16, v["palma"] * H * PALMAS)
    x, y = v["centro"][0] * H, -v["centro"][1] * H
    return cv2.warpAffine(im, np.float32([[k, 0, LADO / 2 - x * k], [0, k, LADO / 2 - y * k]]), (LADO, LADO), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC, borderValue=FONDO)


def torso(im, v):
    c = (v or {}).get("cuerpo")
    if not c:
        return chico(im)
    H = im.shape[0]
    k = LADO / (3.0 * c["hombros"] * H)
    x, y = c["centro"][0] * H, -c["centro"][1] * H
    return cv2.warpAffine(im, np.float32([[k, 0, LADO / 2 - x * k], [0, k, LADO * 0.52 - y * k]]), (LADO, LADO), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC, borderValue=FONDO)


def cabeza(im, c):
    if not c:
        return chico(im)
    H = im.shape[0]
    k = LADO / (max(4.8 * c["ry"], 0.05) * H)
    x, y = c["centro"][0] * H, -c["centro"][1] * H
    return cv2.warpAffine(im, np.float32([[k, 0, LADO / 2 - x * k], [0, k, LADO * 0.45 - y * k]]), (LADO, LADO), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC, borderValue=FONDO)


def main():
    d = Path(sys.argv[1])
    P = [json.loads(f.read_text()) for f in sorted(d.glob("plan_*.json"))]
    letra, cab = ImageFont.load_default(size=15), 22
    alto_de = lambda p: (2 + len(p.get("contacto") or [])) * LADO + cab
    por = min((3 if len(p["contacto"]) < 3 else 2 for p in P if p.get("contacto")), default=POR_HOJA)
    for h in range(0, len(P), por):
        hoja = P[h:h + por]
        im = Image.new("RGB", (8 * LADO + 8, sum(map(alto_de, hoja))), (255, 255, 255))
        dr = ImageDraw.Draw(im)
        y = 0
        for p in hoja:
            n, V = p["nom"], [leer(d / f"{p['nom']}_v{k}.png") for k in range(3)]
            celdas = []
            for k in range(3):
                celdas += [mano(V[k], p["video"][k])] + [chico(leer(d / f"{n}_{c}{k}.png")) for c in "hng"]
            celdas += [torso(V[1], p["video"][1])] + [chico(leer(d / f"{n}_{c}.png")) for c in ("ch", "cn", "cm")]
            for t, c in enumerate(p.get("contacto") or []):
                celdas += [mano(leer(d / f"{n}_t{t}v.png"), c["mano"]) if "mano" in c else cabeza(leer(d / f"{n}_t{t}v.png"), c["cara"])] + [chico(leer(d / f"{n}_t{t}{x}.png")) for x in ("h0", "h7", "n0", "n7", "i0", "m0", "m7")]
            f = lambda m: " / ".join(" ".join(m[q]["f"]) or "0" for q in ("woman", "man"))
            dr.text((4, y + 3), f"{p['n']} {p['glosa']} · {f(p['antes'])} -> {f(p['nuevo'])}{' · NO: ' + '; '.join(p['porque']) if p['porque'] else ''}"[:190], fill=(150, 20, 20) if p["porque"] else (20, 20, 20), font=letra)
            for k, c in enumerate(celdas):
                im.paste(Image.fromarray(c), ((k % 8) * LADO + (8 if k % 8 > 3 else 0), y + cab + (k // 8) * LADO))
            y += alto_de(p)
        im.save(d / f"hoja_{h // por + 1}.jpg", quality=86)
        print(d / f"hoja_{h // por + 1}.jpg")


if __name__ == "__main__":
    main()
