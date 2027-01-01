"""Del orden leído en el video (orden_video.py) al archivo privado que usa el plan de brazos de los `_r3` (D-I8-78).

  /home/seven/asl/.venv/bin/python tools/audit/orden_aplicar.py <orden.json> [--escribir]

Por clip y zona (A, mano izquierda con brazo derecho; B, la derecha con el izquierdo): +1 el brazo izquierdo delante, −1 el derecho, 0 dudoso (queda el orden de hoy). Se acepta con al menos
6 cuadros, el 75 % de acuerdo y una diferencia mediana de 0,015 (la cercanía va de 0 a 1 entre el fondo y lo más próximo). Sale de videos con derechos: no va a git.
"""
import json
import sys
from pathlib import Path

import numpy as np

SAL = Path(__file__).resolve().parents[2] / "apps/web/public/avatars/private/i8/orden_brazos.json"
R = json.load(open(sys.argv[1])); out, dudas, n = {}, [], [0, 0, 0]
for clave, r in sorted(R.items()):
    v = []
    for z in (0, 1):
        d = np.array([t[z][0] - t[z][1] for t in r["z"] if t[z]]); ok = len(d) >= 6 and max((d > 0).mean(), (d < 0).mean()) >= .75 and abs(np.median(d)) >= .015
        v.append(int(np.sign(np.median(d))) if ok else 0)
        if len(d) and not ok: dudas.append(f"{r['glosa']} {'AB'[z]} ({len(d)} cuadros, {max((d > 0).mean(), (d < 0).mean()):.0%}, {np.median(d):+.3f})")
    n[sum(map(bool, v))] += 1
    if any(v): out[clave] = v
print(f"{len(R)} clips: {n[2]} con las dos zonas claras, {n[1]} con una, {n[0]} sin ninguna; {len(dudas)} zonas dudosas conservan el orden de hoy"); print("dudosas:", "; ".join(dudas))
if "--escribir" in sys.argv: SAL.write_text(json.dumps({"version": 1, "brazos": out}, separators=(",", ":"))); print("→", SAL)
