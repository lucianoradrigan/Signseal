"""Mide cuántos píxeles se mueven las cejas (cara ampliada: 600 px = 60 cm, o sea 1 px por mm) y arma la lámina. Uso: python tools/audit/cejas.py <salida.jpg> <nombre> [nombre …], tras cejas.ts"""
import sys
from pathlib import Path
import cv2, numpy as np
D = Path(__file__).resolve().parent / "out/cejas"; C = ["reposo", "si_no", "tema", "wh"]; filas = []
for n in sys.argv[2:]:
    im = {(c, g): cv2.imread(str(D / f"{n}.{c}.{g}.png")) for c in C for g in (0, 40)}; r = cv2.cvtColor(im["reposo", 0], cv2.COLOR_BGR2GRAY).astype(np.float32); res = {}
    # la franja de las cejas: donde más cambia la imagen entre arriba y reposo, en la mitad de arriba de la cara
    d = np.abs(cv2.cvtColor(im["si_no", 0], cv2.COLOR_BGR2GRAY).astype(np.float32) - r); ys, xs = np.where(d > 25); y0, y1, x0, x1 = int(np.percentile(ys, 5)), int(np.percentile(ys, 95)), int(xs.min()), int(xs.max())
    for c in C[1:]:
        g = cv2.cvtColor(im[c, 0], cv2.COLOR_BGR2GRAY).astype(np.float32); out = []
        for a, b in ((x0, (x0 + x1) // 2), ((x0 + x1) // 2, x1)):
            # flujo denso; el píxel de ceja es el oscuro del reposo
            f = cv2.calcOpticalFlowFarneback(r, g, None, 0.5, 4, 25, 5, 7, 1.5, 0)[y0:y1, a:b, 1]; o = r[y0:y1, a:b]; out.append(float(np.median(f[o < np.percentile(o, 20)])))
        res[c] = [round(-x, 1) for x in out]
    print(n, (x0, y0, x1, y1), "sube(+)/baja(-) px, lado izq. y der. de la imagen:", res)
    filas.append(np.hstack([cv2.putText(im[c, g][20:240, 160:440].copy(), f"{n} {c}", (6, 16), 0, .5, (0, 0, 200), 1) for g in (0, 40) for c in ("reposo", "si_no", "wh")]))
cv2.imwrite(sys.argv[1], np.vstack(filas), [1, 88])
