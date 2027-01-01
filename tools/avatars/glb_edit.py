"""Leer un GLB, cambiar sus accesores y volver a escribirlo sin tocar lo demás (I8, T16). Lo usa avatar_i8.py.

Cada accesor de los avatares tiene su propio bufferView (así los exporta Blender): cambiar uno es cambiar su trozo del buffer.
Lo que no se toca se copia byte a byte.
"""
import json
import struct

import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


class Glb:
    def __init__(self, ruta):
        b = open(ruta, "rb").read()
        n = struct.unpack("<I", b[12:16])[0]
        self.j = json.loads(b[20:20 + n]); o = 20 + n
        buf = b[o + 8:o + 8 + struct.unpack("<I", b[o:o + 4])[0]]
        self.trozos = []
        for v in self.j["bufferViews"]:
            assert "byteStride" not in v
            k = v.get("byteOffset", 0); self.trozos.append(bytes(buf[k:k + v["byteLength"]]))
        usos = [a["bufferView"] for a in self.j["accessors"] if "bufferView" in a]
        assert len(usos) == len(set(usos)) and not any(a.get("byteOffset") for a in self.j["accessors"]), "se esperaba un bufferView por accesor"
        sk = self.j["skins"][0]
        self.huesos = [self.j["nodes"][k]["name"] for k in sk["joints"]]
        self.idx = {h: i for i, h in enumerate(self.huesos)}
        ib = self.leer(sk["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
        self.cabeza = {h: np.linalg.inv(m)[:3, 3] for h, m in zip(self.huesos, ib)}   # posición de cada articulación en reposo

    def _bv(self, k, tipo):
        return np.frombuffer(self.trozos[k], tipo)

    def leer(self, i):
        a = self.j["accessors"][i]; nc = NC[a["type"]]
        r = self._bv(a["bufferView"], CT[a["componentType"]])[:a["count"] * nc].reshape(-1, nc).copy() if "bufferView" in a else np.zeros((a["count"], nc), CT[a["componentType"]])
        if "sparse" in a:
            s = a["sparse"]; ii = self._bv(s["indices"]["bufferView"], CT[s["indices"]["componentType"]])[:s["count"]]
            r[ii] = self._bv(s["values"]["bufferView"], CT[a["componentType"]])[:s["count"] * nc].reshape(-1, nc)
        return r

    def poner(self, i, datos):
        """cambia un accesor denso; ajusta cuenta y, si los declara, mínimo y máximo"""
        a = self.j["accessors"][i]; assert "sparse" not in a
        if a["type"] == "SCALAR" and int(datos.max()) > np.iinfo(CT[a["componentType"]]).max: a["componentType"] = 5125
        d = np.ascontiguousarray(datos.astype(CT[a["componentType"]])).reshape(-1, NC[a["type"]])
        self.trozos[a["bufferView"]] = d.tobytes(); a["count"] = len(d)
        if "min" in a: a["min"] = d.min(0).tolist(); a["max"] = d.max(0).tolist()

    def poner_disperso(self, i, datos):
        """cambia un accesor disperso (los de las expresiones), con las filas que no son cero"""
        a = self.j["accessors"][i]; s = a["sparse"]; d = datos.astype(np.float32); ii = np.flatnonzero(np.abs(d).max(1) > 1e-7)
        if not len(ii): ii = np.array([0])
        t = 5123 if len(d) <= 65535 else 5125
        s["count"] = len(ii); s["indices"]["componentType"] = t
        self.trozos[s["indices"]["bufferView"]] = ii.astype(CT[t]).tobytes(); self.trozos[s["values"]["bufferView"]] = d[ii].tobytes()
        a["count"] = len(d); a["min"] = d.min(0).tolist(); a["max"] = d.max(0).tolist()

    def nodo(self, nombre):
        return next(n for n in self.j["nodes"] if n.get("name") == nombre)

    def hueso_igual(self, nombre, como, padre):
        """añade un hueso en el mismo lugar y con el mismo reposo que `como`, colgado de `padre` (que es `como` o su padre); devuelve su índice en la piel"""
        N, sk, c, p = self.j["nodes"], self.j["skins"][0], self.nodo(como), self.nodo(padre); assert len(self.j["skins"]) == 1 and nombre not in self.idx
        n = {"name": nombre} if como == padre else {"name": nombre, **{k: c[k] for k in ("translation", "rotation", "scale") if k in c}}
        N.append(n); p.setdefault("children", []).append(len(N) - 1); sk["joints"].append(len(N) - 1)
        ib = self.leer(sk["inverseBindMatrices"]); self.poner(sk["inverseBindMatrices"], np.r_[ib, ib[[self.idx[como]]]])
        self.idx[nombre] = len(self.huesos); self.huesos.append(nombre); self.cabeza[nombre] = self.cabeza[como]
        return self.idx[nombre]

    def prim(self, malla, k=0):
        return self.j["meshes"][self.nodo(malla)["mesh"]]["primitives"][k]

    def imagen(self, k):
        """píxeles de la textura k (alto, ancho, RGB)"""
        import io
        from PIL import Image
        return np.asarray(Image.open(io.BytesIO(self.trozos[self.j["images"][self.j["textures"][k]["source"]]["bufferView"]])).convert("RGB")).astype(float)

    def guardar(self, ruta):
        nb = bytearray()
        for v, t in zip(self.j["bufferViews"], self.trozos):
            while len(nb) % 4: nb += b"\0"
            v["byteOffset"] = len(nb); v["byteLength"] = len(t); nb += t
        while len(nb) % 4: nb += b"\0"
        self.j["buffers"][0]["byteLength"] = len(nb)
        js = json.dumps(self.j, separators=(",", ":"), ensure_ascii=False).encode(); js += b" " * (-len(js) % 4)
        with open(ruta, "wb") as f:
            f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(nb)))
            f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js); f.write(struct.pack("<II", len(nb), 0x004E4942)); f.write(nb)


class Malla:
    """una primitiva en arreglos: P posiciones, N normales, U textura, W pesos densos (vértice × hueso), F triángulos"""

    def __init__(self, g, malla, k=0):
        self.g, self.p = g, g.prim(malla, k); a = self.p["attributes"]
        self.P, self.N, self.U = (g.leer(a[x]).astype(float) for x in ("POSITION", "NORMAL", "TEXCOORD_0"))
        J, w = g.leer(a["JOINTS_0"]).astype(int), g.leer(a["WEIGHTS_0"]).astype(float)
        self.W = np.zeros((len(J), len(g.huesos)))
        for c in range(4): np.add.at(self.W, (np.arange(len(J)), J[:, c]), w[:, c])
        self.F = g.leer(self.p["indices"]).reshape(-1, 3).astype(int)

    def agregar(self, P, U, W, F, N=None):
        """añade vértices y triángulos (F, con índices propios); devuelve el índice del primero"""
        n = len(self.P); P = np.asarray(P, float).reshape(-1, 3)
        self.P = np.r_[self.P, P]; self.N = np.r_[self.N, np.zeros_like(P) if N is None else N]
        self.U = np.r_[self.U, np.broadcast_to(U, (len(P), 2))]; self.W = np.r_[self.W, W]
        self.F = np.r_[self.F, np.asarray(F, int).reshape(-1, 3) + n]
        return n

    def cortar(self, s, cuales):
        """corte recto: de los triángulos `cuales` se quita la parte con s > 0 (un valor por vértice, lineal) y los que cruzan se parten"""
        s = np.where(np.abs(s) < 1e-4, 0, s); fuera = cuales & (s[self.F] >= 0).all(1); parte = cuales & ~fuera & (s[self.F] > 0).any(1); nuevos, cache, D = [], {}, [[], [], [], []]
        def corte(i, j):
            i, j = min(i, j), max(i, j)
            if (i, j) not in cache:
                u = s[i] / (s[i] - s[j]); cache[i, j] = len(self.P) + len(D[0])
                for x, d in zip((self.P, self.N, self.U, self.W), D): d.append(x[i] + (x[j] - x[i]) * u)
            return cache[i, j]
        for tri in self.F[parte]:
            pol = []
            for a, b in zip(tri, np.roll(tri, -1)):
                if s[a] <= 0: pol.append(a)
                if s[a] * s[b] < 0: pol.append(corte(a, b))
            nuevos += [(pol[0], pol[k], pol[k + 1]) for k in range(1, len(pol) - 1)]
        self.F = np.r_[self.F[~(fuera | parte)], np.array(nuevos, int).reshape(-1, 3)]
        if D[0]: self.P, self.N, self.U, self.W = (np.r_[x, np.array(d)] for x, d in zip((self.P, self.N, self.U, self.W), D))

    def soldar(self):
        """índice del punto de cada vértice: los repetidos por las costuras de la textura comparten punto"""
        return np.unique(np.round(self.P / 1e-5).astype(np.int64), axis=0, return_inverse=True)[1].ravel()

    def normales(self, cuales=None):
        """normales suaves por área, soldando costuras; `cuales`: solo esos vértices"""
        s = self.soldar(); a, b, c = (self.P[self.F[:, k]] for k in range(3)); f = np.cross(b - a, c - a); n = np.zeros((s.max() + 1, 3))
        for k in range(3): np.add.at(n, s[self.F[:, k]], f)
        n = (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-15))[s]
        if cuales is None: self.N = n
        else: self.N[cuales] = n[cuales]

    def compactar(self):
        """quita los vértices que ya no usa ningún triángulo; solo en mallas sin expresiones"""
        assert not self.p.get("targets")
        u = np.unique(self.F); a = np.full(len(self.P), -1); a[u] = np.arange(len(u))
        self.P, self.N, self.U, self.W, self.F = self.P[u], self.N[u], self.U[u], self.W[u], a[self.F]

    def guardar(self):
        g, a = self.g, self.p["attributes"]
        J = np.argsort(-self.W, axis=1, kind="stable")[:, :4]; w = np.take_along_axis(self.W, J, 1); w[w < 1e-3] = 0; J[w == 0] = 0
        w /= w.sum(1, keepdims=True); w = w.astype(np.float32); w[:, 0] += 1 - w.sum(1)
        N = self.N / np.maximum(np.linalg.norm(self.N, axis=1, keepdims=True), 1e-12); N[np.abs(N).max(1) < 0.1] = (0, 1, 0)
        for k, d in (("POSITION", self.P), ("NORMAL", N), ("TEXCOORD_0", self.U), ("JOINTS_0", J), ("WEIGHTS_0", w)): g.poner(a[k], d)
        g.poner(self.p["indices"], self.F.reshape(-1, 1))


def piezas(F, n):
    """número de pieza de cada punto (componentes conexas)"""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.r_[F[:, [0, 1]], F[:, [1, 2]]]
    return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)))[1]


def lazos(F):
    """bordes abiertos como lazos ordenados de índices, en el sentido de sus triángulos"""
    e = np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]; hay = {(a, b) for a, b in e.tolist()}
    sig = {}
    for a, b in e.tolist():
        if (b, a) not in hay: sig.setdefault(a, []).append(b)
    out = []
    while sig:
        i = next(iter(sig)); l = [i]
        while True:
            n = sig[l[-1]].pop()
            if not sig[l[-1]]: del sig[l[-1]]
            if n == i or n not in sig: break
            l.append(n)
        out.append(np.array(l))
    return out


def cerca_en_malla(Q, P, F, k=24, N=None):
    """punto más cercano de la malla a cada Q: (triángulo, pesos baricéntricos, distancia). Con N, solo triángulos que miran hacia el mismo lado"""
    from scipy.spatial import cKDTree
    T = P[F]; cen = T.mean(1); _, C = cKDTree(cen).query(Q, k=min(k, len(F))); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-15)
    mejor = np.full(len(Q), np.inf); tri = np.zeros(len(Q), int); bar = np.zeros((len(Q), 3))
    for c in C.T:
        a, b, d = T[c, 0], T[c, 1], T[c, 2]; w = _baricentricas(Q, a, b, d); x = (w[:, :1] * a + w[:, 1:2] * b + w[:, 2:] * d); r = np.linalg.norm(x - Q, axis=1)
        if N is not None: r = r + 0.02 * np.maximum(0, 0.3 - (n[c] * N).sum(1))
        s = r < mejor; mejor[s], tri[s], bar[s] = r[s], c[s], w[s]
    return tri, bar, mejor


def _baricentricas(p, a, b, c):
    """punto del triángulo más cercano a p, en baricéntricas"""
    ab, ac, ap = b - a, c - a, p - a; d1, d2 = (ab * ap).sum(1), (ac * ap).sum(1); d00, d01, d11 = (ab * ab).sum(1), (ab * ac).sum(1), (ac * ac).sum(1)
    den = np.maximum(d00 * d11 - d01 * d01, 1e-24); v, w = (d11 * d1 - d01 * d2) / den, (d00 * d2 - d01 * d1) / den; r = np.stack([1 - v - w, v, w], 1)
    fuera = r.min(1) < 0
    if fuera.any():
        P3 = [a[fuera], b[fuera], c[fuera]]; q = p[fuera]; best = np.full(len(q), np.inf); out = np.zeros((len(q), 3))
        for i, j in ((0, 1), (1, 2), (2, 0)):
            d = P3[j] - P3[i]; t = np.clip(((q - P3[i]) * d).sum(1) / np.maximum((d * d).sum(1), 1e-24), 0, 1); x = np.linalg.norm(P3[i] + t[:, None] * d - q, axis=1); s = x < best
            o = np.zeros((len(q), 3)); o[np.arange(len(q)), i] = 1 - t; o[np.arange(len(q)), j] = t; best[s] = x[s]; out[s] = o[s]
        r[fuera] = out
    return r


def rayo(o, d, P, F):
    """primer choque de cada rayo (origen, dirección): (triángulo o −1, distancia, baricéntricas)"""
    a, b, c = (P[F[:, k]] for k in range(3)); e1, e2 = b - a, c - a; tri = np.full(len(o), -1); dis = np.full(len(o), np.inf); bar = np.zeros((len(o), 3))
    for i in range(len(o)):
        h = np.cross(d[i], e2); det = (e1 * h).sum(1); ok = np.abs(det) > 1e-14; f = np.where(ok, 1 / np.where(ok, det, 1), 0); s = o[i] - a; u = f * (s * h).sum(1); q = np.cross(s, e1); v = f * (q @ d[i]); t = f * (e2 * q).sum(1)
        k = np.flatnonzero(ok & (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 1e-6))
        if len(k): m = k[t[k].argmin()]; tri[i], dis[i], bar[i] = m, t[m], (1 - u[m] - v[m], u[m], v[m])
    return tri, dis, bar
