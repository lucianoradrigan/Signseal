#!/usr/bin/env python
"""I4 F1 — coincidencia de silueta personaje ↔ hoja de referencia (frente y perfil). La hoja (docs/referencia/, fuera del
repo) tiene el frente en la mitad izquierda y el perfil en la derecha. Máscara de la hoja: su canal alfa; máscara del personaje: render_comic.py --mask.
Ambas se recortan a su caja, se escalan a la misma altura, se alinean por el centroide horizontal y se calcula IoU.
Salida: docs/silueta_i4.json + figuras superpuestas en tools/avatars/out/comic/val/sil_*.png"""
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
VAL = ROOT / "tools/avatars/out/comic/val"
REF = {"female": ROOT / "docs/referencia/refrencia_mujer.png", "male": ROOT / "docs/referencia/refrencia_hombre.png"}
H = 600


def sheet_mask(img, half):
    """la hoja trae la figura en el canal alfa (el halo de luz del fondo es RGB sobre alfa 0)"""
    al = np.asarray(img.convert("RGBA"))[..., 3]
    w = al.shape[1]
    m = (al[:, :w // 2] if half == "front" else al[:, w // 2:]) > 128
    lab, n = ndimage.label(m)
    if n:
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        m = lab == (1 + int(np.argmax(sizes)))
    return ndimage.binary_fill_holes(m)


def norm(m):
    ys, xs = np.where(m)
    c = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    k = H / c.shape[0]
    c = np.asarray(Image.fromarray(c.astype(np.uint8) * 255).resize((max(1, int(c.shape[1] * k)), H))) > 127
    cx = int(np.mean(np.where(c)[1]))
    out = np.zeros((H, 800), bool)
    x0 = 400 - cx
    xs0, xs1 = max(0, x0), min(800, x0 + c.shape[1])
    out[:, xs0:xs1] = c[:, xs0 - x0:xs1 - x0]
    return out


res = {}
for av, ref in REF.items():
    if not ref.exists():
        res[av] = "hoja de referencia ausente"
        continue
    img = Image.open(ref)
    for view in ("front", "side"):
        a = norm(sheet_mask(img, view))
        mk = np.asarray(Image.open(VAL / f"{av}_{view}_mask.png").convert("L")) > 127
        b = norm(mk)
        if view == "side":   # el perfil de la hoja mira a la derecha; el render, hacia donde mire: se prueba el espejo
            bm = b[:, ::-1]
            if (a & bm).sum() / max(1, (a | bm).sum()) > (a & b).sum() / max(1, (a | b).sum()):
                b = bm
        iou = float((a & b).sum() / max(1, (a | b).sum()))
        res[f"{av}_{view}"] = {"iou": round(iou, 3), "area_hoja_px": int(a.sum()), "area_personaje_px": int(b.sum()),
                               "personaje_cubre_hoja": round(float((a & b).sum() / max(1, a.sum())), 3)}
        ov = np.zeros((H, 800, 3), np.uint8)
        ov[a & ~b] = (230, 90, 70)
        ov[b & ~a] = (70, 120, 230)
        ov[a & b] = (200, 200, 200)
        Image.fromarray(ov).save(VAL / f"sil_{av}_{view}.png")
res["_doc"] = "IoU de siluetas a la misma altura (gris = coinciden, rojo = solo hoja, azul = solo personaje). Pose de hoja: brazos abajo."
(ROOT / "docs/silueta_i4.json").write_text(json.dumps(res, indent=1, ensure_ascii=False))
print(json.dumps(res, ensure_ascii=False))
