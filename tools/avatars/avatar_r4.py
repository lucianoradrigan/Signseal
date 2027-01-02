"""Avatares `_r4` (D-I8-86): parte de los `_r3` y escribe `avatar_asl_{mujer,hombre}_r4.glb`. No toca ninguno de los anteriores. Sin activar: la página solo los pide con `?realismo=4`.

  /home/seven/asl/.venv/bin/python tools/avatars/avatar_r4.py [mujer|hombre] [--b] [--sin paso,paso] [--salida /ruta/prueba.glb]

--b escribe los `_r4b` (D-I8-87): la misma malla con la marca 2; la página solo los pide con `?realismo=4b`.

Pasos (--sin los apaga):
  hombro    solo Woman. El borde cortado del hombro tenía otros pesos que la manga que lleva debajo: al mover el brazo se levantaba con picos. Cerca del corte toma los pesos y el sitio de la manga
  pelo      solo Woman. Las puntas del pelo metidas en la tela del hombro, que asomaban como picos negros
  codo      solo Woman. Más punta por fuera, costados más estrechos y pliegues por dentro; y la franja crema, que hacía de tapa redonda cuando el codo mira a la cámara, se reparte en franjas finas
  marca     `signseal_mangas`: la app aplasta la manga donde choca con el otro brazo (apps/web/src/avatar/squash.ts)
"""
import argparse
import io
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from avatar_r3 import LADOS, MANGA, MODELOS, TEX, VUELTA, Brazo, suave  # noqa: E402
from glb_edit import Glb, Malla, cerca_en_malla  # noqa: E402

PASOS = ["hombro", "pelo", "codo", "marca"]
PIZARRA, CREMA, TEJA, MOSTAZA = (84, 92, 102), (176, 160, 142), (138, 42, 34), (176, 122, 42)   # tonos de las otras franjas
AXILA = .07   # (m bajo el hombro) desde ahí se quitan los triángulos estirados; más arriba dejaban una rendija por la que se veía la manga por dentro
FRANJAS = [(-.2, PIZARRA), (-.046, CREMA), (-.038, PIZARRA), (-.024, TEJA), (-.012, PIZARRA), (.000, CREMA), (.008, PIZARRA), (.020, MOSTAZA), (.030, PIZARRA), (.042, CREMA), (.048, PIZARRA)]   # (m desde el codo en que empieza, color)


def normales(P, F, costura):
    """por área, con los puntos repetidos de la costura soldados"""
    c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); a = np.zeros((costura.max() + 1, 3))
    for k in range(3): np.add.at(a, costura[F[:, k]], c)
    n = a[costura]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def hombro(g, quien):
    m, s = Malla(g, "body"), Malla(g, "sleeves"); corte = MANGA[quien]["corte"]; brazo = [i for i, n in enumerate(g.huesos) if "UpperArm" in n]; tocados = np.zeros(len(m.P), bool)
    for l in LADOS:
        b = Brazo(g, l); t = b.en(m.P)[0]; arm = m.W[:, [i for i in brazo if g.huesos[i].startswith(l)]].sum(1); ts = b.en(s.P)[0]; mia = s.P[:, 0] * b.S[0] > 0; F = s.F[mia[s.F].all(1) & (ts[s.F].max(1) < -.05)]
        k = np.flatnonzero((arm > .12) & (t > corte - .08) & (t < corte + .05) & (m.P[:, 0] * b.S[0] > 0)); i, w, d = cerca_en_malla(m.P[k], s.P, F); k, i, w, d = (x[d < .03] for x in (k, i, w, d))
        f = F[i]; X = (s.P[f] * w[:, :, None]).sum(1); N = (s.N[f] * w[:, :, None]).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True); W = (s.W[f] * w[:, :, None]).sum(1)
        q = (suave((t[k] - corte + .08) / .05) * suave((arm[k] - .12) / .3))[:, None]; m.W[k] = m.W[k] * (1 - q) + W * q; m.W[k] /= m.W[k].sum(1, keepdims=True)
        q = (suave((t[k] - corte + .045) / .03) * (t[k] < corte + 1e-3) * suave((arm[k] - .12) / .3))[:, None]; m.P[k] = m.P[k] * (1 - q) + (X + N * .0012) * q; tocados[k] = True; print(f"  hombro {l}: {len(k)} puntos siguen a la manga, movidos hasta {1000 * (d * q[:, 0]).max():.0f} mm")
    # los triángulos que unían el pecho con la manga por la axila: con el brazo levantado se estiraban y hacían un pico oscuro. Debajo están el costado y la manga
    for l in LADOS:
        b = Brazo(g, l); t = b.en(m.P)[0]; arm = m.W[:, [i for i, n in enumerate(g.huesos) if n.startswith(l) and ("Arm" in n or "Elbow" in n)]].sum(1); X = m.P[m.F]; cae = (np.ptp(arm[m.F], axis=1) > .35) & (X[:, :, 0].min(1) * np.sign(b.S[0]) > .05) & (X[:, :, 1].mean(1) < b.S[1] - AXILA); m.F = m.F[~cae]; print(f"  axila {l}: {cae.sum()} triángulos menos")
    m.normales(tocados); m.guardar()


def pelo(g, quien):
    """las puntas del pelo que estaban dentro de la tela del hombro asomaban como picos negros en cuanto el brazo se movía: fuera. Lo que cae por encima de la ropa queda"""
    from glb_edit import piezas
    nodo = g.nodo; cab = next(x for x in g.j["nodes"] if x.get("name") == "head" and "mesh" in x); g.nodo = lambda k: cab if k == "cabeza" else nodo(k); m = Malla(g, "cabeza"); g.nodo = nodo; X = m.P[m.F]; c = X.mean(1); k = np.flatnonzero((abs(X[:, :, 0]).min(1) > .14) & (X[:, :, 1].max(1) < 1.345))
    a, b = Malla(g, "body"), Malla(g, "sleeves"); P, F = np.r_[a.P, b.P], np.r_[a.F, b.F + len(a.P)]; i, w, _ = cerca_en_malla(c[k], P, F); T = P[F[i]]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; dentro = ((c[k] - (T * w[:, :, None]).sum(1)) * n).sum(1) < .004
    fuera = np.zeros(len(m.F), bool); fuera[k[dentro]] = True; s = m.soldar(); pz = piezas(s[m.F[~fuera]], s.max() + 1)[s]; n = np.bincount(pz[m.F[~fuera][:, 0]], minlength=pz.max() + 1); suelto = ~fuera & (n[pz[m.F[:, 0]]] < 60); print(f"  pelo: {fuera.sum()} triángulos dentro de la ropa y {suelto.sum()} que quedaban sueltos"); g.poner(m.p["indices"], m.F[~(fuera | suelto)].reshape(-1, 1))


def codo(g, quien):
    from PIL import Image
    s = Malla(g, "sleeves"); p = s.p; costura = s.soldar(); N0 = normales(s.P, s.F, costura)
    for k, l in enumerate(LADOS):
        b = Brazo(g, l); t, y, z = b.en(s.P); A = np.arctan2(z, y); mia = (s.P[:, 0] * b.S[0] > 0) & (abs(t) < .11); fuera = suave((-np.cos(A) - .30) / .70); dentro = suave((np.cos(A) - .1) / .9)
        punta = .0185 * np.exp(-(t / .0145) ** 2) - .005 * np.exp(-((abs(t) - .045) / .02) ** 2); hoyo = -.016 * np.exp(-(t / .019) ** 2) + .005 * np.exp(-((abs(t) - .045) / .013) ** 2) - .0025 * np.exp(-((abs(t) - .068) / .008) ** 2); lados = -.0045 * np.exp(-(t / .022) ** 2) * np.sin(A) ** 2
        dr = np.where(mia, fuera * punta + dentro * hoyo + lados, 0); D = np.multiply.outer(dr * np.cos(A), b.f) + np.multiply.outer(dr * np.sin(A), b.c); tg = p["targets"][k]
        g.poner(tg["POSITION"], D); g.poner(tg["NORMAL"], normales(s.P + D, s.F, costura) - N0)
    # color: en lugar de una franja clara y ancha, varias finas en los tonos del cárdigan, con el borde en zigzag del tejido. Se abren por fuera y se juntan en el pliegue: así se lee hacia dónde dobla
    from scipy import ndimage
    i = g.j["materials"][p["material"]]["pbrMetallicRoughness"]["baseColorTexture"]["index"]; x = g.imagen(i); alto, ancho = x.shape[:2]; mitad = TEX // 2
    for k, l in enumerate(LADOS):
        b = Brazo(g, l); t = b.en(s.P)[0]; mia = (s.U[:, 1] * alto >= k * mitad) & (s.U[:, 1] * alto < (k + 1) * mitad); T = np.polyval(np.polyfit(s.U[mia, 0] * ancho, t[mia], 1), np.arange(ancho) + .5); z = x[k * mitad:(k + 1) * mitad]; lum = z.mean(2); T, V = np.meshgrid(T, np.arange(mitad) / mitad)
        zig = T + .0014 * (abs((V * 34) % 1 * 2 - 1) - .5) * 2; nuevo = np.zeros_like(z); nuevo[:] = FRANJAS[0][1]; peso = np.zeros(T.shape)
        for (a, c), (e, _) in zip(FRANJAS, FRANJAS[1:] + [(1, None)]): q = (suave((zig - a) / .0015) * (1 - suave((zig - e) / .0015)))[..., None]; nuevo = nuevo * (1 - q) + np.array(c, float) * q
        punto = lum / np.maximum(ndimage.gaussian_filter(lum, 9), 1); nuevo *= np.clip(punto, .55, 1.5)[..., None]
        claro = suave((lum - 95) / 55) * suave((1.55 - z.max(2) / np.maximum(z.min(2), 1)) / .25) * suave((.085 - abs(T)) / .015); q = np.maximum(suave((.062 - abs(zig)) / .002), claro)[..., None]; x[k * mitad:(k + 1) * mitad] = z * (1 - q) + nuevo * q
    o = io.BytesIO(); Image.fromarray(np.clip(x, 0, 255).astype(np.uint8)).save(o, "JPEG", quality=90, subsampling=2, optimize=True); g.trozos[g.j["images"][g.j["textures"][i]["source"]]["bufferView"]] = o.getvalue()


def construir(quien, salida, sin=(), marca=1):
    g = Glb(MODELOS / f"avatar_asl_{quien}_r3.glb"); print(f"{quien} → {salida}")
    for p, f in (("hombro", hombro), ("pelo", pelo), ("codo", codo)):
        if quien == "mujer" and p not in sin: f(g, quien)
    if "marca" not in sin: g.j["scenes"][g.j.get("scene", 0)].setdefault("extras", {}).update({"signseal_mangas": marca, **({"signseal_quien": {"mujer": "woman", "hombre": "man"}[quien]} if marca == 2 else {})})
    salida = Path(salida); salida.unlink(missing_ok=True); g.guardar(salida); print("  ", round(salida.stat().st_size / 1e6, 2), "MB")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("quien", nargs="?", choices=["mujer", "hombre"]); ap.add_argument("--b", action="store_true"); ap.add_argument("--sin", default=""); ap.add_argument("--salida")
    A = ap.parse_args(); sin = [x for x in A.sin.split(",") if x]; assert set(sin) <= set(PASOS), f"pasos: {PASOS}"
    for q in [A.quien] if A.quien else ["mujer", "hombre"]:
        s = Path(A.salida) if A.salida else MODELOS / f"avatar_asl_{q}_r4{'b' if A.b else ''}.glb"; assert s.name.endswith("_r4b.glb" if A.b else "_r4.glb") or MODELOS not in s.resolve().parents, "en models/ solo se escriben los *_r4.glb"
        construir(q, s, sin, 2 if A.b else 1)
