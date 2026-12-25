"""Avatares candidatos (I8, T16): corrige la malla de los GLB activos y escribe avatar_asl_{mujer,hombre}_i8.glb. No toca los activos.

  /home/seven/asl/.venv/bin/python tools/avatars/avatar_i8.py                  los dos, con todos los pasos
  … avatar_i8.py mujer --sin cuello,luces --salida /ruta/prueba.glb             uno, sin algunos pasos

Es el último paso de la construcción, después de e10_mano.py (assets_src/avatar_asl/scripts, fuera de git). Defectos y números: docs/audit/05_AVATARES.md;
qué se acepta: D-I8-67. Mismo archivo de entrada, mismo resultado byte a byte.

Pasos, en este orden (--sin los apaga):
  mano     01 y 02  Woman: su mano pasa a ser la de Man a otra escala. Es la misma malla, pero la suya unía dedos distintos con los pesos y con la piel
  puntas   03       los cuatro dedos: se corta la punta plegada hacia dentro y se cierra con una yema redonda; uñas nuevas, pegadas a la piel
  union    05 y 06  la mano entra 4 cm en la manga; el paso de la mano al antebrazo, que es donde la piel se adelgaza al girar, queda dentro del puño
  cuello   07 09 11 Man: fuera la barba vieja que colgaba del cuerpo y cuello de piel hasta el escote; Woman: parches de piel y pelo suelto. El mentón sigue a la cabeza
  manga    04 y 06  la manga se centra en el hueso y termina en un puño liso, con fondo, en vez de un borde dentado con una tapa que cruzaba la textura
  luces    17       marca el GLB para que la app use las luces suaves (tuneAslLights, apps/web/src/avatar/scene.ts); la malla no cambia
"""
import argparse
import copy
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from glb_edit import Glb, Malla, cerca_en_malla, lazos, piezas, rayo  # noqa: E402

RAIZ = Path(__file__).resolve().parents[2]
MODELOS = RAIZ / "apps/web/public/models"
PASOS = ["mano", "puntas", "union", "cuello", "manga", "luces"]
LADOS = ("left", "right")
unit = lambda v: v / np.linalg.norm(v)
suave = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))


def tono(img, rgb, bloque=8):
    """coordenada de textura de una zona lisa cuyo color se parece a `rgb` (0–255)"""
    H, W = img.shape[:2]; b = img[:H // bloque * bloque, :W // bloque * bloque].reshape(H // bloque, bloque, W // bloque, bloque, 3)
    c = np.linalg.norm(b.mean((1, 3)) - rgb, axis=2) + 2 * b.std((1, 3)).mean(2); y, x = np.unravel_index(c.argmin(), c.shape)
    return np.array([(x + 0.5) * bloque / W, (y + 0.5) * bloque / H])


# ------------------------------------------------------------------ 01 y 02: mano de Woman
NITIDO = 1.4   # 1: los pesos de Man tal cual


def mano(g, manos, otro):
    """la de Man a la escala de Woman, encajada por sus articulaciones: es la misma malla, con los pesos y los huecos entre dedos bien hechos"""
    for l in LADOS:
        a, b = Malla(otro, f"hand_{l}"), manos[l]
        n = [h for h in g.huesos if h.startswith(l) and any(x in h for x in ("Hand", "Thumb", "Index", "Middle", "Ring", "Little"))]
        A, B = np.array([otro.cabeza[h] for h in n]), np.array([g.cabeza[h] for h in n]); ca, cb = A.mean(0), B.mean(0)
        U, S, Vt = np.linalg.svd((B - cb).T @ (A - ca)); D = np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))]); R = U @ D @ Vt; e = (S * np.diag(D)).sum() / ((A - ca) ** 2).sum()
        lleva = lambda x: e * (x - ca) @ R.T + cb
        res = np.linalg.norm(lleva(A) - B, axis=1).max(); assert res < 5e-4, f"las dos manos no coinciden: {res}"
        d = cerca_en_malla(b.P, lleva(a.P), a.F)[2]; assert np.median(d) < 2e-4 and set(map(tuple, a.U)) == set(map(tuple, b.U)), "no es la misma malla"
        b.P, b.N, b.U, b.F = lleva(a.P), a.N @ R.T, a.U, a.F; b.W = np.zeros((len(a.P), len(g.huesos)))
        for h, k in otro.idx.items():
            if a.W[:, k].any(): b.W[:, g.idx[h]] = a.W[:, k]
        # el nudillo del meñique de Man se hunde algo más que el que tenía Woman, porque comparte más piel con el anular: el paso de un dedo al otro, más corto
        i, k = g.idx[f"{l}RingProximal"], g.idx[f"{l}LittleProximal"]; t = b.W[:, i] + b.W[:, k]; x = np.divide(b.W[:, k], t, out=np.zeros(len(t)), where=t > 0); x = x ** NITIDO / (x ** NITIDO + (1 - x) ** NITIDO); b.W[:, k], b.W[:, i] = t * x, t * (1 - x)
        print(f"  mano {l}: escala {e:.3f}, articulaciones a {res*1000:.2f} mm; la piel cambia {np.median(d)*1000:.2f} mm (p99 {np.percentile(d, 99)*1000:.1f})")


# ------------------------------------------------------------------ 03: puntas de los dedos y uñas
def coser(L, th, R0, n):
    """une un lazo irregular (índices L, ángulos th crecientes) con un anillo regular de n puntos que empieza en R0"""
    F, m = [], len(L); i = j = 0; tr = np.arange(n) * 2 * np.pi / n; k0 = int(np.argmin(np.abs((tr - th[0] + np.pi) % (2 * np.pi) - np.pi)))
    a = np.r_[th, th[0] + 2 * np.pi]; b0 = th[0] + ((tr[k0] - th[0] + np.pi) % (2 * np.pi) - np.pi); b = b0 + np.arange(n + 1) * 2 * np.pi / n
    while i < m or j < n:
        li, rj = L[i % m], R0 + (k0 + j) % n
        if j == n or (i < m and a[i + 1] - b[j] < b[min(j + 1, n)] - a[i]): F.append((li, L[(i + 1) % m], rj)); i += 1
        else: F.append((li, R0 + (k0 + j + 1) % n, rj)); j += 1
    return F


def largo_dedo(g, m, l, f):
    """dónde acaba la piel del dedo, como lo mide el banco (apps/web/audit/avatar.ts): percentil 98 de los vértices que mueve sobre todo la última falange"""
    H = g.cabeza; D = H[f"{l}{f}Distal"]; x = unit(D - H[f"{l}{f}{'Proximal' if f == 'Thumb' else 'Intermediate'}"]); t = np.sort((m.P[m.W.argmax(1) == g.idx[f"{l}{f}Distal"]] - D) @ x); return t[int(len(t) * 0.98)]


def puntas(g, manos, meta, sobra=None, lados_dedo=16):
    """`meta`: largo de cada dedo en el avatar activo. Con más vértices en la yema, el mismo dedo mide 1 o 2 mm más: se hace dos veces, y la segunda descuenta lo que sobró"""
    if sobra is None:
        prueba = {l: copy.copy(m) for l, m in manos.items()}; puntas(g, prueba, meta, {}); sobra = {(l, f): largo_dedo(g, prueba[l], l, f) - meta[l, f] for l, f in meta}
    H = g.cabeza
    for l, m in manos.items():
        pz = piezas(m.F, len(m.P)); grande = np.bincount(pz).argmax(); viejas = [np.flatnonzero(pz == k) for k in range(pz.max() + 1) if k != grande]
        centros = [m.P[v].mean(0) for v in viejas]; uv_una = m.U[viejas[0][0]]; uv_piel = m.U[np.flatnonzero(pz == grande)[0]]
        m.F = m.F[pz[m.F[:, 0]] == grande]
        for f in ("Index", "Middle", "Ring", "Little"):
            D = H[f"{l}{f}Distal"]; x = unit(D - H[f"{l}{f}Intermediate"]); hd = g.idx[f"{l}{f}Distal"]
            q = m.P - D; t = q @ x; ro = np.linalg.norm(q - np.outer(t, x), axis=1); usados = np.zeros(len(m.P), bool); usados[m.F] = True
            r0 = np.median(ro[usados & (np.abs(t - 0.002) < 0.003) & (ro < 0.012)]); dedo = usados & (ro < 1.3 * r0) & (t > -0.004)
            ta = t[dedo].max() - sobra.get((l, f), 0); dentro = dedo & (ro < 0.86 * r0); tc = t[dentro].min() - 0.0012           # el corte va antes del pliegue
            # corte recto: lo que pasa de tc se quita y los triángulos que cruzan se parten
            m.cortar(t - tc, dedo[m.F].all(1))
            L = [z for z in lazos(m.F) if np.abs((m.P[z] - D) @ x - tc).max() < 3e-4 and np.linalg.norm(m.P[z].mean(0) - D - tc * x) < r0]; assert len(L) == 1, (l, f, len(L)); L = L[0]
            # base de la sección: e1 hacia el dorso; el anillo sigue el contorno real del dedo
            una = min(range(len(centros)), key=lambda k: np.linalg.norm(centros[k] - D - ta * 0.6 * x)); e1 = centros[una] - D; e1 = unit(e1 - (e1 @ x) * x); e2 = np.cross(x, e1)
            c = m.P[L].mean(0); c = c - ((c - D) @ x - tc) * x; v = m.P[L] - c; th = np.unwrap(np.arctan2(v @ e2, v @ e1))
            if th[-1] < th[0]: L, th, v = L[::-1], th[::-1], v[::-1]
            assert (np.diff(th) > 0).all(), (l, f, "contorno que se cruza")
            rl = np.hypot(v @ e1, v @ e2); ang = np.arange(lados_dedo) * 2 * np.pi / lados_dedo; rr = np.interp(ang, np.r_[th, th + 2 * np.pi, th - 2 * np.pi][(o := np.argsort(np.r_[th, th + 2 * np.pi, th - 2 * np.pi]))], np.r_[rl, rl, rl][o])
            Wl = np.array([m.W[L[np.argmin(np.abs((th - z + np.pi) % (2 * np.pi) - np.pi))]] for z in ang]); solo = np.zeros(m.W.shape[1]); solo[hd] = 1
            rm = rr.mean(); largo = min(1.0 * rm, ta - tc - 0.0012); t0 = ta - largo; fi = np.radians([16, 32, 47, 61, 74, 84]); est = [(tc + 0.0012, 1.0)] + ([((tc + t0) / 2 + 0.0006, 1.0)] if t0 - tc > 0.004 else []) + ([(t0, 1.0)] if t0 - tc > 0.0022 else [])
            est += [(t0 + largo * np.sin(z) ** (2 / 3), np.cos(z) ** (2 / 3)) for z in fi]
            P, W, F = [], [], []; base = len(m.P)
            for k, (te, pr) in enumerate(est):
                red = k / (len(est) - 1)                                                     # hacia la punta la sección se hace redonda
                for z, r, w in zip(ang, rr, Wl): P.append(c + (te - tc) * x + pr * (1 + 0.08 * min(1, 3 * red)) * (r + (rm - r) * red) * (np.cos(z) * e1 + np.sin(z) * e2)); W.append(w + (solo - w) * min(1, 2 * red + 0.2))
            P.append(c + (ta - tc) * x); W.append(solo); n = lados_dedo
            for k in range(len(est) - 1):
                for i in range(n): a, b = base + k * n + i, base + k * n + (i + 1) % n; F += [(a, b, b + n), (a, b + n, a + n)]
            F += [(base + (len(est) - 1) * n + i, base + (len(est) - 1) * n + (i + 1) % n, base + len(est) * n) for i in range(n)]
            F += coser(L, th, base, n); F = np.array(F, int)
            m.agregar(np.array(P), uv_piel, np.array(W), F - len(m.P))
        # orientación: cada triángulo nuevo mira hacia fuera del dedo (comparte aristas con la piel: basta con comprobarlo)
        e = np.r_[m.F[:, [0, 1]], m.F[:, [1, 2]], m.F[:, [2, 0]]]; _, cu = np.unique(e, axis=0, return_counts=True); assert cu.max() <= 1 or (cu > 1).sum() < 12, f"{l}: {(cu > 1).sum()} aristas recorridas dos veces en el mismo sentido"
        m.normales(); piel_P, piel_F, piel_N, piel_W = m.P.copy(), m.F.copy(), m.N.copy(), m.W.copy()
        # uñas nuevas: placa de 5 × 5 sobre el dorso, con el borde hundido en la piel
        for f in ("Thumb", "Index", "Middle", "Ring", "Little"):
            D = H[f"{l}{f}Distal"]; prev = H[f"{l}{f}{'Proximal' if f == 'Thumb' else 'Intermediate'}"]; x = unit(D - prev); q = piel_P - D; t = q @ x; ro = np.linalg.norm(q - np.outer(t, x), axis=1)
            r0 = np.median(ro[(np.abs(t - 0.002) < 0.003) & (ro < 0.015)]); zona = (ro < 1.4 * r0) & (t > 0); ta = t[zona].max(); k = min(range(len(centros)), key=lambda k: np.linalg.norm(centros[k] - D - ta * 0.6 * x)); e1 = centros[k] - D; e1 = unit(e1 - (e1 @ x) * x); e2 = np.cross(x, e1)
            FF = piel_F[zona[piel_F].any(1)]; tm, largo = ta - 0.50 * r0 - 0.62 * r0, 1.24 * r0; n = 6; g1 = np.array([-1, -0.88, -0.33, 0.33, 0.88, 1]); u, w = np.meshgrid(g1, g1, indexing="ij"); u, w = u.ravel(), w.ravel()
            # cuadrado de esquinas redondas
            ur, wr = u * np.sqrt(1 - 0.36 * w ** 2), w * np.sqrt(1 - 0.36 * u ** 2); az = wr * np.radians(50); d = np.outer(np.cos(az), e1) + np.outer(np.sin(az), e2); o = D + np.outer(tm + ur * largo / 2, x) + d * 0.03
            tr, _, ba = rayo(o, -d, piel_P, FF); assert (tr >= 0).all(), (l, f, "uña fuera de la piel")
            V = FF[tr]; borde = np.maximum(np.abs(u), np.abs(w)); alto = np.where(borde > 0.99, -0.00025, 0.00035 + 0.0001 * (1 - borde ** 2)); no = (piel_N[V] * ba[:, :, None]).sum(1); no /= np.linalg.norm(no, axis=1, keepdims=True)
            P = (piel_P[V] * ba[:, :, None]).sum(1) + alto[:, None] * no; W = (piel_W[V] * ba[:, :, None]).sum(1); F = np.array([z for i in range(n - 1) for j in range(n - 1) for a in [i * n + j] for z in ((a, a + n, a + n + 1), (a, a + n + 1, a + 1))])
            nn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]).sum(0)
            if nn @ e1 < 0: F = F[:, ::-1]
            # cerrada por debajo, dentro del dedo: así el único borde abierto de la mano es el de la muñeca, que es donde corta el zoom (zoomHand.ts)
            B = lazos(F)[0]; F = np.r_[F, [(B[(i + 1) % len(B)], B[i], len(P)) for i in range(len(B))]]; cen = P.mean(0) - 0.45 * r0 * e1
            m.agregar(np.r_[P, [cen]], uv_una, np.r_[W, W.mean(0, keepdims=True)], F, np.r_[no, [-e1]])
        m.compactar(); m.normales(); assert len(lazos(m.soldar()[m.F])) == 1, "la mano debe tener un solo borde abierto"
        if sobra: print(f"  puntas {l}: {len(m.F)} triángulos; el largo cambia {max(abs(largo_dedo(g, m, l, f) - meta[l, f]) for f in ('Index', 'Middle', 'Ring', 'Little'))*1000:.1f} mm como mucho")


# ------------------------------------------------------------------ 05 y 06: la mano entra en la manga y la muñeca no se adelgaza a la vista
CAMBIO = (0.003, 0.040)   # entre estas distancias a la articulación, hacia el codo, la piel deja de seguir a la mano y sigue al antebrazo
LABIO = 0.010             # boca del puño
FIN = 0.036               # donde acaba la manga, bajo el puño


def union(g, manos):
    """Con pesos lineales la piel se adelgaza donde pasa de un hueso a otro que gira. Ese paso va dentro del puño: lo que se ve sigue entero a la mano"""
    H = g.cabeza
    for l, m in manos.items():
        w0 = H[f"{l}Hand"]; eje = unit(H[f"{l}LowerArm"] - w0); ih, ib = g.idx[f"{l}Hand"], g.idx[f"{l}LowerArm"]
        L = max(lazos(m.F), key=len); s0 = (m.P[L] - w0) @ eje; assert s0.min() > 0.005, "el borde de la muñeca no está donde se esperaba"
        uv = m.U[L[0]]; c = m.P[L].mean(0); p = m.P[L] - c; p = p - np.outer(p @ eje, eje); c = c - ((c - w0) @ eje) * eje; n = len(L); ant = L; W = np.zeros((n, m.W.shape[1])); W[:, ib] = 1
        S = np.linspace(s0.max() + 0.003, 0.043, 3)
        for k, z in enumerate(S):
            P = c + p * (1 - 0.02 * k) + z * eje; base = len(m.P)
            F = np.array([z for i in range(n) for z in ((ant[(i + 1) % n], ant[i], base + i), (ant[(i + 1) % n], base + i, base + (i + 1) % n))]) - base
            m.agregar(P, uv, W, np.zeros((0, 3), int)); m.F = np.r_[m.F, F + base]; ant = np.arange(base, base + n)
        s = (m.P - w0) @ eje; h = m.W[:, ih] + m.W[:, ib]; k = suave((CAMBIO[1] - s) / (CAMBIO[1] - CAMBIO[0])); m.W[:, ih], m.W[:, ib] = h * k, h * (1 - k)
        m.normales(); print(f"  unión {l}: borde a {s0.min()*1000:.0f}–{s0.max()*1000:.0f} mm; entra {s.max()*100:.1f} cm")


# ------------------------------------------------------------------ 04 y 06: puño de la manga
def manga(g, cuerpo, manos, gajos=22):
    """La manga estaba hasta 4 cm descentrada respecto al hueso y acababa en un borde dentado con restos de piel. Se centra, se ajusta y termina en un puño liso"""
    H = g.cabeza; img = g.imagen(0); alto, ancho = img.shape[:2]
    for l in LADOS:
        s = cuerpo.soldar(); w0 = H[f"{l}Hand"]; eje = unit(H[f"{l}LowerArm"] - w0); Fs = s[cuerpo.F]; rep = np.zeros(s.max() + 1, int); rep[s] = np.arange(len(s)); P = cuerpo.P[rep]
        # la tapa vieja, un abanico, se quita: su centro es el punto con más vecinos cerca de la mano. Lo que queda por debajo del puño, con el borde dentado, también
        cerca = np.linalg.norm(P - w0, axis=1) < 0.06; cen = (np.bincount(Fs.ravel(), minlength=len(P)) * cerca).argmax(); tapa = (Fs == cen).any(1); assert 12 < tapa.sum() < 80, tapa.sum(); cuerpo.F = cuerpo.F[~tapa]
        # sección de la muñeca: `y` a lo ancho, `z` a lo grueso; el hueco del puño se mide con ella (elegido con `candidato.ts munecas`: el muñón no asoma)
        q = manos[l].P - w0; k = np.abs(q @ eje) < 0.008; q = q[k] - np.outer(q[k] @ eje, eje); y = np.linalg.eigh(np.cov(q.T))[1][:, 2]; z = np.cross(eje, y); m = np.ptp(q @ y) / 2; a, b = 1.335 * m, 0.79 * m
        q = cuerpo.P - w0; t, Y, Z = q @ eje, q @ y, q @ z; il = g.idx[f"{l}LowerArm"]; brazo = (cuerpo.W[:, il] > 0.3) & (t < 0.2) & (np.hypot(Y, Z) < 0.12); boca = brazo & (t > 0.02) & (t < 0.05); medio = lambda x: (x.max() + x.min()) / 2
        cy, cz = medio(Y[boca]), medio(Z[boca]); print(f"  manga {l}: descentrada {cy*1000:.0f} y {cz*1000:.0f} mm; boca de {np.ptp(Y[boca])*500:.0f} × {np.ptp(Z[boca])*500:.0f} mm de semieje, ahora {a*1000:.0f} × {b*1000:.0f}")
        u = cuerpo.U[boca & (t > 0.03)]; tela = np.median(img[np.clip((u[:, 1] * alto).astype(int), 0, alto - 1), np.clip((u[:, 0] * ancho).astype(int), 0, ancho - 1)], 0)
        cuerpo.cortar(FIN - t, (brazo & (t < 0.12))[cuerpo.F].all(1)); q = cuerpo.P - w0; t, Y, Z = q @ eje, q @ y, q @ z; brazo = (cuerpo.W[:, il] > 0.3) & (t < 0.2) & (np.hypot(Y, Z) < 0.12)
        s = cuerpo.soldar(); rep = np.zeros(s.max() + 1, int); rep[s] = np.arange(len(s)); R = [rep[x] for x in lazos(s[cuerpo.F]) if (np.abs(t[rep[x]] - FIN) < 1e-3).mean() > 0.7]; assert len(R) == 1, len(R); R = R[0]   # puede traer una raja de la manga que llegaba al borde: también se cierra
        # 1) centrar; 2) llevar la sección a la del puño; el borde queda entre las dos paredes del puño
        k = 1 - suave((t - 0.08) / 0.12); Y, Z = Y - k * cy, Z - k * cz; f = np.arctan2(Z / b, Y / a); k = 1 - suave((t - 0.055) / 0.075); bajo = 0.0014
        Y, Z = Y + k * ((a + bajo) * np.cos(f) - Y), Z + k * ((b + bajo) * np.sin(f) - Z)
        cuerpo.P[brazo] = (w0 + np.outer(t, eje) + np.outer(Y, y) + np.outer(Z, z))[brazo]; W = np.zeros((1, cuerpo.W.shape[1])); W[0, il] = 1; uno = lambda n: np.repeat(W, n, 0); nada = np.zeros((0, 3), int)
        anillo = lambda s, d, n=gajos: w0 + s * eje + np.outer((a + d) * np.cos(np.arange(n) * 2 * np.pi / n), y) + np.outer((b + d) * np.sin(np.arange(n) * 2 * np.pi / n), z)
        # la manga se cierra por dentro, detrás del fondo del puño, sin tela a la vista
        n = len(R); fr = np.arctan2((cuerpo.P[R] - w0) @ z / b, (cuerpo.P[R] - w0) @ y / a); lej = w0 + 0.049 * eje; uv = cuerpo.U[R]
        r1 = cuerpo.agregar(lej + np.outer((a + 0.0003) * np.cos(fr), y) + np.outer((b + 0.0003) * np.sin(fr), z), uv, uno(n), nada); r2 = cuerpo.agregar(lej, uv[:1], W, nada); cierre = []
        for i in range(n): j = (i + 1) % n; cierre += [(R[j], R[i], r1 + i), (R[j], r1 + i, r1 + j), (r1 + j, r1 + i, r2)]
        # puño: pared de fuera, labio y pared de dentro a oscuras, con fondo
        fuera, borde, dentro, fondo = (tono(img, tela * x) for x in (1, 0.92, 0.45, 0.3)); v0 = len(cuerpo.P)
        A = [(0.046, 0.0004, fuera), (0.043, 0.0026, fuera), (0.030, 0.0034, fuera), (LABIO + 0.002, 0.0030, fuera), (LABIO, 0.0016, borde), (LABIO + 0.0012, 0.0002, borde), (LABIO + 0.0012, 0.0002, dentro), (0.022, 0, fondo), (0.046, -0.0006, fondo)]
        ini = [cuerpo.agregar(anillo(x, d), c, uno(gajos), nada) for x, d, c in A]; fin, tras = (cuerpo.agregar(w0 + x * eje, c, W, nada) for x, c in ((0.046, fondo), (0.0475, fuera))); F = []
        for x, x2 in [(i, i + 1) for i in range(len(A) - 1) if i != 5]:
            for i in range(gajos): j = (i + 1) % gajos; F += [(ini[x] + i, ini[x] + j, ini[x2] + j), (ini[x] + i, ini[x2] + j, ini[x2] + i)]
        F += [z for i in range(gajos) for z in ((ini[-1] + i, ini[-1] + (i + 1) % gajos, fin), (ini[0] + (i + 1) % gajos, ini[0] + i, tras))]; F = np.array(F)
        # la pared de fuera mira hacia fuera; el resto la sigue, porque comparte aristas
        t0 = F[2 * gajos]; q = cuerpo.P[t0]; no = np.cross(q[1] - q[0], q[2] - q[0]); d = q.mean(0) - w0
        if no @ (d - (d @ eje) * eje) < 0: F = F[:, ::-1]
        cuerpo.F = np.r_[cuerpo.F, np.array(cierre), F]; cuerpo.normales(np.r_[np.flatnonzero(brazo), np.arange(r1, len(cuerpo.P))])
    cuerpo.compactar()


# ------------------------------------------------------------------ 07, 09 y 11: cuello, barba suelta y restos de pelo
def colores(img, U, F):
    """color medio de la textura en cada triángulo"""
    H, W = img.shape[:2]; b = np.array([[1, 1, 1], [2, .5, .5], [.5, 2, .5], [.5, .5, 2]]) / 3; q = np.einsum("kb,tbj->tkj", b, U[F]); return img[np.clip((q[..., 1] * H).astype(int), 0, H - 1), np.clip((q[..., 0] * W).astype(int), 0, W - 1)].mean(1)


def cuello(g, cuerpo, quien):
    cab = next(m for m in g.j["meshes"] if m["primitives"][0].get("targets")); p = cab["primitives"][0]; a = p["attributes"]
    P, U, F = g.leer(a["POSITION"]).astype(float), g.leer(a["TEXCOORD_0"]).astype(float), g.leer(p["indices"]).reshape(-1, 3).astype(int); s = np.unique(np.round(P / 1e-5).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); pz = piezas(s[F], s.max() + 1)[s]
    nucleo = next(z for z in range(pz.max() + 1) if 250 < (k := pz == z).sum() < 500 and P[k, 1].max() < 1.47 and np.ptp(P[k, 1]) > 0.05); nu = pz == nucleo; cen = cuerpo.P[cuerpo.F].mean(1)
    img, img2 = g.imagen(0), g.imagen(g.j["materials"][p["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]); C = colores(img, cuerpo.U, cuerpo.F)
    if quien == "hombre":
        # la barba de la cabeza vieja se quedó en el cuerpo, colgada del hueso de la mandíbula: la cabeza nueva ya trae la suya.
        ij, ic = g.idx["jaw"], g.idx["neck"]; fuera = cuerpo.W[cuerpo.F][:, :, ij].max(1) > 0.2; cuerpo.W[:, ic] += cuerpo.W[:, ij]; cuerpo.W[:, ij] = 0
        # el cuello interior asomaba por el mentón al abrir la boca y era del color de la barba: pasa a ser un cuello de piel que baja hasta el escote y tapa los picos en que acababa la vieja
        y, x, z = P[:, 1], P[:, 0], P[:, 2]; t = (y - 1.317) / 0.086; y2 = 1.255 + t * 0.148; I = np.interp; Q = P.copy(); Q[nu, 1] = y2[nu]; Q[nu, 0] = (x * I(y2, [1.255, 1.317, 1.36, 1.403], [0.066, 0.082, 0.086, 0.098]) / I(y, [1.317, 1.324, 1.348, 1.384, 1.403], [0.09, 0.095, 0.082, 0.1, 0.1]))[nu]
        Q[nu, 2] = np.where(z > 0, z * I(y2, [1.255, 1.27, 1.28, 1.29, 1.30, 1.33, 1.36, 1.403], [0.018, 0.030, 0.042, 0.048, 0.051, 0.057, 0.062, 0.062]) / I(y, [1.317, 1.336, 1.36, 1.384], [0.075, 0.087, 0.112, 0.119]), z * I(y2, [1.255, 1.317, 1.384], [0.075, 0.094, 0.115]) / I(y, [1.324, 1.348, 1.384], [0.096, 0.096, 0.119]))[nu]
        esc = (cen[:, 1] > 1.26) & (cen[:, 1] < 1.30) & (np.abs(cen[:, 0]) < 0.05) & (cen[:, 2] > 0) & (C.mean(1) > 95) & (C[:, 0] > 1.35 * C[:, 2]); U[nu] = tono(img2, np.median(C[esc], 0)); g.poner(a["TEXCOORD_0"], U)
        # la barba vieja sobresalía hasta 18 mm del mentón, y las señas que tocan ahí se ajustaron a ella: la nueva toma ese volumen, ya unida a la cara, y el mismo punto más bajo (el controlador mide la altura de las manos hasta él)
        k = ~nu * suave((1.388 - P[:, 1]) / 0.022) * suave((P[:, 2] - 0.085) / 0.035) * suave((0.108 - np.abs(P[:, 0])) / 0.045); Q[:, 2] += 0.025 * k; barba = k > 0
        k = ~nu * suave((1.385 - P[:, 1]) / 0.03) * suave((np.abs(P[:, 0]) - 0.02) / 0.045) * suave((P[:, 2] - 0.02) / 0.04); Q[:, 0] += 0.010 * np.sign(P[:, 0]) * k; Q[:, 2] += 0.012 * k * (P[:, 2] < 0.1); barba |= k > 0
        # y por delante queda por detrás de la piel de la cabeza, con la boca cerrada o abierta
        k = cab["extras"]["targetNames"].index("jawOpen"); dP = g.leer(p["targets"][k]["POSITION"]); piel = np.r_[P[~nu], (P + dP / 2)[~nu], (P + dP)[~nu]]; piel = piel[(piel[:, 1] < 1.45) & (piel[:, 2] > 0)]; an, ra = np.arctan2(piel[:, 0], piel[:, 2]), np.hypot(piel[:, 0], piel[:, 2])
        for i in np.flatnonzero(nu & (P[:, 2] > 0.01)):
            c = (np.abs(an - np.arctan2(Q[i, 0], Q[i, 2])) < 0.2) & (np.abs(piel[:, 1] - Q[i, 1]) < 0.015) & (ra > 0.05); r = np.hypot(Q[i, 0], Q[i, 2])
            if c.any() and r > (m := max(0.045, ra[c].min() - 0.012)): Q[i, [0, 2]] *= m / r
        g.poner(a["POSITION"], Q); N = g.leer(a["NORMAL"]).astype(float)
        def normales(X):
            n = np.zeros((s.max() + 1, 3)); nf = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]])
            for k in range(3): np.add.at(n, s[F[:, k]], nf)
            return (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-15))[s]
        nq = normales(Q); N[barba] += nq[barba] - normales(P)[barba]; N[barba] /= np.linalg.norm(N[barba], axis=1, keepdims=True); N[nu] = nq[nu]; g.poner(a["NORMAL"], N)
        print(f"  cuello: barba suelta, {fuera.sum()} triángulos")
    else:
        # parches de la piel vieja por encima del cuello nuevo: se quitan donde lo hay justo debajo; los demás toman su color
        f = pz[F[:, 0]] == nucleo; Fn = F[f]; tono_piel = np.median(colores(img2, U, Fn)[P[Fn].mean(1)[:, 2] > 0], 0); zona = (cen[:, 1] > 1.34) & (np.abs(cen[:, 0]) < 0.11) & (cen[:, 2] > -0.05); piel = zona & (C[:, 0] > 150) & (C[:, 2] > 0.5 * C[:, 0]) & (C[:, 0] - C[:, 2] > 25)
        T = cuerpo.P[cuerpo.F[piel]]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True); claro = colores(img2, U, Fn).mean(1) > 110; tapa = np.abs(cen[piel, 0]) < 0.045
        # tapado: desde el centro y desde cerca de cada esquina, hacia dentro, se choca con el cuello nuevo
        for b in ((1, 1, 1), (10, 1, 1), (1, 10, 1), (1, 1, 10)): t, d, _ = rayo(np.einsum("k,tkj->tj", np.array(b) / sum(b), T) + 0.004 * n, -n, P, Fn[claro]); tapa &= (t >= 0) & (d < 0.012)
        fuera = piel.copy(); fuera[piel] = tapa; q = cuerpo.F[piel & ~fuera]; v, k = np.unique(q, return_inverse=True); n = cuerpo.agregar(cuerpo.P[v], tono(img, tono_piel), cuerpo.W[v], np.zeros((0, 3), int), cuerpo.N[v]); cuerpo.F[piel & ~fuera] = n + k.reshape(-1, 3)
        # el borde de abajo del cuello nuevo acababa justo en el escote: baja 2 cm por dentro del jersey
        Q = P.copy(); b = nu & (P[:, 1] < 1.385) & (P[:, 2] > 0); u = suave((1.385 - P[b, 1]) / 0.02); Q[b, 1] -= 0.022 * u; Q[b, 2] -= 0.008 * u; g.poner(a["POSITION"], Q)
        print(f"  cuello: {fuera.sum()} triángulos de piel vieja fuera y {len(q)} con el color nuevo")
    # el mentón seguía al cuello, porque los pesos solo miraban la altura: al girar la cabeza se quedaba atrás. Lo que está por delante del cuello es de la cabeza
    J, W = g.leer(a["JOINTS_0"]).astype(int), g.leer(a["WEIGHTS_0"]).astype(float); D = np.zeros((len(P), len(g.huesos)))
    for k in range(4): np.add.at(D, (np.arange(len(P)), J[:, k]), W[:, k])
    z0, z1 = (0.05, 0.09) if quien == "hombre" else (0.035, 0.07); k = suave((P[:, 2] - z0) / (z1 - z0)) * ~nu * (np.abs(P[:, 0]) < 0.12); m = D[:, g.idx["neck"]] * k; D[:, g.idx["head"]] += m; D[:, g.idx["neck"]] -= m
    J = np.argsort(-D, axis=1, kind="stable")[:, :4]; W = np.take_along_axis(D, J, 1); W[W < 1e-3] = 0; J[W == 0] = 0; W = (W / W.sum(1, keepdims=True)).astype(np.float32); W[:, 0] += 1 - W.sum(1); g.poner(a["JOINTS_0"], J); g.poner(a["WEIGHTS_0"], W); print(f"  mentón: {(m > 0.05).sum()} vértices pasan del cuello a la cabeza")
    cuerpo.F = cuerpo.F[~fuera]; s = cuerpo.soldar(); pz = piezas(s[cuerpo.F], s.max() + 1)[s]; sueltas = pz[cuerpo.F[:, 0]] != np.bincount(pz[cuerpo.F[:, 0]]).argmax(); print(f"  cuello: {sueltas.sum()} triángulos sueltos"); cuerpo.F = cuerpo.F[~sueltas]


def construir(quien, salida, sin=()):
    g = Glb(MODELOS / f"avatar_asl_{quien}.glb"); hace = lambda p: p not in sin
    print(f"{quien} → {salida}")
    manos = {l: Malla(g, f"hand_{l}") for l in LADOS}; cuerpo = Malla(g, "body")
    meta = {(l, f): largo_dedo(g, manos[l], l, f) for l in LADOS for f in ("Index", "Middle", "Ring", "Little")}
    if hace("mano") and quien == "mujer": mano(g, manos, Glb(MODELOS / "avatar_asl_hombre.glb"))
    if hace("puntas"): puntas(g, manos, meta)
    if hace("union"): union(g, manos)
    if hace("cuello"): cuello(g, cuerpo, quien)
    if hace("manga"): manga(g, cuerpo, manos)
    if hace("luces"): g.j["scenes"][g.j.get("scene", 0)].setdefault("extras", {})["signseal_luces"] = 1
    for m in (*manos.values(), cuerpo): m.guardar()
    g.guardar(salida); print("  triángulos", sum(g.j["accessors"][p["indices"]]["count"] // 3 for m in g.j["meshes"] for p in m["primitives"]), "·", round(Path(salida).stat().st_size / 1e6, 2), "MB")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("quien", nargs="?", choices=["mujer", "hombre"]); ap.add_argument("--sin", default=""); ap.add_argument("--salida")
    A = ap.parse_args(); sin = [x for x in A.sin.split(",") if x]; assert set(sin) <= set(PASOS), f"pasos: {PASOS}"
    for q in [A.quien] if A.quien else ["mujer", "hombre"]:
        s = Path(A.salida) if A.salida else MODELOS / f"avatar_asl_{q}_i8.glb"; assert s.name.endswith("_i8.glb") or MODELOS not in s.resolve().parents, "en models/ solo se escriben los *_i8.glb"
        construir(q, s, sin)
