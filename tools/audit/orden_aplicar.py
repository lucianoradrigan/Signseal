"""Del orden leído en el video (orden_video.py) al archivo privado que usa el plan de brazos de los `_r3` (D-I8-78).

  /home/seven/asl/.venv/bin/python tools/audit/orden_aplicar.py <orden.json> <entradas.json> [--escribir]

Por clip y zona (A, mano izquierda con brazo derecho; B, la derecha con el izquierdo): +1 el brazo izquierdo delante, −1 el derecho, 0 dudoso (queda el orden de hoy). Se acepta con al menos
6 cuadros en que participe un antebrazo o un brazo (mano con mano compara palma y dedos, no brazos), el 75 % de acuerdo y una diferencia mediana de 0,015 (la cercanía va de 0 a 1 entre el fondo y lo más próximo). Sale de videos con derechos: no va a git.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from orden_video import linea  # noqa: E402

SAL = Path(__file__).resolve().parents[2] / "apps/web/public/avatars/private/i8/orden_brazos.json"


def brazo(e, t, z):
    """¿el punto en que más se acercan, en esa zona, cae antes de la muñeca en alguno de los dos?"""
    c = e["cuadros"][min(t, e["n"] - 1)]; (X, L), (Y, M) = (linea([None if p is None else np.array(p) * [16 / 9, 1] for p in c[s]]) for s in ("left", "right"))
    if X is None or Y is None: return False
    d = np.linalg.norm(X[:, None] - Y[None], axis=2); m = (L[:, None] > M[None]) if z == 0 else (L[:, None] <= M[None]); i, j = np.unravel_index(np.where(m, d, 9).argmin(), d.shape); return min(L[i], M[j]) <= 1.05


E = {e["clave"]: e for e in json.load(open(sys.argv[2]))}; R = json.load(open(sys.argv[1])); out, dudas, n = {}, [], [0, 0, 0]
for clave, r in sorted(R.items()):
    v = []
    for z in (0, 1):
        d = np.array([t[z][0] - t[z][1] for k, t in enumerate(r["z"]) if t[z] and brazo(E[clave], r["a"] + k * r["paso"], z)]); ok = len(d) >= 6 and max((d > 0).mean(), (d < 0).mean()) >= .75 and abs(np.median(d)) >= .015
        v.append(int(np.sign(np.median(d))) if ok else 0)
        if len(d) and not ok: dudas.append(f"{r['glosa']} {'AB'[z]} ({len(d)} cuadros, {max((d > 0).mean(), (d < 0).mean()):.0%}, {np.median(d):+.3f})")
    n[sum(map(bool, v))] += 1
    if any(v): out[clave] = v
print(f"{len(R)} clips: {n[2]} con las dos zonas claras, {n[1]} con una, {n[0]} sin ninguna; {len(dudas)} zonas dudosas conservan el orden de hoy"); print("dudosas:", "; ".join(dudas))
if "--escribir" in sys.argv: SAL.write_text(json.dumps({"version": 1, "brazos": out}, separators=(",", ":"))); print("→", SAL)
