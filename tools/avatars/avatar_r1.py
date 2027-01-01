"""Avatares de realismo (D-I8-72): parte de los GLB activos `avatar_asl_{mujer,hombre}_i8.glb` y escribe `avatar_asl_{mujer,hombre}_r2.glb` (los `_r1` son la primera versión, sin barba ni cejas: `--sin barba,cejas`). No toca ninguno de los anteriores.
La página solo los pide con `?realismo=1`.

  /home/seven/asl/.venv/bin/python tools/avatars/avatar_r1.py                 los dos
  … avatar_r1.py hombre --sin costados --salida /ruta/prueba.glb              uno, sin algunos pasos

Pasos, en este orden (--sin los apaga):
  huecos    Woman: agujeros pequeños de la ropa, por los que se veía el interior
  pelo      Woman: los mechones sobre los hombros y el escote acababan en un borde abierto y dentado: el borde entra en el pelo y en el cuello
  hombros   el escalón de la manga y la axila: la malla se alisa ahí y los pesos pasan del tronco al brazo poco a poco, para que el brazo no arrastre el costado
  costados  la ropa vista de lado: donde solo había un promedio liso, el tejido de verdad se dobla hacia el costado y se cierra en una costura, como una prenda
  cara      las gafas y las cejas pintadas en la piel, que se veían dobles: las de verdad ya son malla
  nuca      Man: la tira de camisa que flotaba detrás del cuello y la piel en mosaico
  barba     Man: la barba sobresalía por delante y asomaba a través de la muñeca (GRASS). Se retira hacia el mentón; el punto más bajo no cambia
  cejas     más recorrido de cejas, el mismo de las copias del piloto de oraciones (D-SEN-03, `cejas_piloto.py`): así hay un solo par de avatares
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
PASOS = ["huecos", "pelo", "hombros", "costados", "codo", "cara", "ojos", "nuca", "barba", "cejas", "marca"]
LADOS = ("left", "right")
DEPURAR = os.environ.get("R1_DEPURAR")   # carpeta donde dejar vistas de comprobación
unit = lambda v: v / np.linalg.norm(v)
unit_ = lambda v: v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)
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


# ------------------------------------------------------------------ mechones y escote de Woman
def pelo(g, m):
    """el pelo que cae sobre los hombros es del cuerpo y acababa en un borde abierto, en serrucho; el escote, en picos. Ese borde se lleva hasta la cabeza (pelo o cuello) y lo de cerca lo acompaña"""
    from scipy.spatial import cKDTree
    q = next(x for x in g.j["meshes"] if x["primitives"][0].get("targets"))["primitives"][0]; a = q["attributes"]; X, N, T = g.leer(a["POSITION"]).astype(float), g.leer(a["NORMAL"]).astype(float), g.leer(q["indices"]).reshape(-1, 3).astype(int)
    X, N = np.r_[X, X[T].mean(1)], np.r_[N, N[T].mean(1)]; s = m.soldar(); P = por_punto(s, m.P); A = vecinos(s, m.F); fijo = np.zeros(len(P), bool)
    for z in lazos(s[m.F]):
        if len(z) >= 6 and P[z][:, 1].mean() > 1.335: fijo[z] = True
    d, i = cKDTree(X).query(P[fijo]); mueve = X[i] - 0.004 * N[i] - P[fijo]; k = np.minimum(1, LLEGA / np.maximum(np.linalg.norm(mueve, axis=1), 1e-9)); D = np.zeros_like(P); D[fijo] = mueve * k[:, None]; F0 = D[fijo].copy()
    for _ in range(14): D = 0.97 * (A @ D); D[fijo] = F0
    # el borde mismo, sin dientes: cada punto se acerca a la media de sus vecinos del borde
    m.P = m.P + D[s]; cerca = np.linalg.norm(D, axis=1) > 2e-4; m.normales(np.flatnonzero(cerca[s])); print(f"  pelo: {fijo.sum()} puntos del borde; se mueven {np.median(np.linalg.norm(F0, axis=1))*1000:.0f} mm (hasta {np.linalg.norm(F0, axis=1).max()*1000:.0f})")


LLEGA = 0.05


# ------------------------------------------------------------------ hombro y axila
def hombros(g, m, quien):
    H = g.cabeza; s = m.soldar(); A = vecinos(s, m.F); P, W = por_punto(s, m.P), por_punto(s, m.W); zona = np.zeros(len(P)); zp = np.zeros(len(P))
    for l in LADOS:
        S, E = H[f"{l}UpperArm"], H[f"{l}LowerArm"]; d = np.linalg.norm(P - (S + 0.15 * (E - S)), axis=1); zona = np.maximum(zona, suave((0.17 - d) / 0.06)); d2 = np.linalg.norm(P - (S + 0.28 * (E - S)), axis=1); zp = np.maximum(zp, suave((0.135 - d2) / 0.045))
    # la manga y el puño ya están resueltos (D-I8-67), y del cuello para arriba manda la cabeza
    zp *= suave((H["neck"][1] + 0.01 - P[:, 1]) / 0.03) if quien == "mujer" else 0
    for _ in range(ITER_PESOS): W += zona[:, None] * 0.6 * (A @ W - W)
    P0 = P.copy(); radial = {}
    # el pliegue de la manga se metía bajo el hombro y se abría al bajar el brazo: la zona se lleva a una superficie redonda alrededor del brazo, con el radio que ya tenía por fuera
    for l in LADOS if quien == "mujer" else ():
        from scipy.ndimage import gaussian_filter
        S, E = H[f"{l}UpperArm"], H[f"{l}LowerArm"]; u = unit(E - S); e = unit(np.array([-u[1], u[0], 0]) * (1 if u[0] > 0 else -1)); f = np.cross(u, e); q = P - S; t, a_, b_ = q @ u, q @ e, q @ f; r = np.hypot(a_, b_); th = np.arctan2(b_, a_)   # θ = 0: hacia arriba y afuera
        en = (t > -0.03) & (t < 0.16) & (r < 0.13) & (W[:, [g.idx[f"{l}UpperArm"], g.idx[f"{l}Shoulder"]]].sum(1) > 0.15); nt, na = 19, 28; it, ia = np.clip(((t + 0.03) / 0.01).astype(int), 0, nt - 1), ((th + np.pi) / (2 * np.pi) * na).astype(int) % na
        R, C_ = np.zeros((nt, na)), np.zeros((nt, na))
        for i, j in {*zip(it[en], ia[en])}: R[i, j] = np.percentile(r[en & (it == i) & (ia == j)], 75); C_[i, j] = 1
        G = lambda x: gaussian_filter(x, (1.6, 1.3), mode=("nearest", "wrap")); R = G(R * C_) / np.maximum(G(C_), 1e-6)
        from scipy.ndimage import map_coordinates
        re = map_coordinates(np.c_[R, R[:, :1]], [np.clip((t + 0.03) / 0.01 - 0.5, 0, nt - 1), ((th + np.pi) / (2 * np.pi) * na - 0.5) % na], order=1, mode="nearest"); w = en * suave((t + 0.01) / 0.03) * suave((0.15 - t) / 0.05) * suave((np.radians(125) - np.abs(th)) / np.radians(35)); k = 1 + w * (re / np.maximum(r, 1e-4) - 1)
        P += (k - 1)[:, None] * (a_[:, None] * e + b_[:, None] * f); radial[l] = (w, unit_(a_[:, None] * e + b_[:, None] * f))
    # alisado sin encoger (Taubin)
    for _ in range(ITER_FORMA if quien == "mujer" else 0):
        for k in (0.5, -0.52): P += k * zp[:, None] * (A @ P - P)
    zp = np.maximum(zp, np.linalg.norm(P - P0, axis=1) > 1e-4); m.P = m.P + (P - P0)[s]; w = zona[s] > 0; m.W[w] = W[s][w]; print(f"  hombros: {(zona > 0).sum()} puntos; la malla se mueve hasta {np.linalg.norm(P - P0, axis=1).max()*1000:.0f} mm"); m.normales(np.flatnonzero(zp[s] > 0))
    # lo que estaba plegado queda del revés sobre la misma superficie: se ilumina como lo de al lado. Darle la vuelta abría un hueco en la manga en casi todas las señas (lo vio visibles.ts)
    for w, d in radial.values():
        T = s[m.F]; f = np.cross(m.P[m.F[:, 1]] - m.P[m.F[:, 0]], m.P[m.F[:, 2]] - m.P[m.F[:, 0]]); rev = (w[T].min(1) > 0.4) & ((f * d[T].mean(1)).sum(1) < 0)
        k = (0.8 * suave(w / 0.6))[s][:, None]; m.N = unit_(m.N * (1 - k) + d[s] * k); print(f"  hombros: {rev.sum()} triángulos plegados, iluminados como lo de al lado")


ITER_PESOS, ITER_FORMA = 12, 25


# ------------------------------------------------------------------ codo
CODO = tuple(float(x) for x in os.environ.get("R1_CODO", "0.08,0.11").split(","))   # m a cada lado de la articulación en que dobla la manga: por detrás y por dentro


def codo(g, m):
    """Tres articulaciones de apoyo por brazo (D-I8-75). Los huesos de siempre no cambian, así que la mano queda donde estaba; estas las mueve `bendElbows`, en controller.ts:
    `UpperArmRoll`, el brazo girado hasta que el codo dobla hacia su frente (+Z de la malla); `Elbow`, la mitad del doblez, para que la manga no se aplaste; `LowerArmRoll`, el antebrazo
    doblado sin torcer: la torsión entra poco a poco de ahí a la muñeca, como en un antebrazo de verdad"""
    for l in LADOS:
        S, E, H = (g.cabeza[f"{l}{k}"] for k in ("UpperArm", "LowerArm", "Hand")); d = unit(H - S); a, f = g.idx[f"{l}UpperArm"], g.idx[f"{l}LowerArm"]
        n = [g.hueso_igual(f"{l}{k}", f"{l}{como}", f"{l}UpperArm") for k, como in (("UpperArmRoll", "UpperArm"), ("Elbow", "LowerArm"), ("LowerArmRoll", "LowerArm"))]
        m.W = np.c_[m.W, np.zeros((len(m.W), len(g.huesos) - m.W.shape[1]))]
        q = m.P - E; t = q @ d; eje = q - t[:, None] * d; r = np.linalg.norm(eje, axis=1); suma = m.W[:, a] + m.W[:, f]; La, Lf = np.linalg.norm(E - S), np.linalg.norm(H - E)
        k = suave((0.16 - r) / 0.02) * (suma > 0.3); dentro = suave((eje[:, 2] / np.maximum(r, 1e-6) + 1) / 2); b = CODO[0] + (CODO[1] - CODO[0]) * dentro
        antes, ahora = suave((t + b) / b), suave(t / b); gira = np.clip((t + 0.85 * La) / (0.7 * La), 0, 1); tuerce = np.clip((t - 0.02) / (0.8 * Lf - 0.02), 0, 1)
        for h, w in ((a, (1 - antes) * (1 - gira)), (n[0], (1 - antes) * gira), (n[1], antes - ahora), (n[2], ahora * (1 - tuerce)), (f, ahora * tuerce)):
            m.W[:, h] = m.W[:, h] * (1 - k) + k * suma * w
        print(f"  codo {l}: {(k > 0).sum()} puntos")


# ------------------------------------------------------------------ gafas y cejas pintadas en la piel
def cara(g, quien):
    if quien == "mujer": return
    from scipy import ndimage
    p = next(m for m in g.j["meshes"] if m["primitives"][0].get("targets"))["primitives"][0]; a = p["attributes"]; P, U, F = g.leer(a["POSITION"]).astype(float), g.leer(a["TEXCOORD_0"]).astype(float), g.leer(p["indices"]).reshape(-1, 3).astype(int)
    k = g.j["materials"][p["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]; img = g.imagen(k); alto, ancho = img.shape[:2]; c = P[F].mean(1); x, y, z = np.abs(c[:, 0]), c[:, 1], c[:, 2]
    # medido sobre la malla: la montura va de z = 0,139 a 0,155 y la piel de detrás no pasa de 0,135, salvo la nariz (|x| < 3 cm), que ya estaba bien pintada
    montura = (z > 0.137) & (x > 0.03) & (y > 1.455) & (y < 1.5535) | (x > 0.1) & (z > 0.10) & (y > 1.52) & (y < 1.5535)
    # un lado de la montura usaba el mismo trozo de textura que la piel de detrás, y traía manchas: toda pasa a tomar su color de un solo punto negro, el del puente
    M = np.flatnonzero((np.abs(P[:, 0]) < 0.018) & (np.abs(P[:, 1] - 1.537) < 0.006) & (P[:, 2] > 0.146)); px = np.clip((U[M] * [ancho, alto]).astype(int), 4, ancho - 5); lum = np.array([img[j - 2:j + 3, i - 2:i + 3].max() for i, j in px]); punto = (px[lum.argmin()] + 0.5) / [ancho, alto]
    ajena = np.zeros(len(P), bool); ajena[F[~montura]] = True; de = np.unique(F[montura]); de = de[ajena[de]]; nuevo = np.arange(len(P)); nuevo[de] = len(P) + np.arange(len(de)); Fm = nuevo[F[montura]]
    for t in p["targets"]:
        for i in t.values(): d = g.leer(i); g.poner_disperso(i, np.r_[d, d[de]])
    for i in a.values():
        if i != a["TEXCOORD_0"]: d = g.leer(i); g.poner(i, np.r_[d, d[de]])
    U2 = np.r_[U, U[de]]; U2[np.unique(Fm)] = punto; g.poner(a["TEXCOORD_0"], U2); F2 = F.copy(); F2[montura] = Fm; g.poner(p["indices"], F2.reshape(-1, 1))
    # la piel detrás de los lentes y bajo las cejas: un color suave, ajustado sin contar lo que se aparta de él (gafas, cejas y brillos pintados)
    todo = raster(U * [ancho, alto], F, ancho, alto)[0] >= 0; hechos = 0; base = ~montura & (x < 0.112) & (z > 0.04)
    # primero lo de detrás de los lentes y luego la frente: comparten trozos de textura con el borde del ojo
    for zona in (base & (y > 1.468) & (y < 1.556) & (z < 0.137) & (x > 0.026), base & (y > 1.548) & (y < 1.632) & (z < 0.15)):
        Fz = F[zona]; cual, bar = raster(U * [ancho, alto], Fz, ancho, alto); lleno = cual >= 0; yy, xx = np.nonzero(lleno); q = (P[Fz[cual[lleno]]] * bar[lleno][:, :, None]).sum(1); C = img[yy, xx]; qx, qy = np.abs(q[:, 0]), q[:, 1]
        r = np.min([np.linalg.norm(q - o, axis=1) for o in OJOS], 0) - np.where(qx > 0.079, 0.031, np.where(qy < 1.51, 0.0355, 0.0385)); piel = r > 0
        X = np.c_[np.ones(len(q)), q[:, 0] * 10, qx * 10, qy * 10 - 15.5, (qx * 10) ** 2, (qy * 10 - 15.5) ** 2, qx * 10 * (qy * 10 - 15.5)]; ref = np.array([226, 172, 140.0]); bien = piel & (np.abs(C - ref).max(1) < 45)
        for _ in range(8): K = np.linalg.lstsq(X[bien], C[bien], rcond=None)[0]; dif = np.abs(C - X @ K).max(1); bien = piel & (dif < 22)
        M = np.zeros((alto, ancho), bool); M[yy, xx] = piel & (dif > 20); M = ndimage.binary_dilation(M, iterations=6); w = np.where(M, 1.0, 0); w = np.maximum(w, 2 * ndimage.gaussian_filter(w, 5) * ~M)[yy, xx].clip(0, 1) * suave(r / 0.002) * suave((1.63 - qy) / 0.012); img[yy, xx] = C * (1 - w[:, None]) + (X @ K) * w[:, None]; hechos += (w > 0.5).sum()
        # el borde de cada trozo se extiende hacia el fondo: si no, se ven rayas oscuras en las uniones
        pintado = np.zeros((alto, ancho), bool); pintado[yy, xx] = True; d, (iy, ix) = ndimage.distance_transform_edt(~todo, return_indices=True); borde = (d > 0) & (d < 6) & pintado[iy, ix]; img[borde] = img[iy[borde], ix[borde]]
    poner_imagen(g, k, img, 94); print(f"  cara: {hechos} píxeles de gafas y cejas pintadas pasan a piel; {montura.sum()} triángulos de montura, {len(de)} vértices repetidos")


OJOS = np.array([[-0.0545, 1.5225, 0.0735], [0.0575, 1.522, 0.072]])


# ------------------------------------------------------------------ hueco entre el párpado y el globo (defecto 08)
def ojos(g):
    """el borde de la cuenca queda 2 a 10 mm por delante del globo y a 45° se veía el interior de la cabeza: una tira de piel lo une al globo. El borde sigue a las expresiones; la parte del globo, no"""
    m = next(m for m in g.j["meshes"] if m["primitives"][0].get("targets")); p, partes = m["primitives"]; a = p["attributes"]; P, F = g.leer(a["POSITION"]).astype(float), g.leer(p["indices"]).reshape(-1, 3).astype(int); Q = g.leer(partes["attributes"]["POSITION"]).astype(float)
    _, uno, s = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True); s = s.ravel(); rep, T = [], []
    for e in ("leftEye", "rightEye"):
        c0 = g.cabeza[e]; X = Q[np.abs(Q - c0).max(1) < 0.034]; c = (X.min(0) + X.max(0)) / 2; r = np.percentile(np.linalg.norm(X - c, axis=1), 90)
        L = [uno[z] for z in lazos(s[F]) if len(z) > 60 and np.median(np.linalg.norm(P[uno[z]] - c, axis=1)) < 0.06]; z = max(L, key=len); n = len(z); b = len(P) + sum(len(x[0]) for x in rep)
        d = P[z] - c; dentro = c + d / np.linalg.norm(d, axis=1)[:, None] * (r - 0.0008); rep.append((np.r_[z, z], np.r_[P[z], dentro])); i = np.arange(n); j = (i + 1) % n; T += [np.c_[b + i, b + n + i, b + j], np.c_[b + j, b + n + i, b + n + j]]
        print(f"  ojos: {e}, {n} puntos del borde, de {1000 * (np.linalg.norm(d, axis=1).min() - r):.1f} a {1000 * (np.linalg.norm(d, axis=1).max() - r):.1f} mm del globo")
    de, X = np.concatenate([x[0] for x in rep]), np.concatenate([x[1] for x in rep]); borde = np.concatenate([np.r_[np.ones(len(x[0]) // 2), np.zeros(len(x[0]) // 2)] for x in rep])[:, None]
    for t in p["targets"]:
        for i in t.values(): d = g.leer(i); g.poner_disperso(i, np.r_[d, d[de] * borde])
    # un solo tono, el de la piel en sombra: con el color de cada punto del borde (pestañas, brillos) salía a rayas
    from scipy import ndimage
    U = g.leer(a["TEXCOORD_0"]).astype(float); img = g.imagen(g.j["materials"][p["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]); alto, ancho = img.shape[:2]; cerca = np.unique(F[np.min([np.linalg.norm(P[F].mean(1) - g.cabeza[e], axis=1) for e in ("leftEye", "rightEye")], 0) < 0.075]); px = np.clip((U[cerca] * [ancho, alto]).astype(int), 6, [ancho - 7, alto - 7])
    err = [np.abs(img[y - 5:y + 6, x - 5:x + 6].reshape(-1, 3).astype(float) - TONO_OJO).max() for x, y in px]; k = int(np.argmin(err)); punto = (px[k] + 0.5) / [ancho, alto]; print(f"  ojos: tono {img[px[k][1], px[k][0]].tolist()}")
    for i in a.values(): d = g.leer(i); g.poner(i, np.r_[d, X.astype(d.dtype) if i == a["POSITION"] else np.tile(punto, (len(de), 1)).astype(d.dtype) if i == a["TEXCOORD_0"] else d[de]])
    g.poner(p["indices"], np.r_[F, *T].reshape(-1, 1))


TONO_OJO = np.array([150, 100, 78.0])


# ------------------------------------------------------------------ nuca de Man
def nuca(g):
    """una tira del cuello de la camisa vieja flotaba detrás de la nuca, y la piel de ahí era un mosaico marrón: la tira se pega al cuello y todo toma el color de la piel"""
    p = next(m for m in g.j["meshes"] if m["primitives"][0].get("targets"))["primitives"][0]; a = p["attributes"]; P, U, F, N = g.leer(a["POSITION"]).astype(float), g.leer(a["TEXCOORD_0"]).astype(float), g.leer(p["indices"]).reshape(-1, 3).astype(int), g.leer(a["NORMAL"]).astype(float)
    s = np.unique(np.round(P / 1e-5).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); pz = piezas(s[F], s.max() + 1)[s]; nu = next(pz == z for z in np.unique(pz) if 250 < (pz == z).sum() < 500 and P[pz == z, 1].max() < 1.42)
    # radio del cuello por altura y dirección, por detrás
    c0 = np.array([0, -0.03]); an = lambda x: np.arctan2(x[:, 0], -(x[:, 2] - c0[1])); r = lambda x: np.hypot(x[:, 0], x[:, 2] - c0[1]); T = P[F[nu[F[:, 0]]]]; M = np.concatenate([(T * np.array(w)[None, :, None]).sum(1) for w in ((1, 0, 0), (0, 1, 0), (0, 0, 1), (.34, .33, .33), (.5, .5, 0), (0, .5, .5), (.5, 0, .5))]); aM, rM, yM = an(M), r(M), M[:, 1]
    tira = ~nu & (P[:, 1] < 1.408) & (P[:, 2] < -0.045) & (np.abs(P[:, 0]) < 0.13); Q = P.copy()
    for i in np.flatnonzero(tira):
        d = ((aM - an(P[i:i + 1])) * 0.09) ** 2 + (yM - min(P[i, 1], 1.398)) ** 2; k = np.argsort(d)[:4]; m = rM[k].mean() - 0.003; ri = r(P[i:i + 1])[0]
        if ri > m: Q[i, 0] *= m / ri; Q[i, 2] = c0[1] + (P[i, 2] - c0[1]) * m / ri
    g.poner(a["POSITION"], Q); n = np.zeros((s.max() + 1, 3)); nf = np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]])
    for k in range(3): np.add.at(n, s[F[:, k]], nf)
    N[tira] = (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-15))[s][tira]; g.poner(a["NORMAL"], N)
    k = g.j["materials"][p["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]; img = g.imagen(k); alto, ancho = img.shape[:2]; u = U[np.flatnonzero(nu)[0]]; tono = img[int(u[1] * alto), int(u[0] * ancho)].copy(); c = Q[F].mean(1)
    zona = ~nu[F[:, 0]] & (c[:, 1] < 1.452) & (c[:, 2] < 0.012) & (np.abs(c[:, 0]) < 0.115) & (r(c) < 0.112); cual, bar = raster(U * [ancho, alto], F[zona], ancho, alto); m = cual >= 0; y = (Q[F[zona]][cual[m]][:, :, 1] * bar[m]).sum(1)
    w = suave((1.452 - y) / 0.012)[:, None]; img[m] = img[m] * (1 - w) + tono * w; poner_imagen(g, k, img, 94); print(f"  nuca: {tira.sum()} vértices pegados al cuello, {m.sum()} píxeles de piel")


# ------------------------------------------------------------------ la ropa vista de lado
TIRA = 4000   # píxeles: por debajo, un trozo de la manga es una tira de costura
DOBLEZ = np.radians(56)   # hasta este ángulo desde el frente (o la espalda) el tejido se ve bien; desde ahí se repite doblado


def costados(g, cuerpo, quien):
    H = g.cabeza; k_img = g.j["materials"][cuerpo.p["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]; img = g.imagen(k_img); alto, ancho = img.shape[:2]
    F = cuerpo.F; W = cuerpo.W; C = cuerpo.P[F].mean(1); peso = lambda hs: sum(W[:, g.idx[h]] for h in hs if h in g.idx)[F].mean(1)
    zonas = [(f"brazo {l}", [f"{l}UpperArm", f"{l}LowerArm"], [H[f"{l}UpperArm"], H[f"{l}LowerArm"], H[f"{l}Hand"]]) for l in LADOS]
    # los triángulos que cierran la manga por dentro cruzan media textura: ni se pintan ni pintan
    a2 = lambda q: np.abs((q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 1, 1] - q[:, 0, 1]) * (q[:, 2, 0] - q[:, 0, 0])); T3 = cuerpo.P[F]; puno = np.min([np.linalg.norm(C - H[f'{l}Hand'], axis=1) for l in LADOS], 0) < 0.075; liso = np.unique(np.round(cuerpo.U[F[puno & (a2(cuerpo.U[F] * [ancho, alto]) < 1e-3)]].reshape(-1, 2) * [ancho, alto]).astype(int), axis=0); dens = a2(cuerpo.U[F] * [ancho, alto]) / np.maximum(np.linalg.norm(np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]), axis=1), 1e-12); lado = lambda q: np.linalg.norm(q - np.roll(q, 1, 1), axis=2).max(1); largo = lado(cuerpo.U[F] * [ancho, alto]) / np.maximum(lado(T3), 1e-9); F = F[(dens < 12 * np.median(dens)) & (largo < 3 * np.median(largo))]; C = cuerpo.P[F].mean(1)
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
    # Man: lo alto del hombro no lo cubre ni la vista de frente ni la de lado y era una mancha clara, sin cuadros. Los del pecho siguen por encima, doblados en el borde
    if quien == "hombre":
        yh = H["leftUpperArm"][1]; en = lleno & ((np.abs(C[:, 0]) > 0.07) & (np.abs(C[:, 0]) < 0.27) & (C[:, 1] > yh - 0.07))[np.where(lleno, cual, 0)]; T = F[cual[en]]; b = bar[en][:, :, None]; p = (cuerpo.P[T] * b).sum(1); n = unit_((cuerpo.N[T] * b).sum(1)); I, Bv, o = vista(cuerpo, img, F, 1)
        for sg in (1, -1):
            x = p[:, 0] * sg; canto = (n[:, 2] > 0.62) & (n[:, 2] < 0.78) & (n[:, 1] > 0.3) & (x > 0); q = np.polyfit(x[canto], p[canto, 1], 3), np.polyfit(x[canto], p[canto, 2], 3); yb, zb = np.polyval(q[0], x), np.polyval(q[1], x)
            m = (x > 0) * suave((0.7 - n[:, 2]) / 0.12) * suave((n[:, 1] - 0.15) / 0.2) * suave((x - 0.075) / 0.02) * suave((0.265 - x) / 0.03); baja = np.hypot(p[:, 1] - yb, np.minimum(0, p[:, 2] - zb)); X, Y = (p[:, 0] - o[0]) * PPM, (yb - 0.004 - baja - o[1]) * PPM
            i, j = np.clip(X.astype(int), 0, I.shape[1] - 1), np.clip(Y.astype(int), 0, I.shape[0] - 1); m = m * (Bv[j, i] > 0); yy, xx = np.nonzero(en); nuevo[yy, xx] = nuevo[yy, xx] * (1 - m[:, None]) + leer(I, X, Y) * m[:, None]; print(f"  costados, hombro: {(m > 0.5).sum()} píxeles")
    if DEPURAR: Image.fromarray(np.r_[vista(cuerpo, img, F, 1)[0], vista(cuerpo, nuevo, F, 1)[0]].astype(np.uint8)[::-1]).save(f'{DEPURAR}/{quien}_vista.png')
    # las tiras de la costura son trozos muy finos, aparte en la textura: con su propio color se veía una línea clara a lo largo de la manga. Toman el del tejido que tienen al lado
    from scipy.spatial import cKDTree
    isla = piezas(F, len(cuerpo.P))[F[:, 0]]; yy, xx = np.nonzero(lleno); f = cual[lleno]; dentro = brazos[f] > 0.5; yy, xx, f = yy[dentro], xx[dentro], f[dentro]; p = (cuerpo.P[F[f]] * bar[lleno][dentro][:, :, None]).sum(1); ancha = np.bincount(isla[f], minlength=isla.max() + 1)[isla[f]] > TIRA
    d, i = cKDTree(p[ancha]).query(p[~ancha], k=6, workers=-1); cerca = d[:, 0] < 0.02; nuevo[yy[~ancha][cerca], xx[~ancha][cerca]] = np.median(nuevo[yy[ancha], xx[ancha]][i[cerca]], axis=1); print(f"  costados: {cerca.sum()} píxeles de costura")
    # el borde de cada pieza se extiende hacia el fondo, para que la textura reducida no traiga el negro de alrededor
    from scipy import ndimage
    d, (iy, ix) = ndimage.distance_transform_edt(~lleno, return_indices=True); borde = (d > 0) & (d < 12); nuevo[borde] = nuevo[iy[borde], ix[borde]]
    # los puños toman su color de un solo punto de la textura: esos puntos se quedan como estaban
    for x, y in liso: a = slice(max(0, y - 6), y + 7), slice(max(0, x - 6), x + 7); nuevo[a] = img[a]
    poner_imagen(g, k_img, nuevo)


# ------------------------------------------------------------------ barba de Man y cejas de los dos
BARBA = 0.006   # m que se retira por delante. Con 8 mm LIGHT deja de tocar la cara y con 20, diez señas; retirar más los costados que el centro no mejoraba (D-I8-73)


def barba(g):
    p = next(m for m in g.j["meshes"] if m["primitives"][0].get("targets"))["primitives"][0]; a = p["attributes"]; P, F = g.leer(a["POSITION"]).astype(float), g.leer(p["indices"]).reshape(-1, 3).astype(int); s = np.unique(np.round(P / 1e-5).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
    k = suave((1.392 - P[:, 1]) / 0.03) * suave((P[:, 2] - 0.09) / 0.045) * suave((0.112 - np.abs(P[:, 0])) / 0.05); Q = P.copy(); Q[:, 2] -= BARBA * k
    def normales(X):
        n = np.zeros((s.max() + 1, 3)); nf = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]])
        for j in range(3): np.add.at(n, s[F[:, j]], nf)
        return unit_(n)[s]
    m = k > 0; N = g.leer(a["NORMAL"]).astype(float); N[m] = unit_(N[m] + normales(Q)[m] - normales(P)[m]); g.poner(a["POSITION"], Q); g.poner(a["NORMAL"], N); print(f"  barba: {m.sum()} puntos, hasta {1000 * (P - Q)[:, 2].max():.1f} mm hacia atrás")


CEJAS = {"mujer": (1.6, 2.6), "hombre": (2.1, 1.7)}   # cuánto suben y cuánto bajan (D-SEN-03)


def cejas(g, quien):
    """las mismas cuentas que `cejas_piloto.py`. A Man las cejas le bajan solo 1 mm: bajar se arma con el recorrido de subir, al revés"""
    m = next(m for m in g.j["meshes"] if m["primitives"][0].get("targets")); nombres = m["extras"]["targetNames"]; sube, baja = CEJAS[quien]
    for p in m["primitives"]:
        P = g.leer(p["attributes"]["POSITION"]).astype(float); i = {k: p["targets"][nombres.index(k)]["POSITION"] for k in nombres if k.startswith("brow")}; T = {k: g.leer(x).astype(float) for k, x in i.items()}
        for k in ("browInnerUp", "browOuterUpLeft", "browOuterUpRight"): g.poner_disperso(i[k], T[k] * sube)
        for l in ("Left", "Right"):
            d = T[f"browDown{l}"]
            if quien == "hombre":
                sg = np.sign((P[:, 0] * np.linalg.norm(T[f"browOuterUp{l}"], axis=1)).sum()); w = np.clip(0.5 + sg * P[:, 0] / 0.012, 0, 1)[:, None]; dos = T["browInnerUp"] * w + T[f"browOuterUp{l}"]
                d = d - dos * np.minimum(1, 0.0085 / np.maximum(np.linalg.norm(dos, axis=1, keepdims=True), 1e-9)) * baja
            else: d = d * baja
            g.poner_disperso(i[f"browDown{l}"], d)
    print(f"  cejas: suben {sube} y bajan {baja}")


def poner_imagen(g, k, x, calidad=92):
    b = io.BytesIO(); Image.fromarray(np.clip(np.round(x), 0, 255).astype(np.uint8)).save(b, "JPEG", quality=calidad, subsampling=0); i = g.j["images"][g.j["textures"][k]["source"]]; i["mimeType"] = "image/jpeg"; g.trozos[i["bufferView"]] = b.getvalue()


def construir(quien, salida, sin=()):
    g = Glb(MODELOS / f"avatar_asl_{quien}_i8.glb"); hace = lambda p: p not in sin
    print(f"{quien} → {salida}"); cuerpo = Malla(g, "body")
    if hace("huecos") and quien == "mujer": huecos(g, cuerpo)
    if hace("pelo") and quien == "mujer": pelo(g, cuerpo)
    if hace("hombros"): hombros(g, cuerpo, quien)
    if hace("costados"): costados(g, cuerpo, quien)
    if hace("codo"): codo(g, cuerpo)   # después de los costados, que reconocen la manga por los pesos de siempre
    if hace("cara"): cara(g, quien)
    if hace("ojos") and quien == "mujer": ojos(g)
    if hace("nuca") and quien == "hombre": nuca(g)
    if hace("barba") and quien == "hombre": barba(g)
    if hace("cejas"): cejas(g, quien)
    if hace("marca"): g.j["scenes"][g.j.get("scene", 0)].setdefault("extras", {})["signseal_realismo"] = 1
    cuerpo.guardar(); g.guardar(salida); print("  triángulos", sum(g.j["accessors"][p["indices"]]["count"] // 3 for m in g.j["meshes"] for p in m["primitives"]), "·", round(Path(salida).stat().st_size / 1e6, 2), "MB")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("quien", nargs="?", choices=["mujer", "hombre"]); ap.add_argument("--sin", default=""); ap.add_argument("--salida")
    A = ap.parse_args(); sin = [x for x in A.sin.split(",") if x]; assert set(sin) <= set(PASOS), f"pasos: {PASOS}"
    for q in [A.quien] if A.quien else ["mujer", "hombre"]:
        s = Path(A.salida) if A.salida else MODELOS / f"avatar_asl_{q}_r2.glb"; assert s.name.endswith("_r2.glb") or MODELOS not in s.resolve().parents, "en models/ solo se escriben los *_r2.glb"
        construir(q, s, sin)
