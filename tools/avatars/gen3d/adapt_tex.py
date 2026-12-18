"""Adaptación de I4 a las referencias: texturas de ropa, pelo y zapatos de I4 tomadas de la malla generada (I5).

adapt_tex.py WHO RES

Entrada:
- tools/avatars/gen/adapt/<who>_proxy.npz (rig_i5.py --dump-proxy): mallas de I4 llevadas a la forma de la malla
  generada (esqueleto ajustado + skinning), con sus UV.
- tools/avatars/gen/clean_hd/<who>/sg_body_s0_{pos,nrm,cov}.npy + _tex.png: superficie de la malla generada con el
  color proyectado de la hoja (frente + perfil + espejo; espalda rellenada).

Para cada téxel de cada prenda de I4: posición 3D (baricéntrica en la forma deformada) → punto más cercano de la malla
generada con normal compatible (k = 16 vecinos; se elige el primero con n·n' > 0,25) → su color. Islas sangradas 4 px.
Salida: tools/avatars/gen/adapt/<who>_<objeto>.png (convención de Blender: fila 0 = v = 1 arriba, como PIL).
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[3]
who = sys.argv[1]
R = int(sys.argv[2]) if len(sys.argv) > 2 else 1024
AD = ROOT / "tools/avatars/gen/adapt"
d = np.load(AD / f"{who}_proxy.npz")
objs = json.loads(str(d["objs"]))
pos, tris, uv = d["pos"], d["tris"], d["uv"]

base = ROOT / f"tools/avatars/gen/clean_hd/{who}/sg_body_s0"
P5 = np.load(f"{base}_pos.npy")
N5 = np.load(f"{base}_nrm.npy")
C5m = np.load(f"{base}_cov.npy")
T5 = np.asarray(Image.open(f"{base}_tex.png").convert("RGB"))[::-1]      # _tex.png está volteada para Blender
cov = C5m.astype(bool) if C5m.dtype != bool else C5m
p5 = P5[cov][:, :3]
n5 = N5[cov][:, :3]
n5 /= np.linalg.norm(n5, axis=1, keepdims=True) + 1e-9
c5 = T5[cov]
tree = cKDTree(p5)
# piel del dibujo (de rig_i5: textura de las manos): en ropa y pelo se descartan vecinos con ese color (la textura
# generada pinta piel donde la mano del dibujo toca el pantalón, y la frente al borde del pelo)
rj = json.loads((ROOT / f"tools/avatars/gen/rig/{who}_3d.json").read_text())
skin = np.array(rj.get("piel_manos_srgb") or [0.98, 0.67, 0.45]) * 255
skinlike = np.linalg.norm(c5.astype(np.float32) - skin, axis=1) < 75
cf = c5.astype(np.int32)
skin_hue = (cf[:, 0] > cf[:, 1]) & (cf[:, 1] > cf[:, 2]) & (cf[:, 0] - cf[:, 2] > 45) & (cf[:, 0] > 115) & (cf[:, 1] > 65)
HZ = p5[:, 2].max()
# árboles solo con téxeles que no son piel (para cuando los 32 vecinos más cercanos son todos piel: la mano entera)
# mano del dibujo (piel bajo el 60 % de la altura) y lo que está a < 3 cm (puños, contornos): no sirve para el pantalón
hand_pts = p5[(skinlike | skin_hue) & (p5[:, 2] < 0.6 * HZ)]
near_hand = np.isfinite(cKDTree(hand_pts).query(p5, distance_upper_bound=0.03)[0]) if len(hand_pts) else np.zeros(len(p5), bool)
skin_hue = skin_hue | (near_hand & (p5[:, 2] < 0.6 * HZ))
keep_s = ~(skinlike | skin_hue)
keep_l = ~skinlike
tree_s, idx_s = cKDTree(p5[keep_s]), np.where(keep_s)[0]
tree_l, idx_l = cKDTree(p5[keep_l]), np.where(keep_l)[0]
# espalda: en la camisa a cuadros (Man) la espalda generada es un relleno borroso; se usa el frente espejado
MIRROR_BACK = {"man": True}.get(who, False)
zb = np.round(p5[:, 2] / 0.02).astype(int)
cy_z = {}
for z in np.unique(zb):
    q = p5[(zb == z) & (np.abs(p5[:, 0]) < 0.12)]
    if len(q):
        cy_z[z] = (q[:, 1].min() + q[:, 1].max()) / 2
print(f"[adapt] {who}: superficie generada {len(p5)} téxeles", flush=True)

TARGET = ("long", "hair", "afro", "casualsuit", "suit", "shoes")
# pelo: proyección radial desde el centro de la cabeza (cada dirección → superficie más exterior de la malla generada)
HEADCUT = {"woman": 0.185, "man": 0.215}[who]
zc5 = HZ * (1 - HEADCUT)
hm = (p5[:, 2] > zc5 - 0.25) & (np.abs(p5[:, 0]) < 0.3)
top5 = p5[p5[:, 2] > zc5]
hc5 = np.array([(top5[:, 0].min() + top5[:, 0].max()) / 2, (top5[:, 1].min() + top5[:, 1].max()) / 2, zc5 + 0.45 * (HZ - zc5)])
hv = p5[hm] - hc5
hr = np.linalg.norm(hv, axis=1)
tree_dir = cKDTree(hv / hr[:, None])
hidx = np.where(hm)[0]
bod = next(o for o in objs if o[0].endswith("_body"))
bv = pos[bod[1]:bod[2]]
zc4 = bv[:, 2].max() * (1 - HEADCUT)
t4 = bv[bv[:, 2] > zc4]
hc4 = np.array([(t4[:, 0].min() + t4[:, 0].max()) / 2, (t4[:, 1].min() + t4[:, 1].max()) / 2, zc4 + 0.45 * (bv[:, 2].max() - zc4)])
stats = {}


SIMPLE = {"casualsuit05": (8, 5), "casualsuit03": (5, 3), "shoes": (4, 5), "long": (5, 5), "afro": (4, 5)}   # (colores, mediana px)


def simplify(name, col, mask):
    """ropa en pocos colores planos (estilo de la hoja, sin el ruido del tejido): mediana + k-medias + limpieza"""
    from scipy.cluster.vq import kmeans2
    from scipy.ndimage import median_filter
    cfg = next((v for k_, v in SIMPLE.items() if k_ in name), None)
    if cfg is None:
        return col
    k, size = cfg
    sm = median_filter(col, size=(size, size, 1))
    X = sm[mask].astype(np.float64)
    cent, _ = kmeans2(X[:: max(1, len(X) // 40000)], k, minit="++", seed=0)

    def snap(img):
        Y = img[mask].astype(np.float64)
        lab = ((Y[:, None, :] - cent[None]) ** 2).sum(-1).argmin(1)
        out = img.copy()
        out[mask] = cent[lab].astype(np.uint8)
        return out
    q = snap(sm)
    return snap(median_filter(q, size=(size, size, 1)))


GEO = [None, None, None]


def bands(col):
    """cardigan de Woman: rayas horizontales limpias (como la hoja). Cada téxel del cardigan toma el color más
    frecuente de su franja de 1,8 cm (en el torso, por altura; en la manga, a lo largo del brazo).
    Quedan fuera el jean (bajo la cadera) y el centro del frente (remera mostaza y tira marrón, |x| < 7 cm)."""
    idx, P, N = GEO
    c = col[idx].astype(np.int32)
    key = c[:, 0] * 65536 + c[:, 1] * 256 + c[:, 2]
    hip = 0.50 * HZ
    xs = 0.11 * HZ
    cardi = (P[:, 2] > hip) & ~((np.abs(P[:, 0]) < 0.07) & (N[:, 1] < 0))
    sleeve = cardi & (np.abs(P[:, 0]) > xs)
    coord = P[:, 2].copy()
    part = np.where(N[:, 1] < 0, 0, 1)                              # torso: frente / espalda
    for sg in (1, -1):
        sm = sleeve & (np.sign(P[:, 0]) == sg)
        if sm.sum() < 50:
            continue
        xz = P[sm][:, [0, 2]]
        mu = xz.mean(0)
        _, _, vt = np.linalg.svd(xz - mu, full_matrices=False)
        ax = vt[0] * np.sign(vt[0][0] * sg)
        coord[sm] = (xz - mu) @ ax
        part[sm] = 2 if sg > 0 else 3
    b = np.floor(coord / 0.018).astype(np.int64)
    grp = part * 100000 + (b - b.min())
    out = col.copy()
    sub = np.where(cardi)[0]
    order = np.lexsort((key[sub], grp[sub]))
    gs, ks = grp[sub][order], key[sub][order]
    i = 0
    res = np.empty(len(sub), np.int64)
    while i < len(order):
        j = i
        while j < len(order) and gs[j] == gs[i]:
            j += 1
        u, cnt = np.unique(ks[i:j], return_counts=True)
        res[order[i:j]] = u[cnt.argmax()]
        i = j
    rgb = np.stack([res // 65536, (res // 256) % 256, res % 256], 1).astype(np.uint8)
    out[idx[0][sub], idx[1][sub]] = rgb
    return out


def finish_tex(name, col, mask, dist, ok):
    col = simplify(name, col, mask)
    if who == "woman" and "casualsuit" in name:
        col = bands(col)
    # sangrado de islas (evita costuras oscuras con el filtrado y los mipmaps)
    _, (ii, jj) = distance_transform_edt(~mask, return_indices=True)
    grow = distance_transform_edt(~mask) <= 4
    col[grow] = col[ii[grow], jj[grow]]
    short = name.split(".")[-1] if "." in name else name
    Image.fromarray(col[::-1]).save(AD / f"{who}_{short}.png")   # fila 0 de la imagen = v = 1
    stats[short] = {"texeles": int(mask.sum()), "dist_mediana_m": round(float(np.median(dist[:, 0])), 4),
                    "dist_p95_m": round(float(np.percentile(dist[:, 0], 95)), 4), "normal_ok_pct": round(100 * float(ok.any(1).mean()), 1)}
    print(f"[adapt] {name}: {stats[short]}", flush=True)

for name, v0, v1, t0, t1 in objs:
    if not any(k in name for k in TARGET):
        continue
    T = tris[t0:t1] - 0 if False else tris[t0:t1]
    UV = uv[t0:t1]
    img_pos = np.zeros((R, R, 3), np.float32)
    img_nrm = np.zeros((R, R, 3), np.float32)
    mask = np.zeros((R, R), bool)
    for tri, tuv in zip(T, UV):
        A, B, C = pos[tri[0]], pos[tri[1]], pos[tri[2]]
        fn = np.cross(B - A, C - A)
        ln = np.linalg.norm(fn)
        if ln < 1e-12:
            continue
        fn /= ln
        q = tuv * R
        x0, y0 = np.floor(q.min(0)).astype(int)
        x1, y1 = np.ceil(q.max(0)).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0)
        x1, y1 = min(x1, R - 1), min(y1, R - 1)
        if x1 < x0 or y1 < y0:
            continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        v0_, v1_ = q[1] - q[0], q[2] - q[0]
        den = v0_[0] * v1_[1] - v1_[0] * v0_[1]
        if abs(den) < 1e-12:
            continue
        px, py = xs - q[0, 0], ys - q[0, 1]
        b1 = (px * v1_[1] - v1_[0] * py) / den
        b2 = (v0_[0] * py - px * v0_[1]) / den
        b0 = 1 - b1 - b2
        e = -0.5 / max(abs(den) ** 0.5, 1)   # medio téxel de margen
        ins = (b0 >= e) & (b1 >= e) & (b2 >= e)
        if not ins.any():
            continue
        p3 = b0[ins, None] * A + b1[ins, None] * B + b2[ins, None] * C
        rr = (ys[ins] - 0.5).astype(int)
        cc = (xs[ins] - 0.5).astype(int)
        img_pos[rr, cc] = p3
        img_nrm[rr, cc] = fn
        mask[rr, cc] = True
    idx = np.where(mask)
    Q = img_pos[idx]
    Nq = img_nrm[idx]
    GEO[:] = [idx, Q.copy(), Nq.copy()]
    if any(k in name for k in ("long", "hair", "afro")):
        dv = Q - hc4
        dv /= np.linalg.norm(dv, axis=1, keepdims=True) + 1e-9
        _, nbd = tree_dir.query(dv, k=24)
        g = hidx[nbd]
        rad = hr[nbd]
        okc = ~(skinlike[g] | skin_hue[g])
        score = np.where(okc, rad, -1)
        top = np.argsort(-score, 1)[:, :5]                       # 5 más exteriores válidos, promediados
        gg = g[np.arange(len(g))[:, None], top]
        wv = (np.take_along_axis(score, top, 1) > 0).astype(np.float32)[..., None]
        cc_ = (c5[gg].astype(np.float32) * wv).sum(1) / np.maximum(wv.sum(1), 1)
        cc_ *= {"man": 0.85}.get(who, 1.0)
        col = np.zeros((R, R, 3), np.uint8)
        col[idx] = np.clip(cc_, 0, 255).astype(np.uint8)
        dist = np.zeros((len(Q), 1))
        ok = okc
        finish_tex(name, col, mask, dist, ok)
        continue
    if MIRROR_BACK and "suit" in name:
        back = Nq[:, 1] > 0.2
        cy = np.array([cy_z.get(int(z), 0.0) for z in np.round(Q[:, 2] / 0.02)])
        Q = Q.copy()
        Nq = Nq.copy()
        Q[back, 1] = 2 * cy[back] - Q[back, 1]
        Nq[back, 1] = -Nq[back, 1]
    if who == "man" and "suit" in name:   # escote bajo la barba de la malla generada: el cuadrillé de 10 cm más abajo
        nk = (Q[:, 2] > 0.70 * HZ) & (np.abs(Q[:, 0]) < 0.15) & (Nq[:, 1] < 0.2)
        Q = Q.copy()
        Q[nk, 2] -= 0.10
    dist, nb = tree.query(Q, k=32)
    dots = np.einsum("qkj,qj->qk", n5[nb], Nq)
    # bajo la cadera (pantalón) y en el pelo, también se descarta el tono piel en sombra
    strict = np.full(len(Q), any(k in name for k in ("long", "hair", "afro")))
    # escote de la camisa de Man: sin piel ni barba
    neck = (Q[:, 2] > 0.66 * HZ) & (np.abs(Q[:, 0]) < 0.15) & (who == "man")   # Woman: las rayas del cardigan son rojas/naranjas
    if "shoes" not in name:
        strict |= Q[:, 2] < 0.49 * HZ   # pantalón donde el dibujo tiene las manos; puños y ruedo quedan fuera
    ns = ~(skinlike[nb] | (strict[:, None] & skin_hue[nb]))
    if "suit" in name:
        ns &= ~(neck[:, None] & skin_hue[nb] & (cf[nb, 2] > 40))
    ok = (dots > 0.25) & ns
    ok2 = ns
    first = np.where(ok.any(1), ok.argmax(1), np.where(ok2.any(1), ok2.argmax(1), 0))
    sel = nb[np.arange(len(nb)), first]
    bad = ~ok.any(1)
    st2 = strict | neck if "suit" in name else strict
    for tr, ix, m_ in ((tree_s, idx_s, bad & st2), (tree_l, idx_l, bad & ~st2)):
        if m_.any():
            Qm = Q[m_].copy()
            Qm[:, 0] *= np.where(Qm[:, 2] < 0.49 * HZ, 0.6, 1.0)   # pantalón: buscar hacia la pierna, no hacia el puño
            _, nb2 = tr.query(Qm, k=16)
            g = ix[nb2]
            dd2 = np.einsum("qkj,qj->qk", n5[g], Nq[m_]) > 0.25
            f2 = np.where(dd2.any(1), dd2.argmax(1), 0)
            sel[m_] = g[np.arange(len(g)), f2]
    col = np.zeros((R, R, 3), np.uint8)
    col[idx] = c5[sel]
    finish_tex(name, col, mask, dist, ok)
(AD / f"{who}_tex.json").write_text(json.dumps(stats, indent=1, ensure_ascii=False))
