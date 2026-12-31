"""Lámina de frases.ts: por oración, Woman y Man en doce instantes con la glosa de cada uno. Uso: python tools/audit/frases_lamina.py <carpeta> <salida.jpg>"""
import json, sys
from pathlib import Path
import cv2, numpy as np
D = Path(__file__).resolve().parent / "out/frases" / sys.argv[1]; R = []
for n, x in enumerate(json.loads((D / "info.json").read_text())):
    t = np.full((34, 1800, 3), 255, np.uint8); cv2.putText(t, x["text"][:200], (4, 13), 0, .45, (0, 0, 160), 1)
    for i, c in enumerate(x["columnas"]): cv2.putText(t, c[:20], (i * 150 + 3, 29), 0, .36, (0, 0, 0), 1)
    R += [t] + [np.hstack([cv2.resize(cv2.imread(str(D / f"{n}.{q}.{i}.png")), (150, 142)) for i in range(12)]) for q in ("woman", "man")]
cv2.imwrite(sys.argv[2], np.vstack(R), [1, 85])
