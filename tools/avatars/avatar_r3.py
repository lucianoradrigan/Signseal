"""Avatares `_r3` (rutina docs/RUTINA_AVATARES.md): parte de los activos `avatar_asl_{mujer,hombre}_r2.glb` y escribe `avatar_asl_{mujer,hombre}_r3.glb`. No toca ninguno de los anteriores.
La página solo los pide con `?realismo=3`.

  /home/seven/asl/.venv/bin/python tools/avatars/avatar_r3.py [mujer|hombre] [--sin paso,paso] [--salida /ruta/prueba.glb]

Pasos (--sin los apaga):
  mangas    manga nueva, centrada en el hueso. En la de antes el hueso iba de 5 a 8 cm por delante del centro de la tela: al doblar el codo, la manga giraba alrededor de un punto de fuera y hacía
            curva de manguera. Anillos regulares, apretados en el codo, con punta por fuera y pliegue por dentro (forma correctiva `elbowLeft`/`elbowRight`), y textura propia horneada de la de antes
  tejido    la ropa del tronco tenía 0,5 (Woman) y 0,8 (Man) puntos de textura por píxel: se veía borrosa. Lleva el mismo relieve que las mangas, repetido, en un segundo juego de coordenadas
  manos     toda la piel de la mano era un solo color. Color por vértice: palma más clara y rosada que el dorso, pliegues en las articulaciones y sombra suave entre los dedos
  marca     `signseal_brazos`: la app usa con estos GLB el plan de brazos (un codo y un orden por seña)
"""
import argparse
import io
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from glb_edit import Glb, Malla, cerca_en_malla, piezas  # noqa: E402

MODELOS = Path(__file__).resolve().parents[2] / "apps/web/public/models"
PASOS = ["mangas", "tejido", "manos", "marca"]
LADOS = ("left", "right")
unit = lambda v: v / np.linalg.norm(v)


def suave(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


# ------------------------------------------------------------------ mangas
VUELTA, TEX, ALTO = 28, 1024, 1536   # puntos por vuelta; textura: las dos mangas arriba y los dos costados abajo
#            corte: dónde se quita la de antes (m desde el codo); de ahí a `centro` la nueva pasa del hombro de antes al hueso. radio: (m desde el codo, m)
MANGA = {"mujer": dict(corte=-.205, centro=-.13, radio=[(-.30, .060), (-.13, .054), (-.05, .050), (0, .049), (.05, .051), (.10, .049), (.17, .042), (.26, .039)], punto=(.0062, .0052), fuerza=.17),
         "hombre": dict(corte=-.215, centro=-.13, radio=[(-.32, .070), (-.13, .062), (-.05, .056), (0, .054), (.05, .057), (.10, .055), (.17, .047), (.28, .043)], punto=(.0021, .0021), fuerza=.07)}
DOBLA = (.034, .050)   # m a cada lado del codo en que dobla la manga: por fuera y por dentro


class Brazo:
    """ejes de un brazo en reposo: `d` del hombro a la mano, `f` hacia delante (adonde dobla el codo) y `c` a un lado; `t` se mide desde el codo"""
    def __init__(s, g, l):
        s.S, s.E, s.H = (g.cabeza[f"{l}{k}"] for k in ("UpperArm", "LowerArm", "Hand")); s.d = unit(s.H - s.S); s.f = unit(np.array([0, 0, 1.]) - s.d * s.d[2]); s.c = np.cross(s.d, s.f); s.La, s.Lf = np.linalg.norm(s.E - s.S), np.linalg.norm(s.H - s.E)
    def en(s, X): q = X - s.E; return q @ s.d, q @ s.f, q @ s.c
    def punto(s, t, y, z): return s.E + np.multiply.outer(t, s.d) + np.multiply.outer(y, s.f) + np.multiply.outer(z, s.c)


def centros(b, m, arm, T):
    """centro de la manga de antes en cada altura: un círculo ajustado a sus puntos"""
    rng = np.random.default_rng(0); tri = m.P[m.F]; A = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1) / 2; k = np.repeat(np.arange(len(tri)), np.clip((A * 2e6).astype(int), 1, 4000)); w = rng.dirichlet([1, 1, 1], len(k)); X = (tri[k] * w[:, :, None]).sum(1); peso = (arm[m.F[k]] * w).sum(1); t, y, z = b.en(X); out = []
    for a in T:
        u = (abs(t - a) < .010) & (peso > .5) & (np.hypot(y + .03, z) < .14)
        if u.sum() < 40: out.append([np.nan] * 3); continue
        M = np.c_[2 * y[u], 2 * z[u], np.ones(u.sum())]; q = y[u] ** 2 + z[u] ** 2; bien = np.ones(len(q), bool)
        for _ in range(8): p = np.linalg.lstsq(M[bien], q[bien], rcond=None)[0]; R = np.sqrt(max(p[2] + p[0] ** 2 + p[1] ** 2, 1e-9)); e = np.hypot(y[u] - p[0], z[u] - p[1]) - R; bien = abs(e) < max(.006, 1.5 * np.median(abs(e)))
        out.append([p[0], p[1], R])
    out = np.array(out); ok = ~np.isnan(out[:, 0]); return np.stack([np.interp(T, np.array(T)[ok], out[ok, j]) for j in range(3)], 1)


def pliega(a):
    """de qué ángulo de la manga de antes se toma el color: de frente y de espalda el tejido se ve bien; los costados venían estirados y se repiten doblados. Dos tomas y su mezcla"""
    a = np.degrees(np.arctan2(np.sin(a), np.cos(a))); s, x = np.where(a < 0, -1, 1), abs(a); de = np.where(x <= 52, x, 104 - x); tras = np.where(x >= 128, x, 256 - x); return np.radians(s * np.clip(de, 0, 180)), np.radians(s * np.clip(tras, 0, 180)), suave((x - 82) / 16)


def punto_malla(quien, u, v):
    """relieve del tejido, de 0 a 1, en metros a lo ancho (u) y a lo largo (v): punto de media en el cárdigan y sarga en la camisa"""
    a, h = MANGA[quien]["punto"]
    if os.environ.get("R3_TELA"):   # prueba con una tela CC0 (docs/HERRAMIENTAS_AVATARES.md): mapa de alturas y lado de la muestra en metros
        from PIL import Image
        from scipy import ndimage
        f, lado = os.environ["R3_TELA"].split(","); d = np.asarray(Image.open(f).convert("L")).astype(float); d = (d - d.min()) / np.ptp(d); return ndimage.map_coordinates(d, [(v / float(lado) * len(d)) % len(d), (u / float(lado) * len(d)) % len(d)], order=1, mode="grid-wrap")
    if quien == "hombre": return .5 + .5 * np.sin(2 * np.pi * (u / a + v / h)) * np.cos(np.pi * v / h * .5) ** 2
    x = (u / a) % 1; lado = np.abs(x - .5) * 2; y = (v / h + lado * .55) % 1; hebra = np.sin(np.pi * y) ** .8; return hebra * (.35 + .65 * np.sin(np.pi * np.clip(np.where(x < .5, x * 2, (1 - x) * 2), 0, 1)) ** .6)


def mangas(g, quien):
    from PIL import Image
    from scipy import ndimage
    C = MANGA[quien]; m = Malla(g, "body"); img = g.imagen(0); alto, ancho = img.shape[:2]; s = m.soldar(); pz = piezas(s[m.F], s.max() + 1)[s]; grande = np.bincount(pz).argmax(); huesos = ("UpperArm", "LowerArm", "UpperArmRoll", "Elbow", "LowerArmRoll")
    col, rel = np.zeros((ALTO, TEX, 3)), np.full((ALTO, TEX), .5); P_, U_, W_, F_, D_, cortes = [], [], [], [], [], []; mitad = TEX // 2; tronco = [g.idx[h] for h in ("hips", "spine", "chest", "upperChest") if h in g.idx]
    img = hombros(g, m, img, huesos)
    for k, l in enumerate(LADOS):
        b = Brazo(g, l); J = [g.idx[l + h] for h in huesos]; arm = m.W[:, J].sum(1); ta = np.arange(-.27, b.Lf + .001, .01); c0 = centros(b, m, arm, ta); t, y, z = b.en(m.P)
        puno = next(i for i in np.unique(pz) if i != grande and np.median(np.linalg.norm(m.P[pz == i] - b.H, axis=1)) < .09); tp = t[pz == puno]; fin = tp.min() + .35 * np.ptp(tp)
        # color: desde el centro de la manga de antes hacia fuera, el punto de la tela que se ve ahí
        nt, na = TEX // 4, mitad // 4; Tt, Aa = np.meshgrid(np.linspace(-.255, fin, nt), np.linspace(-np.pi, np.pi, na, endpoint=False)); cen = np.stack([np.interp(Tt, ta, c0[:, j]) for j in (0, 1)], -1); tela = np.flatnonzero((arm[m.F].mean(1) > .5) & (pz[m.F[:, 0]] == grande)); tri = m.P[m.F[tela]]
        def toma(an):
            O = b.punto(Tt, cen[..., 0], cen[..., 1]).reshape(-1, 3); D = (np.multiply.outer(np.cos(an), b.f) + np.multiply.outer(np.sin(an), b.c)).reshape(-1, 3); i, w, r = tiro(O, D, tri); uv = (m.U[m.F[tela[i]]] * w[:, :, None]).sum(1); x = np.stack([ndimage.map_coordinates(img[:, :, h], [np.clip(uv[:, 1] * alto - .5, 0, alto - 1), np.clip(uv[:, 0] * ancho - .5, 0, ancho - 1)], order=1) for h in range(3)], -1); return x.reshape(*an.shape, 3), (r < .14).reshape(an.shape)
        a1, a2, q = pliega(Aa); (x1, h1), (x2, h2) = toma(a1), toma(a2); q = np.where(h1 & ~h2, 0, np.where(h2 & ~h1, 1, q)); x = x1 * (1 - q[..., None]) + x2 * q[..., None]; falta = ~(h1 | h2)
        if falta.any(): ii = ndimage.distance_transform_edt(falta, return_distances=False, return_indices=True); x = x[tuple(ii)]
        grandeX = np.stack([ndimage.zoom(np.r_[x[-4:, :, h], x[:, :, h], x[:4, :, h]], 4, order=1)[16:-16] for h in range(3)], -1); R = np.interp(np.linspace(-.255, fin, TEX), *zip(*C["radio"])); uu, vv = np.meshgrid(np.linspace(-.255, fin, TEX), np.arange(mitad) / mitad); n = np.maximum(1, np.round(2 * np.pi * np.median(R) / C["punto"][0])); r = punto_malla(quien, vv * n * C["punto"][0], uu)
        col[k * mitad:(k + 1) * mitad] = grandeX * (1 + C["fuerza"] * (r - r.mean())[..., None] * 1.6); col[k * mitad:(k + 1) * mitad, -12:] = col[k * mitad:(k + 1) * mitad, -60:-20].mean((0, 1)) * .35; rel[k * mitad:(k + 1) * mitad] = r
        # geometría: anillos cada 15 mm, y cada 7 en el codo
        an = np.r_[np.arange(-.245, -.065, .015), np.arange(-.065, .0651, .0072), np.arange(.08, fin - .006, .015), fin]; th = np.linspace(-np.pi, np.pi, VUELTA + 1); Tm, A = np.meshgrid(an, th, indexing="ij"); R0 = np.interp(Tm, *zip(*C["radio"]))
        cy, cz = np.interp(an, ta, c0[:, 0]), np.interp(an, ta, c0[:, 1]); O = b.punto(Tm, np.repeat(cy[:, None], VUELTA + 1, 1), np.repeat(cz[:, None], VUELTA + 1, 1)).reshape(-1, 3); _, _, rr = tiro(O, (np.multiply.outer(np.cos(A), b.f) + np.multiply.outer(np.sin(A), b.c)).reshape(-1, 3), tri); rr = rr.reshape(A.shape); med = np.interp(Tm, ta, c0[:, 2]); rr = np.where(abs(rr / med - 1) < .35, rr, med); rr[:, :-1] = ndimage.gaussian_filter(rr[:, :-1], (1, 1.2), mode=("nearest", "wrap")); rr[:, -1] = rr[:, 0]
        pasa = suave((Tm - C["corte"] + .01) / (C["centro"] - C["corte"])); R1 = rr * (1 - pasa) + R0 * pasa; dentro = np.cos(A) * .5 + .5   # 1 por dentro del codo, 0 por fuera
        R1 *= 1 - .07 * suave((-.222 - Tm) / .02)   # el principio queda dentro del hombro de antes
        Yc, Zc = cy[:, None] * (1 - pasa), cz[:, None] * (1 - pasa); Y, Z = Yc + R1 * np.cos(A), Zc + R1 * np.sin(A) * (1 - .05 * suave((Tm - .02) / .1)); X = b.punto(Tm, Y, Z)
        # forma correctiva con el codo doblado: la punta sale por fuera y la tela se recoge por dentro
        fuera = suave((-np.cos(A) - .35) / .65); punta = .0125 * np.exp(-(Tm / .016) ** 2) - .004 * np.exp(-((abs(Tm) - .05) / .02) ** 2); hoyo = -.014 * np.exp(-(Tm / .020) ** 2) + .0045 * np.exp(-((abs(Tm) - .047) / .014) ** 2); lados = .004 * np.exp(-(Tm / .03) ** 2) * np.sin(A) ** 2
        dr = fuera * punta + suave((np.cos(A) - .1) / .9) * hoyo + lados; D = np.multiply.outer(dr * np.cos(A), b.f) + np.multiply.outer(dr * np.sin(A), b.c)
        # pesos: los de la tela de antes junto al hombro; después, dobla en el codo y se tuerce hacia la muñeca
        bb = DOBLA[0] + (DOBLA[1] - DOBLA[0]) * suave(dentro); antes, ahora = suave((Tm + bb) / bb), suave(Tm / bb); gira = np.clip((Tm + .80 * b.La) / (.62 * b.La), 0, 1); tuerce = np.clip((Tm - .03) / (.8 * b.Lf - .03), 0, 1); W = np.zeros((*Tm.shape, m.W.shape[1]))
        for h, w in (("UpperArm", (1 - antes) * (1 - gira)), ("UpperArmRoll", (1 - antes) * gira), ("Elbow", antes - ahora), ("LowerArmRoll", ahora * (1 - tuerce)), ("LowerArm", ahora * tuerce)): W[..., g.idx[l + h]] = w
        cerca = np.flatnonzero((arm[m.F].mean(1) > .3) & (pz[m.F[:, 0]] == grande)); i, w, _ = cerca_en_malla(X.reshape(-1, 3), m.P, m.F[cerca]); viejo = (m.W[m.F[cerca[i]]] * w[:, :, None]).sum(1).reshape(W.shape); viejo[:, :-1] = ndimage.gaussian_filter(viejo[:, :-1], (1, 1.5, 0), mode=("nearest", "wrap", "nearest")); viejo[:, -1] = viejo[:, 0]; q = suave((Tm - C["corte"]) / .05)[..., None]; W = viejo * (1 - q) + W * q
        nr, nv = Tm.shape; i, j = np.meshgrid(np.arange(nr - 1), np.arange(nv - 1), indexing="ij"); v = (i * nv + j).ravel(); F = np.r_[np.c_[v, v + nv, v + 1], np.c_[v + 1, v + nv, v + nv + 1]]
        nor = np.cross(X[1:, :-1] - X[:-1, :-1], X[:-1, 1:] - X[:-1, :-1]).reshape(-1, 3); rad = (np.multiply.outer(np.cos(A), b.f) + np.multiply.outer(np.sin(A), b.c)); F = F if (nor * rad[:-1, :-1].reshape(-1, 3)).sum() > 0 else F[:, ::-1]
        base = sum(len(p) for p in P_); P_.append(X.reshape(-1, 3)); W_.append(W.reshape(-1, W.shape[-1])); F_.append(F + base); D_.append((k, D.reshape(-1, 3))); U_.append(np.stack([(Tm + .255) / (fin + .255) * (1 - 16 / TEX), (k + (A + np.pi) / (2 * np.pi) * (1 - 2 / mitad) + 1 / mitad) * mitad / ALTO], -1).reshape(-1, 2))
        # fuera la de antes: lo que era de la manga, más abajo del corte. Lo que queda del costado deja de seguir al brazo (eran los jirones de la axila)
        # fondo del puño: cierra la manga detrás de la muñeca, para que por la abertura no se vea el revés
        n0 = len(P_[-1]); borde = X[-1, :-1]; w_ = np.zeros((VUELTA + 1, W.shape[-1])); w_[:, g.idx[f"{l}LowerArm"]] = 1; P_[-1] = np.r_[P_[-1], borde, borde.mean(0, keepdims=True)]; W_[-1] = np.r_[W_[-1], w_]; U_[-1] = np.r_[U_[-1], np.full((VUELTA + 1, 2), [1 - 4 / TEX, (k + .5) * mitad / ALTO])]; D_[-1] = (k, np.r_[D_[-1][1], np.zeros((VUELTA + 1, 3))])
        a_ = np.arange(VUELTA); tapa = np.c_[n0 + a_, n0 + (a_ + 1) % VUELTA, np.full(VUELTA, n0 + VUELTA)]; q_ = P_[-1]; tapa = tapa if (np.cross(q_[tapa[0, 1]] - q_[tapa[0, 0]], q_[tapa[0, 2]] - q_[tapa[0, 0]]) @ b.d) > 0 else tapa[:, ::-1]; F_[-1] = np.r_[F_[-1], tapa + base]
        cortes.append((l, b, J, X[:12].reshape(-1, 3), W[:12].reshape(-1, W.shape[-1])))
        print(f"  manga {l}: {nr} anillos, {len(F)} triángulos; el centro de la de antes estaba en el codo a {1000 * np.hypot(*[np.interp(0, ta, c0[:, j]) for j in (0, 1)]):.0f} mm del hueso")
    hilo(m, quien)
    for l, b, J, Xm, Wm in cortes:
        t = b.en(m.P)[0]; arm = m.W[:, J].sum(1); s = m.soldar(); pz = piezas(s[m.F], s.max() + 1)[s]; es = (arm > .45) & (pz == np.bincount(pz).argmax()); n0 = len(m.F)
        m.cortar(t - C["corte"], es[m.F].any(1)); t = b.en(m.P)[0]; arm = m.W[:, J].sum(1)
        ajusta(m, b, arm, C["corte"], Xm)
        t = b.en(m.P)[0]; une(m, b, t, m.W[:, J].sum(1), C["corte"], Xm, Wm); t = b.en(m.P)[0]; arm = m.W[:, J].sum(1)
        resto = np.unique(m.F); resto = resto[(arm[resto] > .02) & (arm[resto] < .45) & (t[resto] > C["corte"] + .02)]; m.W[np.ix_(resto, J)] = 0; suma = m.W[resto].sum(1); m.W[resto[suma < .05], g.idx["chest"]] = 1; m.W[resto] /= np.maximum(m.W[resto].sum(1, keepdims=True), 1e-9)
        print(f"  corte {l}: {n0 - len(m.F)} triángulos menos; {len(resto)} puntos del costado dejan de seguir al brazo")
    for k, (l, b, J, *_) in enumerate(cortes):
        X, W, F, U, c, n = costado(g, m, l, m.W[:, J].sum(1), img, quien); base = sum(len(p) for p in P_); P_.append(X); W_.append(W); F_.append(F + base); U_.append((U * [TEX // 2 - 2, ALTO - TEX - 2] + [k * TEX // 2 + 1, TEX + 1]) / [TEX, ALTO]); col[TEX:, k * TEX // 2:(k + 1) * TEX // 2] = c
        print(f"  costado {l}: {len(F)} triángulos, {n:.0%} estaba abierto")
    m.compactar(); m.guardar(); aligera(g, m, img)
    P, W, F, U = np.concatenate(P_), np.concatenate(W_), np.concatenate(F_), np.concatenate(U_); agregar_mangas(g, P, W, F, U, D_, col, rel, quien)


COSTADO = {"mujer": (.93, 1.29), "hombre": (.93, 1.235)}   # alturas del panel


def hombros(g, m, img, huesos):
    """el lado y la espalda del hombro traían manchas (pelo de la foto de donde salió la textura): ahí se repite, doblado, el tejido que se ve de frente"""
    from avatar_r1 import raster
    from scipy import ndimage
    alto, ancho = img.shape[:2]; out = img.copy()
    for l in LADOS:
        b = Brazo(g, l); arm = m.W[:, [g.idx[l + h] for h in huesos]].sum(1); ta = np.arange(-.27, -.1, .01); c0 = centros(b, m, arm, ta); t = b.en(m.P)[0]; F = m.F[(arm[m.F].max(1) > .25) & (t[m.F].min(1) > -.36) & (t[m.F].max(1) < -.10)]; cual, w = raster(m.U * [ancho, alto], F, ancho, alto)
        yy, xx = np.nonzero(cual >= 0); f, w = F[cual[yy, xx]], w[yy, xx]; X = (m.P[f] * w[:, :, None]).sum(1); a = (arm[f] * w).sum(1); t, y, z = b.en(X); cy, cz = (np.interp(t, ta, c0[:, j]) for j in (0, 1)); an = np.arctan2(z - cz, y - cy); g_ = np.degrees(abs(an)); q = suave((g_ - 48) / 14) * suave((a - .2) / .2) * suave((t + .345) / .03); k = np.flatnonzero(q > .01)
        d = g_[k] % 104; d = np.radians(np.sign(an[k]) * np.where(d > 52, 104 - d, d)); tri = m.P[F]; O = b.punto(t[k], cy[k], cz[k]); i, v, r = tiro(O, np.multiply.outer(np.cos(d), b.f) + np.multiply.outer(np.sin(d), b.c), tri, .16); uv = (m.U[F[i]] * v[:, :, None]).sum(1); c = np.stack([ndimage.map_coordinates(img[:, :, h], [np.clip(uv[:, 1] * alto - .5, 0, alto - 1), np.clip(uv[:, 0] * ancho - .5, 0, ancho - 1)], order=1) for h in range(3)], -1); hay = np.isfinite(r); k, c = k[hay], c[hay]
        out[yy[k], xx[k]] = img[yy[k], xx[k]] * (1 - q[k, None]) + c * q[k, None]; print(f"  hombro {l}: {len(k)} píxeles")
        todo = cual >= 0; dist, (iy, ix) = ndimage.distance_transform_edt(~todo, return_indices=True); borde = (dist > 0) & (dist < 5); cambiado = np.zeros(todo.shape, bool); cambiado[yy[k], xx[k]] = True; borde &= cambiado[iy, ix]; usado = raster(m.U * [ancho, alto], m.F, ancho, alto)[0] >= 0; borde &= ~usado; out[borde] = out[iy[borde], ix[borde]]
    return out


def costado(g, m, l, arm, img, quien):
    """panel bajo la axila. El brazo iba pegado al costado y, sin la manga de antes, ahí no había tela: se sigue la forma del tronco por delante y por detrás y se cierra entre las dos.
    Donde ya había tela queda 3 mm por debajo"""
    from scipy import ndimage
    sx = 1 if l == "left" else -1; y0, y1 = COSTADO[quien]; alto, ancho = img.shape[:2]; cen = np.array([sx * .045, 0, -.015]); T = np.radians(75); tela = np.flatnonzero((arm[m.F].max(1) < .5) & (m.P[m.F][:, :, 0] * sx > -.01).all(1)); tri = m.P[m.F[tela]]
    def mira(ny, na):
        Y, A = np.meshgrid(np.linspace(y0, y1, ny), np.linspace(-T, T, na), indexing="ij"); D = np.stack([sx * np.cos(A), 0 * A, np.sin(A)], -1); O = np.stack([0 * Y + cen[0], Y, 0 * Y + cen[2]], -1); i, w, r = tiro(O.reshape(-1, 3), D.reshape(-1, 3), tri, .2); return Y, A, O, D, i, w, r.reshape(Y.shape)
    def rellena(r, hay):
        f = r.copy(); f[~hay] = np.median(r[hay])
        for _ in range(1500): q = np.pad(f, 1, mode="edge"); f = np.where(hay, r, (q[1:-1, 2:] * 2 + q[1:-1, :-2] * 2 + q[2:, 1:-1] + q[:-2, 1:-1]) / 6)
        return f
    ny, na = 22, 21; Y, A, O, D, _, _, r = mira(ny, na); hay = np.isfinite(r); med = ndimage.median_filter(np.where(hay, r, .11), 3); hay &= (r > .05) & (abs(r - med) < .03); f = ndimage.gaussian_filter(rellena(np.where(hay, r, 0), hay), .7); hondo = ndimage.gaussian_filter(hay.astype(float), .6); f = np.where(hay, np.minimum(f, r) - .003, f - .003 * hondo); X = O + D * f[..., None]
    # las puntas que deja el corte junto a la abertura vuelven a la forma del costado
    q = m.P - cen; rp, ap = np.hypot(q[:, 0], q[:, 2]), np.arctan2(q[:, 2], q[:, 0] * sx); e = [(m.P[:, 1] - y0) / (y1 - y0) * (ny - 1), (ap + T) / (2 * T) * (na - 1)]; fp, hp = (ndimage.map_coordinates(x, e, order=1, mode="nearest") for x in (f, ndimage.minimum_filter(hay.astype(float), 5))); pico = (arm < .5) & (q[:, 0] * sx > 0) & (abs(ap) < T) & (m.P[:, 1] > y0) & (m.P[:, 1] < y1 - .08) & (rp > fp + .005) & (rp < fp + .09) & (hp < .99)
    m.P[pico, 0] = cen[0] + q[pico, 0] / rp[pico] * fp[pico]; m.P[pico, 2] = cen[2] + q[pico, 2] / rp[pico] * fp[pico]; print(f"  puntas {l}: {pico.sum()}")
    cerca = np.flatnonzero(arm[m.F].max(1) < .2); i, w, _ = cerca_en_malla(X.reshape(-1, 3), m.P, m.F[cerca]); W = (m.W[m.F[cerca[i]]] * w[:, :, None]).sum(1); quita = [h for h, n in enumerate(g.huesos) if "Arm" in n or "Elbow" in n or "Hand" in n]; W[:, quita] = 0; W = ndimage.gaussian_filter(W.reshape(ny, na, -1), (1.5, 1.5, 0), mode="nearest").reshape(len(W), -1); W /= W.sum(1, keepdims=True)
    # color: el de la tela de al lado, doblado hacia dentro desde los dos bordes
    nt, mt = (ALTO - TEX) // 4, TEX // 8; _, _, _, _, i, w, rt = mira(nt, mt); uv = (m.U[m.F[tela[i]]] * w[:, :, None]).sum(1); c = np.stack([ndimage.map_coordinates(img[:, :, h], [np.clip(uv[:, 1] * alto - .5, 0, alto - 1), np.clip(uv[:, 0] * ancho - .5, 0, ancho - 1)], order=1) for h in range(3)], -1).reshape(nt, mt, 3); ok = ndimage.binary_erosion(np.isfinite(rt), iterations=2, border_value=1)
    for fila in range(nt):
        no = np.flatnonzero(~ok[fila])
        if not len(no) or len(no) > mt - 8: continue
        p, q = no[0], no[-1] + 1; i = np.arange(p, q); a, z = p - 1 - (i - p) % max(p, 1), q + (q - 1 - i) % max(mt - q, 1); k = suave((i - p) / max(q - p, 1))[:, None]; iz, de = c[fila, np.clip(a, 0, mt - 1)], c[fila, np.clip(z, 0, mt - 1)]; c[fila, p:q] = de if p < 4 else iz if q > mt - 4 else iz * (1 - k) + de * k
    mal = (~ok).sum(1) > mt - 8
    if mal.any(): cual = ndimage.distance_transform_edt(mal, return_distances=False, return_indices=True)[0]; c = c[cual]
    c = np.stack([ndimage.zoom(c[:, :, h], 4, order=1) for h in range(3)], -1); i, j = np.meshgrid(np.arange(ny - 1), np.arange(na - 1), indexing="ij"); v = (i * na + j).ravel(); F = np.r_[np.c_[v, v + na, v + 1], np.c_[v + 1, v + na, v + na + 1]]
    P = X.reshape(-1, 3); nor = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); F = F if (nor * D.reshape(-1, 3)[F[:, 0]]).sum() > 0 else F[:, ::-1]; U = np.stack([(A + T) / (2 * T), (Y - y0) / (y1 - y0)], -1).reshape(-1, 2)
    return P, W, F, U, c, 1 - hay.mean()


HILO = {"mujer": ((-.30, -.205), (1.27, 1.345), (-.20, -.130))}   # un mechón de tela suelto detrás del hombro derecho de Woman, ya en los avatares de partida


def hilo(m, quien):
    """recoge el mechón sobre la tela de la que sale, sin abrir agujeros"""
    from scipy.spatial import cKDTree
    if quien not in HILO: return
    k = np.all([(m.P[:, i] > a) & (m.P[:, i] < b) for i, (a, b) in enumerate(HILO[quien])], axis=0); i = np.flatnonzero(~k); _, j = cKDTree(m.P[i]).query(m.P[k]); m.P[k] = m.P[i[j]]; m.W[k] = m.W[i[j]]; print(f"  mechón recogido: {k.sum()} puntos")


def ajusta(m, b, arm, corte, Xm):
    """el borde del hombro cortado sobresalía de la manga como un volante, con picos y un hilo suelto: cerca del corte se pega a la manga, y lo que sobresale mucho, en todo el tramo"""
    nr = len(Xm) // (VUELTA + 1); t, y, z = (x.reshape(nr, VUELTA + 1) for x in b.en(Xm)); ta = t[:, 0]; cy, cz = y[:, :-1].mean(1), z[:, :-1].mean(1); an = np.arctan2(z - cz[:, None], y - cy[:, None]); ra = np.hypot(y - cy[:, None], z - cz[:, None]); rejilla = np.linspace(-np.pi, np.pi, 73); G = np.stack([np.interp(rejilla, *(lambda o: (an[i, :-1][o], ra[i, :-1][o]))(np.argsort(an[i, :-1])), period=2 * np.pi) for i in range(nr)])
    pt, py, pz = b.en(m.P); k = np.flatnonzero((arm > .35) & (pt > ta[0]) & (pt < corte + 1e-3)); y0, z0 = np.interp(pt[k], ta, cy), np.interp(pt[k], ta, cz); dy, dz = py[k] - y0, pz[k] - z0; r, a = np.hypot(dy, dz), np.arctan2(dz, dy)
    from scipy import ndimage
    e = [np.interp(pt[k], ta, np.arange(nr)), (a + np.pi) / (2 * np.pi) * 72]; R = ndimage.map_coordinates(G, e, order=1, mode="nearest"); sobra = r - R; q = np.maximum(suave((pt[k] - (corte - .06)) / .05), suave((sobra - .010) / .012)) * suave((arm[k] - .35) / .2) * (sobra > 0); nuevo = r - sobra * q
    f = nuevo / np.maximum(r, 1e-6); m.P[k] = b.punto(pt[k], y0 + dy * f, z0 + dz * f); print(f"  borde del hombro: {(sobra * q > .001).sum()} puntos, hasta {1000 * (sobra * q).max():.0f} mm")


def une(m, b, t, arm, corte, Xm, Wm):
    """del borde del hombro cortado a la manga nueva: sin esta pieza, con el brazo en alto se veía el revés del hombro"""
    from scipy.spatial import cKDTree
    en = abs(t - corte) < 2e-4; F = m.F[(en[m.F].sum(1) == 2) & (arm[m.F].max(1) > .3)]; A = [(x[i], x[(i + 1) % 3]) for x in F for i in range(3) if en[x[i]] and en[x[(i + 1) % 3]]]
    if not A: return
    A = np.array(A); v, i = np.unique(A, return_inverse=True); i = i.reshape(-1, 2); cerca = abs(b.en(Xm)[0] - (corte + .02)) < .012; Q, WQ = Xm[cerca], Wm[cerca]; _, j = cKDTree(Q).query(m.P[v] + b.d * .02); eje = b.E + np.outer(b.en(Q[j])[0], b.d); X = Q[j] + (eje - Q[j]) * .06
    n, h = len(v), 2 * len(i); k = m.agregar(np.r_[m.P[v], X], np.r_[m.U[v], m.U[v]], np.r_[m.W[v], WQ[j]], np.r_[np.c_[i[:, 1], i[:, 0], i[:, 0] + n], np.c_[i[:, 1], i[:, 0] + n, i[:, 1] + n]])
    f = m.F[-h:]; P = m.P[f]; c = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); N = np.zeros((2 * n, 3))
    for e in range(3): np.add.at(N, f[:, e] - k, c)
    m.N[k:] = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); print(f"  unión del hombro: {h} triángulos, mirando a la mano el {((c @ b.d) > 0).mean():.0%}")


def aligera(g, m, img):
    """la parte de la textura del cuerpo que solo usaba la manga de antes queda lisa: pesa menos y lo demás no cambia"""
    from PIL import Image, ImageDraw
    from scipy import ndimage
    alto, ancho = img.shape[:2]; M = Image.new("L", (ancho, alto)); d = ImageDraw.Draw(M)
    for t in m.U[m.F] * [ancho, alto]: d.polygon([tuple(x) for x in t], fill=255, outline=255)
    usa = ndimage.binary_dilation(np.asarray(M) > 0, iterations=10); x = img.copy(); x[~usa] = img[usa].mean(0); o = io.BytesIO(); Image.fromarray(x.astype(np.uint8)).save(o, "JPEG", quality=92, subsampling=0, optimize=True); b = g.j["images"][g.j["textures"][g.j["materials"][m.p["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]]["bufferView"]
    y = np.asarray(Image.open(io.BytesIO(o.getvalue()))).astype(float); print(f"  textura del cuerpo: se usa {usa.mean():.0%}; {len(g.trozos[b]) / 1e6:.2f} → {len(o.getvalue()) / 1e6:.2f} MB, error medio {np.abs(y - img)[usa].mean():.2f} de 255")
    if len(o.getvalue()) < len(g.trozos[b]): g.trozos[b] = o.getvalue()


def tiro(O, D, tri, lejos=.14):
    """desde dentro hacia fuera: el último triángulo que cruza cada rayo a menos de `lejos` (índice, baricéntricas, distancia)"""
    e1, e2 = tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]; I, B, R = np.zeros(len(O), int), np.tile([1., 0, 0], (len(O), 1)), np.full(len(O), np.inf)
    def parte(a):
        o, d = O[a:a + 400, None], D[a:a + 400, None]; p = np.cross(d, e2[None]); det = (p * e1[None]).sum(-1); det = np.where(abs(det) < 1e-12, 1e-12, det); q = o - tri[None, :, 0]; u = (q * p).sum(-1) / det; c = np.cross(q, np.broadcast_to(e1[None], q.shape)); v = (c * d).sum(-1) / det; r = (c * e2[None]).sum(-1) / det; r = np.where((u > -1e-6) & (v > -1e-6) & (u + v < 1 + 1e-6) & (r > .012) & (r < lejos), r, np.inf); i = r.argmin(1); k = np.arange(len(i)); I[a:a + 400] = i; R[a:a + 400] = r[k, i]; B[a:a + 400] = np.where(np.isfinite(r[k, i])[:, None], np.c_[1 - u[k, i] - v[k, i], u[k, i], v[k, i]], B[a:a + 400])
    with ThreadPoolExecutor(5) as h: list(h.map(parte, range(0, len(O), 400)))
    return I, B, R


def agregar_mangas(g, P, W, F, U, D_, col, rel, quien):
    """malla nueva `sleeves`, con la misma piel, dos formas correctivas y su material"""
    from PIL import Image
    j = g.j
    def acc(x, tipo, ct, limites=False, meta=None):
        x = np.ascontiguousarray(x); g.trozos.append(x.tobytes()); j["bufferViews"].append({"buffer": 0, "byteLength": x.nbytes, **({"target": meta} if meta else {})}); a = {"bufferView": len(j["bufferViews"]) - 1, "componentType": ct, "count": len(x), "type": tipo}
        if limites: a["min"], a["max"] = x.min(0).tolist(), x.max(0).tolist()
        j["accessors"].append(a); return len(j["accessors"]) - 1
    def normales(X):
        c = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]); n = np.zeros_like(X); s = np.unique(np.round(P / 1e-6).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); a = np.zeros((s.max() + 1, 3))
        for k in range(3): np.add.at(a, s[F[:, k]], c)
        n = a[s]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    N = normales(P); J = np.argsort(-W, axis=1, kind="stable")[:, :4]; w = np.take_along_axis(W, J, 1); w[w < 1e-3] = 0; J[w == 0] = 0; w = (w / w.sum(1, keepdims=True)).astype(np.float32); w[:, 0] += 1 - w.sum(1); blancos = []; n0 = 0
    for k, D in D_: d = np.zeros_like(P); d[n0:n0 + len(D)] = D; n0 += len(D); blancos.append({"POSITION": acc(d.astype(np.float32), "VEC3", 5126, True, 34962), "NORMAL": acc((normales(P + d) - N).astype(np.float32), "VEC3", 5126, False, 34962)})
    def imagen(x, nombre, calidad):
        o = io.BytesIO(); Image.fromarray(np.clip(x, 0, 255).astype(np.uint8)).save(o, "JPEG", quality=calidad, subsampling=0 if calidad > 90 else 2, optimize=True); g.trozos.append(o.getvalue()); j["bufferViews"].append({"buffer": 0, "byteLength": len(o.getvalue())}); j["images"].append({"bufferView": len(j["bufferViews"]) - 1, "mimeType": "image/jpeg", "name": nombre}); j["textures"].append({"sampler": j["textures"][0].get("sampler", 0), "source": len(j["images"]) - 1}); return len(j["textures"]) - 1
    gy, gx = np.gradient(np.pad(rel, 1, mode="edge")); f = 2.2 if quien == "mujer" else 1.1; n = np.stack([-gx[1:-1, 1:-1] * f, gy[1:-1, 1:-1] * f, np.ones_like(rel)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    mat = {"name": "sleeves", "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": imagen(col, "mangas", 88)}, "metallicFactor": 0, "roughnessFactor": .8}, "normalTexture": {"index": imagen((n + 1) * 127.5, "mangas_relieve", 78), "scale": .8}}; j["materials"].append(mat)
    prim = {"attributes": {"POSITION": acc(P.astype(np.float32), "VEC3", 5126, True, 34962), "NORMAL": acc(N.astype(np.float32), "VEC3", 5126, False, 34962), "TEXCOORD_0": acc(U.astype(np.float32), "VEC2", 5126, False, 34962), "JOINTS_0": acc(J.astype(np.uint8), "VEC4", 5121, False, 34962), "WEIGHTS_0": acc(w, "VEC4", 5126, False, 34962)}, "indices": acc(F.astype(np.uint16).reshape(-1), "SCALAR", 5123, False, 34963), "material": len(j["materials"]) - 1, "targets": blancos}
    j["meshes"].append({"name": "sleeves", "primitives": [prim], "weights": [0, 0], "extras": {"targetNames": ["elbowLeft", "elbowRight"]}}); cuerpo = g.nodo("body"); nodo = {"name": "sleeves", "mesh": len(j["meshes"]) - 1, "skin": cuerpo["skin"]}; j["nodes"].append(nodo); i = len(j["nodes"]) - 1; yo = j["nodes"].index(cuerpo)
    padre = next((n for n in j["nodes"] if yo in n.get("children", [])), None); (padre["children"] if padre else j["scenes"][0]["nodes"]).append(i)


def acceso(g, x, tipo, ct, **mas):
    x = np.ascontiguousarray(x); g.trozos.append(x.tobytes()); g.j["bufferViews"].append({"buffer": 0, "byteLength": x.nbytes, "target": 34962}); g.j["accessors"].append({"bufferView": len(g.j["bufferViews"]) - 1, "componentType": ct, "count": len(x), "type": tipo, **mas}); return len(g.j["accessors"]) - 1


ROPA = {"mujer": .965, "hombre": .765}   # m: del cinturón hacia arriba


def tejido(g, quien):
    """relieve de punto o de sarga en la ropa del tronco. Lo que no es ropa recibe un punto fijo de la textura, que no cambia nada"""
    from PIL import Image
    m = Malla(g, "body"); a = m.p["attributes"]; cu = [g.idx[h] for h in ("neck", "head") if h in g.idx]; piel = m.W[:, cu].sum(1) > .25
    an = np.arctan2(m.P[:, 0], m.P[:, 2]); U = np.stack([an * .16, m.P[:, 1]], -1); tri = m.P[m.F]; si = (tri[:, :, 1].min(1) > ROPA[quien]) & ~piel[m.F].any(1) & (np.ptp(an[m.F], axis=1) < 2)
    # los puntos que comparten ropa y lo demás se repiten, para que el relieve no se estire en el borde
    usa = np.zeros(len(m.P), bool); usa[m.F[si]] = True; otros = np.unique(m.F[~si]); dobles = otros[usa[otros]]; nuevo = np.arange(len(m.P)); nuevo[dobles] = len(m.P) + np.arange(len(dobles)); m.F[~si] = nuevo[m.F[~si]]
    for k in "PNUW": setattr(m, k, np.r_[getattr(m, k), getattr(m, k)[dobles]])
    U = np.r_[U, U[dobles]]; fijo = np.ones(len(m.P), bool); fijo[m.F[si]] = False; h_, v_ = MANGA[quien]["punto"]; lado = (8 * h_, 8 * v_); U = U / lado; U[fijo] = 0; m.guardar(); a["TEXCOORD_1"] = acceso(g, U.astype(np.float32), "VEC2", 5126)
    n = 256; y, x = np.meshgrid((np.arange(n) + .5) / n * lado[1], (np.arange(n) + .5) / n * lado[0], indexing="ij"); d = punto_malla(quien, x, y); dy, dx = (np.roll(d, -1, e) - np.roll(d, 1, e) for e in (0, 1)); f = (2.2 if quien == "mujer" else 1.1) * (.51 / TEX) * n / 2; N = np.stack([-dx * f / lado[0], dy * f / lado[1], np.ones_like(d)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True)
    o = io.BytesIO(); Image.fromarray(np.clip((N + 1) * 127.5, 0, 255).astype(np.uint8)).save(o, "JPEG", quality=85, subsampling=0, optimize=True); g.trozos.append(o.getvalue()); j = g.j; j["bufferViews"].append({"buffer": 0, "byteLength": len(o.getvalue())}); j["images"].append({"bufferView": len(j["bufferViews"]) - 1, "mimeType": "image/jpeg", "name": "tejido"}); j["samplers"] = j.get("samplers", []) + [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]; j["textures"].append({"sampler": len(j["samplers"]) - 1, "source": len(j["images"]) - 1})
    j["materials"][m.p["material"]]["normalTexture"] = {"index": len(j["textures"]) - 1, "texCoord": 1, "scale": .8}; print(f"  tejido: {si.sum()} de {len(si)} triángulos, {len(dobles)} puntos repetidos, {len(o.getvalue()) / 1e3:.0f} KB")


def manos(g):
    """color por vértice. La paleta sube 1,25 veces y el dorso baja lo mismo: queda igual que antes, y la palma puede ser más clara"""
    from PIL import Image
    from scipy.spatial import cKDTree
    SUBE = 1.3; lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055); mat = g.prim("hand_left")["material"]; im = g.j["images"][g.j["textures"][g.j["materials"][mat]["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]]
    x = np.asarray(Image.open(io.BytesIO(bytes(g.trozos[im["bufferView"]]))).convert("RGB")) / 255.; o = io.BytesIO(); Image.fromarray((srgb(np.clip(lin(x) * SUBE, 0, 1)) * 255 + .5).astype(np.uint8)).save(o, "PNG"); g.trozos[im["bufferView"]] = o.getvalue(); im["mimeType"] = "image/png"
    for l in LADOS:
        m = Malla(g, f"hand_{l}"); unas = m.U[:, 0] > .4; C = np.ones((len(m.P), 3)); dedo = np.full(len(m.P), -1); D = ("Thumb", "Index", "Middle", "Ring", "Little"); cu = m.W.argmax(1); nom = np.array(g.huesos)[cu]
        for k, d in enumerate(D): dedo[[d in n for n in nom]] = k
        N = m.N / np.maximum(np.linalg.norm(m.N, axis=1, keepdims=True), 1e-9); dor = [unit(N[unas & (dedo == k)].mean(0)) for k in range(5)]; dorso = unit(sum(dor[1:])); Y = np.tile(dorso, (len(m.P), 1))
        for k in range(5): Y[dedo == k] = dor[k]
        # la palma del pulgar mira a otro lado: entre él y la mano se pasa poco a poco
        arbol = cKDTree(m.P); _, v = arbol.query(m.P, 40); Y = Y[v].mean(1); Y /= np.linalg.norm(Y, axis=1, keepdims=True); palma = suave((-(N * Y).sum(1) + .25) / .75); C *= 1 + palma[:, None] * (np.array([1.24, 1.10, 1.12]) - 1)
        for k, d in enumerate(D):
            for h, ancho, fuerza in ((("Proximal", .0016, .18), ("Distal", .0013, .22)) if d == "Thumb" else (("Proximal", .0018, .16), ("Intermediate", .0014, .24), ("Distal", .0012, .22))):
                Q = g.cabeza[f"{l}{d}{h}"]; sig = {"Proximal": "Distal" if d == "Thumb" else "Intermediate", "Intermediate": "Distal"}.get(h); e = unit(g.cabeza[f"{l}{d}{sig}"] - Q) if sig else unit(Q - g.cabeza[f"{l}{d}{'Proximal' if d == 'Thumb' else 'Intermediate'}"]); q = m.P - Q; t = q @ e; cerca = np.linalg.norm(q - np.outer(t, e), axis=1) < .016; mio = cerca & ((dedo == k) | (h == "Proximal")) & ~unas
                C[mio] *= 1 - (fuerza * palma[mio] * np.exp(-(t[mio] / ancho) ** 2))[:, None] * [.8, 1, 1]
                C[mio] *= 1 - (.13 * (1 - palma[mio]) * np.exp(-(t[mio] / .0045) ** 2))[:, None] * [.5, 1, 1]   # nudillos, algo más rojos
        # sombra suave donde un dedo nace junto a otro
        otro = np.full(len(m.P), 1.); s = m.P + N * .005
        for k in range(1, 5): yo = dedo == k; dist, _ = cKDTree(m.P[(dedo > 0) & (dedo != k)]).query(s[yo]); otro[yo] = suave((dist - .001) / .009)
        C *= (1 - .30 * (1 - otro))[:, None]; C[unas] = 1; C = np.clip(C / SUBE, 0, 1); m.p["attributes"]["COLOR_0"] = acceso(g, np.c_[(C * 255 + .5).astype(np.uint8), np.full(len(C), 255, np.uint8)], "VEC4", 5121, normalized=True); print(f"  mano {l}: palma en el {(palma > .5).mean():.0%} de los puntos; color de {C.min():.2f} a {C.max():.2f}")


def heredado(quien):
    """frente del tronco y grosor del antebrazo de los `_r2`, leídos por el mismo código de la app: la mano se aparta de la ropa lo mismo que en ellos (D-I8-79)"""
    import json, shutil, subprocess, tempfile
    raiz = MODELOS.parents[3]; nodo = shutil.which("node") or str(Path.home() / ".local/node/node-v24.21.0-linux-x64/bin/node")
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / "r2.json"; subprocess.run([nodo, "tools/audit/cargador.mjs", "frente_r2.ts", str(f)], cwd=raiz, check=True, stdout=subprocess.DEVNULL); x = json.loads(f.read_text())[quien]
    return {"signseal_frente": x["frente"], "signseal_antebrazo": x["antebrazo"]}


def construir(quien, salida, sin=()):
    g = Glb(MODELOS / f"avatar_asl_{quien}_r2.glb"); hace = lambda p: p not in sin; print(f"{quien} → {salida}")
    if hace("mangas"): mangas(g, quien)
    if hace("tejido"): tejido(g, quien)
    if hace("manos"): manos(g)
    if hace("marca"): g.j["scenes"][g.j.get("scene", 0)].setdefault("extras", {}).update(signseal_brazos=1, **heredado(quien))
    g.guardar(salida); print("  triángulos", sum(g.j["accessors"][p["indices"]]["count"] // 3 for m in g.j["meshes"] for p in m["primitives"]), "·", round(Path(salida).stat().st_size / 1e6, 2), "MB")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("quien", nargs="?", choices=["mujer", "hombre"]); ap.add_argument("--sin", default=""); ap.add_argument("--salida")
    A = ap.parse_args(); sin = [x for x in A.sin.split(",") if x]; assert set(sin) <= set(PASOS), f"pasos: {PASOS}"
    for q in [A.quien] if A.quien else ["mujer", "hombre"]:
        s = Path(A.salida) if A.salida else MODELOS / f"avatar_asl_{q}_r3.glb"; assert s.name.endswith("_r3.glb") or MODELOS not in s.resolve().parents, "en models/ solo se escriben los *_r3.glb"
        construir(q, s, sin)
