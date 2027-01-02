"""Junta las tiras de seguidas.ts: por oración, dos filas (Woman y Man) cada `FILA` cuadros, con la seña de cada cuadro. Uso: seguidas_lamina.py <carpeta> [id …]  (en tools/audit/out/seguidas)"""
import glob, json, sys
from pathlib import Path
import cv2, numpy as np
D = Path(__file__).resolve().parent / "out/seguidas" / sys.argv[1]; FILA = 14
for f in sorted(D.glob("[0-9][0-9].json")):
    if sys.argv[2:] and f.stem not in sys.argv[2:]: continue
    o = json.loads(f.read_text()); B = []; n = len(o["cuadros"])
    for a in range(0, n, FILA):
        for q in ("woman", "man"):
            r = []
            for i in range(a, min(n, a + FILA)):
                x = cv2.imread(str(D / f"{f.stem}_{q}_{i:03d}.jpg")); h, w = x.shape[:2]; x = x[:, int(.1 * w):int(.9 * w)]
                cv2.rectangle(x, (0, 0), (x.shape[1], 15), (255, 255, 255), -1); cv2.putText(x, f"{o['rotulos'][i][:18]} {o['cuadros'][i]}", (2, 11), 0, .36, (0, 0, 200), 1, cv2.LINE_AA); r.append(x)
            r += [np.full_like(r[0], 255)] * (FILA - len(r)); B.append(np.hstack(r))
    t = np.full((22, B[0].shape[1], 3), 235, np.uint8); cv2.putText(t, f"{f.stem}  {o['text']}  ->  {' '.join(o['glosa'])}".encode("ascii", "replace").decode(), (6, 16), 0, .5, (0, 0, 0), 1, cv2.LINE_AA)
    cv2.imwrite(str(D / f"lam_{f.stem}.jpg"), np.vstack([t, *B]), [1, 85])
