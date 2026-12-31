"""Arma la lámina de senas_piloto.ts: por seña, una fila con el video, Woman, Man y Woman de cerca. Uso: python tools/audit/senas_piloto_lamina.py <salida.jpg> <id> [id …]"""
import sys
from pathlib import Path
import cv2, numpy as np
D = Path(__file__).resolve().parent / "out/senas_piloto"; R = []
for i in sys.argv[2:]:
    im = [np.hstack([cv2.resize(cv2.imread(str(D / f"{i}.{n}.{k}.png")), (150, 143)) for k in range(6)]) for n in range(4)]
    r = np.vstack([np.hstack(im[:2]), np.hstack(im[2:])]); cv2.rectangle(r, (0, 0), (170, 16), (255, 255, 255), -1); cv2.putText(r, i, (3, 12), 0, .45, (0, 0, 200), 1); R.append(r); R.append(np.zeros((4, r.shape[1], 3), np.uint8))
cv2.imwrite(sys.argv[1], np.vstack(R), [1, 86])
