#!/usr/bin/env python
"""I5 F3 etapa 2: proyección de colores de la hoja a la textura 2K (numpy, venv de asl).

Para cada téxel (posición y normal horneadas en clean.py):
  frente  → píxel (x−x0)·PPM, (ztop−z)·PPM de la mitad frontal;   peso max(0, −n_y)^10, visible si no lo tapa nada
  perfil  → píxel (y0−y)·PPM, (ztop−z)·PPM de la mitad de perfil;  lado −X peso max(0, −n_x)^10,
            lado +X con la misma hoja (simetría) peso max(0, n_x)^10
Visibilidad: profundidad del téxel frente al render de posición de cada vista (tolerancia 1 cm).
El contorno negro de la hoja (borde de la silueta) no se proyecta: la máscara de la hoja se erosiona 6 px.
Zonas sin vista (nuca, espalda, bajo los brazos): color del perfil de la hoja en la misma (y, z) a través del volumen;
lo que cae fuera de la hoja: media de los 8 téxeles visibles más cercanos en 3D.
Uso: project.py DIR/NAME   → DIR/NAME_tex.png (+ NAME_vis.png: qué vista pintó cada téxel)"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree

base = sys.argv[1]
info = json.loads(Path(base + ".json").read_text())
cam = info["cam"]
ROOT = Path(__file__).resolve().parents[3]
INP = json.loads((ROOT / "tools/avatars/gen/input/inputs.json").read_text())[info["personaje"]]
sheet = np.asarray(Image.open(ROOT / "docs/referencia" / INP["hoja"]).convert("RGBA")).astype(np.float32) / 255
cut = cam["corte_x"]
HALF = {"front": sheet[:, :cut], "side": sheet[:, cut:]}
if cam.get("perfil_espejado"):   # perfil de la hoja mirando a la izquierda: se trabaja espejado (cara a la derecha)
    HALF["side"] = HALF["side"][:, ::-1]
VALID = {k: ndimage.binary_erosion(v[..., 3] > 0.5, iterations=6) for k, v in HALF.items()}

pos = np.load(base + "_pos.npy")
nrm = np.load(base + "_nrm.npy")
cov = np.load(base + "_cov.npy")
T = pos.shape[0]
P = pos[cov][:, :3]
N = nrm[cov][:, :3]
N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
ppm, x0, y0, zt = cam["ppm"], cam["x0"], cam["y0"], cam["ztop"]
EPS = 0.01 if info["tipo"] == "body" else 0.005   # cabeza: 5 mm (las cabezas TripoSR son relieves finos)
FRONT_BOOST = 8.0   # el frente es la vista de la que salió la geometría: gana hasta ~51° de inclinación
# mezcla selectiva: con cos² las dos proyecciones se superponían ("doble cara" en ¾) cuando la profundidad de la
# malla no coincide con el perfil de la hoja; con cos¹⁰ cada téxel queda casi solo con la vista que lo mira de frente
EXP = float(sys.argv[2]) if len(sys.argv) > 2 else 10.0

cols = np.zeros((len(P), 3), np.float32)
wsum = np.zeros(len(P), np.float32)
src = np.zeros(len(P), np.int8)          # 1 frente, 2 perfil −X, 3 perfil +X
best = np.zeros(len(P), np.float32)


def sample(view, u, v, depth, axis, sign, w, tag):
    D = np.load(f"{base}_depth_{view}.npy")
    img = HALF["front" if view == "front" else "side"]
    ok = VALID["front" if view == "front" else "side"]
    h, wd = D.shape[:2]
    iu, iv = np.round(u).astype(int), np.round(v).astype(int)
    inb = (iu >= 0) & (iu < wd) & (iv >= 0) & (iv < h)
    iu, iv = np.clip(iu, 0, wd - 1), np.clip(iv, 0, h - 1)
    dmap = D[iv, iu]
    # visible: cubierto en el render y no más lejos que la superficie vista (cámara en sign·∞ del eje)
    vis = inb & (dmap[:, 3] > 0.5) & (sign * (depth - dmap[:, axis]) > -EPS) & ok[iv, iu] & (w > 0.02)
    c = img[iv, iu, :3]
    cols[vis] += c[vis] * w[vis, None]
    wsum[vis] += w[vis]
    upd = vis & (w > best)
    src[upd] = tag
    best[upd] = w[upd]
    return int(vis.sum())


stats = {}
stats["frente"] = sample("front", (P[:, 0] - x0) * ppm, (zt - P[:, 2]) * ppm, P[:, 1], 1, -1, FRONT_BOOST * np.clip(-N[:, 1], 0, 1) ** EXP, 1)
stats["perfil_izq"] = sample("side", (y0 - P[:, 1]) * ppm, (zt - P[:, 2]) * ppm, P[:, 0], 0, -1, np.clip(-N[:, 0], 0, 1) ** EXP, 2)
stats["perfil_der"] = sample("sideR", (y0 - P[:, 1]) * ppm, (zt - P[:, 2]) * ppm, P[:, 0], 0, 1, np.clip(N[:, 0], 0, 1) ** EXP, 3)
have = wsum > 0.05
cols[have] /= wsum[have, None]
# lo que ninguna vista ve (nuca, espalda, bajo los brazos): color del perfil de la hoja a la misma altura, sin prueba de
# visibilidad ("a través" del volumen); el relleno por vecinos 3D, solo para lo que cae fuera de la hoja.
miss0 = ~have
# profundidad normalizada por fila: en cada altura, el rango y de la malla se estira al de la silueta de perfil de la
# hoja (frente = borde derecho, nuca = borde izquierdo); sin esto la nuca de una malla menos profunda que el dibujo caía
# sobre la oreja o las gafas del perfil
hs, ws = HALF["side"].shape[:2]
iv = np.clip(np.round((zt - P[:, 2]) * ppm).astype(int), 0, hs - 1)
full = HALF["side"][..., 3] > 0.5
ymin = np.full(hs, np.inf)
ymax = np.full(hs, -np.inf)
np.minimum.at(ymin, iv, P[:, 1])
np.maximum.at(ymax, iv, P[:, 1])
cols_any = full.any(1)
cmin = np.where(cols_any, full.argmax(1), 0)
cmax = np.where(cols_any, ws - 1 - full[:, ::-1].argmax(1), 0)
t = (P[:, 1] - ymin[iv]) / np.maximum(ymax[iv] - ymin[iv], 1e-4)      # 0 = frente, 1 = nuca
iu = np.round(cmax[iv] - t * (cmax[iv] - cmin[iv])).astype(int)
iu = np.clip(iu, 0, ws - 1)
thru = miss0 & cols_any[iv] & VALID["side"][iv, iu]
cols[thru] = HALF["side"][iv[thru], iu[thru], :3]
have = have | thru
stats["perfil_a_traves_pct"] = round(100 * thru.mean(), 1)
src[thru] = 4
# relleno por vecinos 3D
tree = cKDTree(P[have])
miss = ~have
if miss.any():
    d, idx = tree.query(P[miss], k=8)
    w = 1 / (d + 1e-3)
    cols[miss] = (cols[have][idx] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
stats["rellenado_pct"] = round(100 * miss.mean(), 1)
tex = np.zeros((T, T, 3), np.float32)
tex[cov] = cols
# sangrado: los téxeles fuera de las islas toman el color del téxel cubierto más cercano (sin costuras al filtrar)
_, (ii, jj) = ndimage.distance_transform_edt(~cov, return_indices=True)
tex = tex[ii, jj]
Image.fromarray((np.clip(tex, 0, 1) * 255).astype(np.uint8)[::-1]).save(base + "_tex.png")
vis = np.zeros((T, T, 3), np.uint8)
pal = np.array([[90, 90, 90], [230, 120, 40], [60, 140, 230], [60, 200, 120], [200, 80, 200]], np.uint8)
vv = src.copy()
vv[miss] = 0
vis[cov] = pal[vv]
Image.fromarray(vis[::-1]).save(base + "_vis.png")
info["proyeccion"] = stats
Path(base + ".json").write_text(json.dumps(info, indent=1))
print(json.dumps(stats))
