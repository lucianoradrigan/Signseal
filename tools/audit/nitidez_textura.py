"""Nitidez (rutina R3, fase 6): puntos de textura por milímetro de piel o de tela en cada zona, y cuántos tocan a cada píxel de pantalla. Por debajo de 1 se ve borroso.
Pantalla: a tamaño normal el visor enseña unos 1,05 m de alto en 560 px; el recuadro de manos, unos 0,28 m en 240 px. Con densidad 2, el doble de píxeles.
Uso: python tools/audit/nitidez_textura.py [_r2 _r3]"""
import io, sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parents[1] / "avatars")); from glb_edit import Glb  # noqa: E402
Z = {"cara": lambda n: n in ("head", "neck"), "mano": lambda n: any(k in n for k in ("Hand", "Thumb", "Index", "Middle", "Ring", "Little")), "antebrazo": lambda n: "LowerArm" in n or "Elbow" in n, "brazo y hombro": lambda n: "UpperArm" in n or "Shoulder" in n, "tronco": lambda n: n in ("spine", "chest", "upperChest", "hips")}
NORMAL, ZOOM = 2 * 560 / 1050, 2 * 240 / 280   # píxeles por mm con densidad 2
for v in sys.argv[1:] or ["_r2", "_r3"]:
    for q in ("mujer", "hombre"):
        g = Glb(Path(__file__).parents[2] / f"apps/web/public/models/avatar_asl_{q}{v}.glb"); D = {z: [] for z in Z}; A = {z: [] for z in Z}; h = g.huesos
        for m in g.j["meshes"]:
            for p in m["primitives"]:
                a = p["attributes"]; mat = g.j["materials"][p["material"]].get("pbrMetallicRoughness", {}).get("baseColorTexture")
                if mat is None or "JOINTS_0" not in a: continue
                im = g.j["images"][g.j["textures"][mat["index"]]["source"]]; w, al = Image.open(io.BytesIO(bytes(g.trozos[im["bufferView"]]))).size
                P, U, J, W, F = (np.asarray(g.leer(i)) for i in (a["POSITION"], a[f"TEXCOORD_{mat.get('texCoord', 0)}"], a["JOINTS_0"], a["WEIGHTS_0"], p["indices"])); F = F.reshape(-1, 3).astype(int); cu = np.take_along_axis(J, W.argmax(1)[:, None], 1)[:, 0]
                t, u = P[F], U[F] * [w, al]; s3 = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) * 5e5; e1, e2 = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; s2 = abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / 2; ok = s3 > 1e-3
                for z, f in Z.items(): k = ok & np.array([f(h[i]) for i in cu[F[:, 0]]]); D[z] += list(np.sqrt(s2[k] / s3[k])); A[z] += list(s3[k])
        print(f"{q}{v}")
        for z in Z:
            d, a = np.array(D[z]), np.array(A[z])
            if not len(d): continue
            o = d.argsort(); c = np.cumsum(a[o]) / a.sum(); p10, p50 = d[o][np.searchsorted(c, .1)], d[o][np.searchsorted(c, .5)]; print(f"  {z:15} {p50:5.2f} puntos/mm (el 10 % peor, {p10:4.2f}) · por píxel: normal {p50 / NORMAL:4.1f}, de cerca {p50 / ZOOM:4.1f}")
