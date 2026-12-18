"""Cara y manos en textura (bordes nítidos, estilo de la hoja), sobre el personaje I4 adaptado.

uso: python face_tex.py WHO [RES]     (antes: face_dump.py en Blender → gen/adapt/<who>_face.npz)

I4 pinta la piel por vértice: con ~8k vértices los labios, el rubor y la barba quedan como manchas difusas.
Aquí todo se pinta en el espacio UV del cuerpo, téxel a téxel, decidiendo cada rasgo en 3D (posición de reposo):
- piel: color de vértice de I4 interpolado (rubor, sombra de barba), sin el halo rosado de los labios;
- labios: contorno del grupo «lips» (peso interpolado > 0,5), color de la hoja y contorno oscuro de 1 mm
  (el borde interior es la línea de la boca);
- delineado: banda oscura sobre el párpado superior y más fina en el inferior, alrededor del globo ocular;
- uñas: más claras, con contorno; manos con contorno entre dedos (borde de la región de cada dedo);
- ojos (textura propia): iris grande con anillo, pupila y dos brillos, como en la hoja;
- cejas y pestañas: alfa engrosado y color casi negro (cejas marcadas de la hoja).
Salida en gen/adapt: <who>_body.png, <who>_high-poly.png, <who>_<cejas>.rgba.png, <who>_<pestañas>.rgba.png.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, distance_transform_edt, grey_dilation

who = sys.argv[1]
R = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
AD = Path(__file__).resolve().parents[1] / "gen" / "adapt"
D = np.load(AD / f"{who}_face.npz")
names = json.loads(str(D["names"]))
STYLE = {
    "woman": {"lip": (196, 88, 96), "line": (70, 30, 28), "iris": (74, 44, 28), "brow": (46, 29, 20), "nail": (246, 200, 186),
              "liner_up": 0.0016, "liner_lo": 0.0007, "brow_grow": 3, "lash_grow": 3},
    "man": {"lip": (150, 92, 82), "line": (62, 34, 28), "iris": (70, 46, 30), "brow": (36, 23, 15), "nail": (238, 196, 176),
            "liner_up": 0.0012, "liner_lo": 0.0005, "brow_grow": 3, "lash_grow": 1},
}[who]
LINE = np.array(STYLE["line"], np.float32)


def raster(tuv, res):
    """téxel → (triángulo, baricéntricas); -1 fuera de las islas"""
    tri = -np.ones((res, res), np.int32)
    bar = np.zeros((res, res, 3), np.float32)
    P = tuv * res - 0.5
    for t, (a, b, c) in enumerate(P):
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int)
        x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, res - 1), min(y1, res - 1)
        if x1 < x0 or y1 < y0:
            continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        v0, v1 = b - a, c - a
        den = v0[0] * v1[1] - v1[0] * v0[1]
        if abs(den) < 1e-12:
            continue
        px, py = xs - a[0], ys - a[1]
        l1 = (px * v1[1] - v1[0] * py) / den
        l2 = (v0[0] * py - px * v0[1]) / den
        l0 = 1 - l1 - l2
        inside = (l0 >= -1e-4) & (l1 >= -1e-4) & (l2 >= -1e-4)
        tri[ys[inside], xs[inside]] = t
        bar[ys[inside], xs[inside]] = np.stack([l0, l1, l2], -1)[inside]
    return tri, bar


def interp(tri, bar, per_corner):
    """per_corner (T,3,C) → (R,R,C) en los téxeles cubiertos"""
    m = tri >= 0
    out = np.zeros(tri.shape + per_corner.shape[2:], np.float32)
    out[m] = np.einsum("nk,nkc->nc", bar[m], per_corner[tri[m]])
    return out


def bleed(img, mask, px=6):
    _, (ii, jj) = distance_transform_edt(~mask, return_indices=True)
    g = distance_transform_edt(~mask) <= px
    img[g] = img[ii[g], jj[g]]
    return img


def save(img, name, mask=None):
    if mask is not None:
        img = bleed(img, mask)
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)[::-1]).save(AD / f"{who}_{name}")
    print(f"[face_tex] {who}_{name}", flush=True)


# ------------------------------------------------------------------ ojos
ep = D["eyes_pos"]
cL, cR = ep[ep[:, 0] > 0].mean(0), ep[ep[:, 0] < 0].mean(0)
eye_r = float(np.linalg.norm(ep[ep[:, 0] > 0] - cL, axis=1).max())

# ------------------------------------------------------------------ cuerpo
tv, tuv, tcol = D["body_tv"], D["body_tuv"], D["body_tcol"]
tri, bar = raster(tuv, R)
m = tri >= 0
pos = interp(tri, bar, D["body_pos"][tv])
col = interp(tri, bar, tcol[..., :3] * 255)
w = {g: interp(tri, bar, D[f"body_w_{g}"][tv][..., None])[..., 0] for g in ("lips", "nails", "hand", "head")}
px_per_m = None
# escala UV: téxeles por metro en la cara (para anchos de línea físicos)
face_t = np.where(D["body_w_head"][tv].mean(1) > 0.9)[0]
if len(face_t):
    P3 = D["body_pos"][tv[face_t]]
    U2 = tuv[face_t] * R
    a3 = np.linalg.norm(np.cross(P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0]), axis=1)
    e1, e2 = U2[:, 1] - U2[:, 0], U2[:, 2] - U2[:, 0]
    a2 = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0])
    px_per_m = float(np.sqrt(np.median(a2[a3 > 0] / a3[a3 > 0])))
print(f"[face_tex] {who}: ~{px_per_m:.0f} téxeles/m en la cara; ojo r={eye_r * 1000:.1f} mm", flush=True)


def px(mm):
    return max(1, int(round(mm / 1000 * px_per_m)))


# piel sin el halo rosado de los labios: lo que I4 tiñó (peso > 0,05) y no es labio toma la piel vecina
lips = m & (w["lips"] > 0.5)
halo = m & (w["lips"] > 0.04) & ~lips
src = m & ~halo & ~lips
_, (ii, jj) = distance_transform_edt(~src, return_indices=True)
col[halo | lips] = col[ii[halo | lips], jj[halo | lips]]
# labios: color plano con sombreado mínimo arriba/abajo, contorno oscuro (dentro de la isla del labio)
col[lips] = STYLE["lip"]
edge = lips & binary_dilation(~lips, iterations=px(0.9))
col[edge] = LINE
# comisuras: pequeño trazo hacia afuera (la sonrisa de la hoja)
mouth = D["body_pos"][D["body_w_lips"] > 0.5]
if len(mouth):
    mc = mouth.mean(0)
    hw = np.abs(mouth[:, 0] - mc[0]).max()
    for s in (1, -1):
        cx = mc[0] + s * hw
        d = np.hypot(pos[..., 0] - (cx + s * 0.0025), (pos[..., 2] - (mc[2] + 0.0015)) * 1.6)
        corner = m & (d < 0.0028) & (pos[..., 1] < mc[1] + 0.01) & ~lips & (w["head"] > 0.5)
        col[corner] = col[corner] * 0.35 + LINE * 0.65
# delineado: piel que toca el globo ocular (borde del párpado), junto a la raíz de las pestañas
from scipy.spatial import cKDTree
lp = D["lashes_pos"]
lroot = np.concatenate([lp[(lp[:, 0] > 0) == (c[0] > 0)][np.argsort(np.linalg.norm(lp[(lp[:, 0] > 0) == (c[0] > 0)] - c, axis=1))[:60]] for c in (cL, cR)])
near_lash = np.zeros(m.shape, bool)
near_lash[m] = cKDTree(lroot).query(pos[m], distance_upper_bound=0.004)[0] < 0.004
for c in (cL, cR):
    rel = pos - c
    d = np.linalg.norm(rel, axis=-1) - eye_r
    front = rel[..., 1] < -0.25 * eye_r
    up = rel[..., 2] > -0.05 * eye_r
    near = m & front & (w["head"] > 0.5) & (np.abs(rel[..., 0]) < 1.6 * eye_r) & near_lash
    liner = near & ((up & (d < STYLE["liner_up"])) | (~up & (d < STYLE["liner_lo"])))
    col[liner] = LINE * 0.6
# uñas y contorno de dedos
nails = m & (w["nails"] > 0.5)
col[nails] = STYLE["nail"]
col[nails & binary_dilation(~nails, iterations=px(0.6))] = col[nails & binary_dilation(~nails, iterations=px(0.6))] * 0.55 + LINE * 0.45
save(col, "body.png", m)

# ------------------------------------------------------------------ ojos (textura del globo)
RE = 512
tri, bar = raster(D["eyes_tuv"], RE)
me_ = tri >= 0
ep3 = interp(tri, bar, ep[D["eyes_tv"]])
cen = np.where((ep3[..., 0] > 0)[..., None], cL, cR)
dv = ep3 - cen
dv /= np.linalg.norm(dv, axis=-1, keepdims=True) + 1e-9
k = -dv[..., 1]
img = np.full((RE, RE, 3), (248, 244, 238), np.float32)
iris = np.array(STYLE["iris"], np.float32)
t = np.clip((k - 0.74) / 0.2, 0, 1)[..., None]
lower = np.clip(-dv[..., 2] * 3, 0, 1)[..., None]      # iris más claro abajo
ic = iris * (1 + 0.6 * lower) * (1 - 0.35 * t)
img = np.where((k > 0.74)[..., None], ic, img)
img[(k > 0.715) & (k <= 0.74)] = (20, 12, 10)
img[k > 0.93] = (16, 10, 8)
for hx, hz, r in ((0.28, 0.3, 0.985), (-0.2, -0.22, 0.995)):
    h = np.array([hx, -1, hz])
    h /= np.linalg.norm(h)
    img[(dv @ h) > r] = 255
save(img, "high-poly.png", me_)

# ------------------------------------------------------------------ cejas y pestañas (alfa engrosado)
for key, grow, color in (("brows", STYLE["brow_grow"], STYLE["brow"]), ("lashes", STYLE["lash_grow"], (20, 14, 12))):
    if f"{key}_alpha" not in D:
        continue
    a = D[f"{key}_alpha"]            # filas de Blender (fila 0 = v 0)
    a = grey_dilation(a, size=(grow, grow)) if grow > 1 else a
    a = (a > 0.35).astype(np.float32)
    rgba = np.zeros(a.shape + (4,), np.float32)
    rgba[..., :3] = color
    rgba[..., 3] = a * 255
    short = names[key].split(".")[-1]
    Image.fromarray(rgba.astype(np.uint8)[::-1]).save(AD / f"{who}_{short}.rgba.png")
    print(f"[face_tex] {who}_{short}.rgba.png", flush=True)
