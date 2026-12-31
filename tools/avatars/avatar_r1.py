"""Avatares de realismo (D-I8-72): parte de los GLB activos `avatar_asl_{mujer,hombre}_i8.glb` y escribe `avatar_asl_{mujer,hombre}_r1.glb`. No toca ninguno de los anteriores.
La página solo los pide con `?realismo=1`.

  /home/seven/asl/.venv/bin/python tools/avatars/avatar_r1.py                 los dos
  … avatar_r1.py hombre --sin costados --salida /ruta/prueba.glb              uno, sin algunos pasos

Pasos, en este orden (--sin los apaga):
  huecos    Woman: agujeros pequeños de la ropa, por los que se veía el interior
  hombros   el escalón de la manga y la axila: la malla se alisa ahí y los pesos pasan del tronco al brazo poco a poco, para que el brazo no arrastre el costado
  costados  la ropa vista de lado: donde solo había un promedio liso, el tejido de verdad se dobla hacia el costado y se cierra en una costura, como una prenda
  cara      las gafas y las cejas pintadas en la piel, que se veían dobles: las de verdad ya son malla
  marca     `signseal_realismo`: la app usa con estos GLB la luz y el movimiento de D-I8-72
"""
import argparse
import io
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from glb_edit import Glb, Malla, lazos, piezas  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]
MODELOS = RAIZ / "apps/web/public/models"
PASOS = ["huecos", "hombros", "costados", "cara", "marca"]
LADOS = ("left", "right")
DEPURAR = os.environ.get("R1_DEPURAR")   # carpeta donde dejar vistas de comprobación
unit = lambda v: v / np.linalg.norm(v)
suave = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))


def raster(XY, F, ancho, alto, Z=None):
    """triángulos dibujados en una rejilla: qué triángulo hay en cada punto (−1, ninguno) y sus coordenadas dentro de él. Con `Z`, gana el de mayor Z"""
    cual = np.full((alto, ancho), -1, np.int32); bar = np.zeros((alto, ancho, 3), np.float32); prof = np.full((alto, ancho), -np.inf, np.float32)
    T = XY[F]; lo = np.floor(T.min(1)).astype(int); hi = np.ceil(T.max(1)).astype(int); a, b, c = T[:, 0], T[:, 1], T[:, 2]
    det = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    for k in np.flatnonzero(np.abs(det) > 1e-9):
        x0, y0, x1, y1 = max(lo[k, 0], 0), max(lo[k, 1], 0), min(hi[k, 0] + 1, ancho), min(hi[k, 1] + 1, alto)
        if x0 >= x1 or y0 >= y1: continue
        X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5); dx, dy = X - a[k, 0], Y - a[k, 1]
        u = (dx * (c[k, 1] - a[k, 1]) - dy * (c[k, 0] - a[k, 0])) / det[k]; v = (dy * (b[k, 0] - a[k, 0]) - dx * (b[k, 1] - a[k, 1])) / det[k]; w = 1 - u - v
        d = (u > -0.02) & (v > -0.02) & (w > -0.02)
        if Z is not None: z = w * Z[F[k, 0]] + u * Z[F[k, 1]] + v * Z[F[k, 2]]; d &= z > prof[y0:y1, x0:x1]
        if not d.any(): continue
        cual[y0:y1, x0:x1][d] = k; bar[y0:y1, x0:x1][d] = np.stack([w, u, v], -1)[d]
        if Z is not None: prof[y0:y1, x0:x1][d] = z[d]
    return cual, bar


def leer(img, x, y):
    """color con interpolación en coordenadas de píxel"""
    H, W = img.shape[:2]; x, y = np.clip(x - 0.5, 0, W - 1.001), np.clip(y - 0.5, 0, H - 1.001); i, j = x.astype(int), y.astype(int); u, v = (x - i)[:, None], (y - j)[:, None]
    return (img[j, i] * (1 - u) + img[j, i + 1] * u) * (1 - v) + (img[j + 1, i] * (1 - u) + img[j + 1, i + 1] * u) * v


PPM = 1800   # píxeles por metro de las vistas de frente y de espalda


def vista(m, img, F, signo):
    """la malla con su textura, vista de frente (signo 1) o de espalda (−1) sin perspectiva: imagen, dónde hay algo bien visto y el origen"""
    P = m.P[F].reshape(-1, 3); o = P.min(0) - 0.01; ancho, alto = ((np.ptp(P[:, 0]) + 0.02) * PPM).astype(int), ((np.ptp(P[:, 1]) + 0.02) * PPM).astype(int); XY = (m.P[:, :2] - o[:2]) * PPM
    cual, bar = raster(XY, F, ancho, alto, signo * m.P[:, 2]); ok = cual >= 0; T = F[cual[ok]]; uv = (m.U[T] * bar[ok][:, :, None]).sum(1); nz = signo * (m.N[T] * bar[ok][:, :, None]).sum(1)[:, 2]
    I = np.zeros((alto, ancho, 3)); I[ok] = leer(img, uv[:, 0] * img.shape[1], uv[:, 1] * img.shape[0]); B = np.zeros((alto, ancho)); B[ok] = nz > 0.5
    return I, B, o


def vecinos(s, F):
    """matriz de vecindad de la malla soldada, con cada fila repartida entre sus vecinos"""
    from scipy.sparse import coo_matrix, diags
    T = s[F]; e = np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]; e = np.unique(np.sort(e, 1), axis=0); e = e[e[:, 0] != e[:, 1]]; n = s.max() + 1
    A = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); g = np.asarray(A.sum(1)).ravel(); return diags(1 / np.maximum(g, 1)) @ A


def por_punto(s, X):
    """media de los vértices repetidos por las costuras de la textura"""
    n = np.bincount(s, minlength=s.max() + 1); X = X.reshape(len(X), -1); return np.array([np.bincount(s, X[:, k], s.max() + 1) for k in range(X.shape[1])]).T / np.maximum(n, 1)[:, None]


# ------------------------------------------------------------------ agujeros
def huecos(g, m):
    s = m.soldar(); rep = np.zeros(s.max() + 1, int); rep[s] = np.arange(len(s)); n = 0
    for z in lazos(s[m.F]):
        L = rep[z]
        if len(L) > 12: continue
        c = m.P[L].mean(0); k = L[np.argmin(np.linalg.norm(m.P[L] - c, axis=1))]; F = np.array([(L[(i + 1) % len(L)], L[i], -1) for i in range(len(L))]); u = m.U[k]
        base = m.agregar(np.r_[m.P[L], [c]], u, np.r_[m.W[L], m.W[L].mean(0, keepdims=True)], np.zeros((0, 3), int), np.r_[m.N[L], [unit(m.N[L].sum(0))]]); q = len(L)
        T = np.array([(base + (i + 1) % q, base + i, base + q) for i in range(q)]); no = np.cross(m.P[T[:, 1]] - m.P[T[:, 0]], m.P[T[:, 2]] - m.P[T[:, 0]]).sum(0)
        if no @ m.N[L].sum(0) < 0: T = T[:, ::-1]
        m.F = np.r_[m.F, T]; n += 1
    print(f"  huecos: {n} cerrados")


# ------------------------------------------------------------------ hombro y axila
def hombros(g, m, quien):
    H = g.cabeza; s = m.soldar(); A = vecinos(s, m.F); P, W = por_punto(s, m.P), por_punto(s, m.W); zona = np.zeros(len(P)); zp = np.zeros(len(P))
    for l in LADOS:
        S, E = H[f"{l}UpperArm"], H[f"{l}LowerArm"]; d = np.linalg.norm(P - (S + 0.15 * (E - S)), axis=1); zona = np.maximum(zona, suave((0.17 - d) / 0.06)); zp = np.maximum(zp, suave((0.12 - d) / 0.05))
    # la manga y el puño ya están resueltos (D-I8-67), y del cuello para arriba manda la cabeza
    zp *= suave((H["neck"][1] + 0.01 - P[:, 1]) / 0.03) if quien == "mujer" else 0
    for _ in range(ITER_PESOS): W += zona[:, None] * 0.6 * (A @ W - W)
    # alisado sin encoger (Taubin)
    P0 = P.copy()
    for _ in range(ITER_FORMA if quien == "mujer" else 0):
        for k in (0.5, -0.52): P += k * zp[:, None] * (A @ P - P)
    m.P = m.P + (P - P0)[s]; w = zona[s] > 0; m.W[w] = W[s][w]; print(f"  hombros: {(zona > 0).sum()} puntos; la malla se mueve hasta {np.linalg.norm(P - P0, axis=1).max()*1000:.0f} mm"); m.normales(np.flatnonzero(zp[s] > 0))


ITER_PESOS, ITER_FORMA = 12, 20


# ------------------------------------------------------------------ gafas y cejas pintadas en la piel
def cara(g, quien):
    p = next(m for m in g.j["meshes"] if m["primitives"][0].get("targets"))["primitives"][0]; a = p["attributes"]; P, U, F = g.leer(a["POSITION"]).astype(float), g.leer(a["TEXCOORD_0"]).astype(float), g.leer(p["indices"]).reshape(-1, 3).astype(int); N = g.leer(a["NORMAL"]).astype(float)
    k = g.j["materials"][p["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]; img = g.imagen(k); alto, ancho = img.shape[:2]; cual, bar = raster(U * [ancho, alto], F, ancho, alto); lleno = cual >= 0; yy, xx = np.nonzero(lleno); T = F[cual[lleno]]; q = (P[T] * bar[lleno][:, :, None]).sum(1); n = (N[T] * bar[lleno][:, :, None]).sum(1); C = img[yy, xx]
    return p, P, N, F, q, n, C, yy, xx, img, k


# ------------------------------------------------------------------ la ropa vista de lado
DOBLEZ = np.radians(56)   # hasta este ángulo desde el frente (o la espalda) el tejido se ve bien; desde ahí se repite doblado


def costados(g, cuerpo, quien):
    H = g.cabeza; k_img = g.j["materials"][cuerpo.p["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]; img = g.imagen(k_img); alto, ancho = img.shape[:2]
    F = cuerpo.F; W = cuerpo.W; C = cuerpo.P[F].mean(1); peso = lambda hs: sum(W[:, g.idx[h]] for h in hs if h in g.idx)[F].mean(1)
    zonas = [(f"brazo {l}", [f"{l}UpperArm", f"{l}LowerArm"], [H[f"{l}UpperArm"], H[f"{l}LowerArm"], H[f"{l}Hand"]]) for l in LADOS]
    # los triángulos que cierran la manga por dentro cruzan media textura: ni se pintan ni pintan
    a2 = lambda q: np.abs((q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 1, 1] - q[:, 0, 1]) * (q[:, 2, 0] - q[:, 0, 0])); T3 = cuerpo.P[F]; liso = np.unique(np.round(cuerpo.U[F[a2(cuerpo.U[F] * [ancho, alto]) < 1e-3]].reshape(-1, 2) * [ancho, alto]).astype(int), axis=0); dens = a2(cuerpo.U[F] * [ancho, alto]) / np.maximum(np.linalg.norm(np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]), axis=1), 1e-12); F = F[dens < 12 * np.median(dens)]; C = cuerpo.P[F].mean(1)
    brazos = peso(["leftUpperArm", "leftLowerArm", "rightUpperArm", "rightLowerArm"]); cual, bar = raster(cuerpo.U * [ancho, alto], F, ancho, alto); lleno = cual >= 0; nuevo = img.copy(); hechos = 0
    zonas.append(("tronco", None, None))
    for nombre, hs, eje in zonas:
        sel = peso(hs) > 0.5 if hs else (brazos < 0.5) & (C[:, 1] < H["leftUpperArm"][1] - 0.02) & (C[:, 1] > H["hips"][1] - 0.12)
        Fs = F[sel]; vis = {s: vista(cuerpo, img, Fs, s) for s in (1, -1)}; en = lleno & sel[np.where(lleno, cual, 0)]; T = F[cual[en]]; b = bar[en][:, :, None]; p = (cuerpo.P[T] * b).sum(1); n = (cuerpo.N[T] * b).sum(1)
        q = cuerpo.P[np.unique(Fs)]
        if eje:
            A, B, D = eje; u1, u2 = unit(B - A), unit(D - B)
            def coord(x):
                t1, t2 = (x - A) @ u1, (x - B) @ u2; seg = (x - B) @ (u1 + u2) > 0; L = np.linalg.norm(B - A); t = np.where(seg, L + t2, t1); c = np.where(seg[:, None], B + t2[:, None] * u2, A + t1[:, None] * u1); u = np.where(seg[:, None], u2, u1)
                e = np.c_[u[:, 1], -u[:, 0], 0 * u[:, 0]]; e /= np.linalg.norm(e, axis=1, keepdims=True); f = np.cross(e, u); f *= np.sign(f[:, 2:3]); return t, ((x - c) * e).sum(1), ((x - c) * f).sum(1), c, e
        else:
            c0 = np.array([0, 0, 0.0]); y0 = q[:, 1]
            def coord(x): return x[:, 1], x[:, 0], x[:, 2], np.c_[0 * x[:, 0], x[:, 1], 0 * x[:, 0]], np.tile([1.0, 0, 0], (len(x), 1))
        # semiejes y centro de la sección, a lo largo de la prenda
        t, s, z, _, _ = coord(q); bins = np.linspace(t.min(), t.max(), 40); med = (bins[1:] + bins[:-1]) / 2; k = np.clip(np.digitize(t, bins) - 1, 0, 38); lim = np.array([[np.percentile(s[k == i], 1), np.percentile(s[k == i], 99), np.percentile(z[k == i], 1), np.percentile(z[k == i], 99)] if (k == i).sum() > 8 else [np.nan] * 4 for i in range(39)])
        ok = ~np.isnan(lim[:, 0]); lim = np.array([np.interp(med, med[ok], lim[ok, j]) for j in range(4)]).T; lim = np.array([np.convolve(np.pad(lim[:, j], 1, "edge"), [0.25, 0.5, 0.25], "valid") for j in range(4)]).T
        t, s, z, c, e = coord(p); L = np.array([np.interp(t, med, lim[:, j]) for j in range(4)]).T; cs, a, cz, bb = (L[:, 0] + L[:, 1]) / 2, (L[:, 1] - L[:, 0]) / 2, (L[:, 2] + L[:, 3]) / 2, (L[:, 3] - L[:, 2]) / 2
        th = np.arctan2((s - cs) / a, (z - cz) / bb); frente = np.abs(th) < np.pi / 2; col = np.zeros((len(p), 3)); vale = np.zeros(len(p), bool)
        for sg, cara in ((1, frente), (-1, ~frente)):
            h = np.where(sg > 0, np.abs(th), np.pi - np.abs(th)); h2 = np.where(h > DOBLEZ, 2 * DOBLEZ - h, h); s2 = cs + a * np.sign(th) * np.sin(h2); r = c + s2[:, None] * e; I, Bv, o = vis[sg]; x, y = (r[:, 0] - o[0]) * PPM, (r[:, 1] - o[1]) * PPM
            i, j = np.clip(x.astype(int), 0, I.shape[1] - 1), np.clip(y.astype(int), 0, I.shape[0] - 1); v = Bv[j, i] > 0; col[cara] = leer(I, x, y)[cara]; vale[cara] = v[cara]
        # solo donde la vista de frente y la de espalda no llegaban: lo bien pintado se queda como está
        m = suave((0.66 - np.abs(n[:, 2])) / 0.14) * vale; m *= suave((np.minimum(np.abs(th), np.pi - np.abs(th)) - np.radians(30)) / np.radians(12)); yy, xx = np.nonzero(en); nuevo[yy, xx] = nuevo[yy, xx] * (1 - m[:, None]) + col * m[:, None]; hechos += (m > 0.5).sum()
        print(f"  costados, {nombre}: {en.sum()} píxeles, {(m > 0.5).sum()} rehechos, {((np.abs(n[:, 2]) < 0.5) & ~vale).sum()} sin tejido que copiar")
    if DEPURAR: Image.fromarray(np.r_[vista(cuerpo, img, F, 1)[0], vista(cuerpo, nuevo, F, 1)[0]].astype(np.uint8)[::-1]).save(f'{DEPURAR}/{quien}_vista.png')
    # el borde de cada pieza se extiende hacia el fondo, para que la textura reducida no traiga el negro de alrededor
    from scipy import ndimage
    d, (iy, ix) = ndimage.distance_transform_edt(~lleno, return_indices=True); borde = (d > 0) & (d < 12); nuevo[borde] = nuevo[iy[borde], ix[borde]]
    # los puños toman su color de un solo punto de la textura: esos puntos se quedan como estaban
    for x, y in liso: a = slice(max(0, y - 6), y + 7), slice(max(0, x - 6), x + 7); nuevo[a] = img[a]
    poner_imagen(g, k_img, nuevo)


def poner_imagen(g, k, x, calidad=92):
    b = io.BytesIO(); Image.fromarray(np.clip(np.round(x), 0, 255).astype(np.uint8)).save(b, "JPEG", quality=calidad, subsampling=0); i = g.j["images"][g.j["textures"][k]["source"]]; i["mimeType"] = "image/jpeg"; g.trozos[i["bufferView"]] = b.getvalue()


def construir(quien, salida, sin=()):
    g = Glb(MODELOS / f"avatar_asl_{quien}_i8.glb"); hace = lambda p: p not in sin
    print(f"{quien} → {salida}"); cuerpo = Malla(g, "body")
    if hace("huecos") and quien == "mujer": huecos(g, cuerpo)
    if hace("hombros"): hombros(g, cuerpo, quien)
    if hace("costados"): costados(g, cuerpo, quien)
    if hace("marca"): g.j["scenes"][g.j.get("scene", 0)].setdefault("extras", {})["signseal_realismo"] = 1
    cuerpo.guardar(); g.guardar(salida); print("  triángulos", sum(g.j["accessors"][p["indices"]]["count"] // 3 for m in g.j["meshes"] for p in m["primitives"]), "·", round(Path(salida).stat().st_size / 1e6, 2), "MB")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("quien", nargs="?", choices=["mujer", "hombre"]); ap.add_argument("--sin", default=""); ap.add_argument("--salida")
    A = ap.parse_args(); sin = [x for x in A.sin.split(",") if x]; assert set(sin) <= set(PASOS), f"pasos: {PASOS}"
    for q in [A.quien] if A.quien else ["mujer", "hombre"]:
        s = Path(A.salida) if A.salida else MODELOS / f"avatar_asl_{q}_r1.glb"; assert s.name.endswith("_r1.glb") or MODELOS not in s.resolve().parents, "en models/ solo se escriben los *_r1.glb"
        construir(q, s, sin)
