"""Tiras de fotogramas de capítulos de Learn How to Sign, para juzgar a ojo si un clip quedó cortado (D-I8-21). Solo en tools/audit/out/.
  python -I tools/audit/tiras.py <cortes.json> <salida_base> <glosa,glosa,…|muestra:ronda:n> [paso s] [segundos] [clips por hoja] [cerca]"""
import hashlib, json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import cv2, numpy as np
D = "/mnt/datos/asl-datset/derived/learnhowtosign/"
R = {r["glosa"]: r for r in json.load(open(sys.argv[1]))}; base, que = sys.argv[2:4]
paso, seg, por = float(sys.argv[4]) if len(sys.argv) > 4 else 0.2, float(sys.argv[5]) if len(sys.argv) > 5 else 6.0, int(sys.argv[6]) if len(sys.argv) > 6 else 4
if que.startswith("muestra:"):
    _, ronda, n = que.split(":"); G = sorted(R, key=lambda g: hashlib.sha256(f"T10-corte-{ronda}:{g}".encode()).hexdigest())[: int(n)]
else: G = que.split(",")
COL, W, H = 15, 168, 150; CERCA = len(sys.argv) > 7                                  # CERCA: la segunda fila va de 0,1 en 0,1 s alrededor del corte
def fila(g):
    r = R[g]; cap = cv2.VideoCapture(D + f"clips/{r['clip']}.mp4"); ts = [k * paso for k in range(COL)] + [2.6 + 0.1 * k for k in range(COL)] if CERCA else [k * paso for k in range(int(seg / paso))]; N = len(ts); quiero = {}
    for k, x in enumerate(ts): quiero.setdefault(int(r["i0"] + x * r["fps"]), []).append(k)
    F = [np.full((H, W, 3), 30, np.uint8)] * N; i = 0
    while i <= max(quiero):
        ok = cap.grab()
        if not ok: break
        if i in quiero:
            _, im = cap.retrieve(); h, w = im.shape[:2]; m = int(h * W / H / 2); im = cv2.resize(im[:, max(0, w // 2 - m): w // 2 + m], (W, H), interpolation=cv2.INTER_AREA); t = f"{ts[quiero[i][0]]:.1f}"
            cv2.rectangle(im, (0, 0), (W - 1, H - 1), (60, 170, 60) if i < r["corte"] else (40, 40, 230), 4); cv2.putText(im, t, (7, 18), 0, .45, (255, 255, 255), 2, cv2.LINE_AA); cv2.putText(im, t, (7, 18), 0, .45, (0, 0, 0), 1, cv2.LINE_AA)
            for k in quiero[i]: F[k] = im
        i += 1
    F += [np.full((H, W, 3), 30, np.uint8)] * (-len(F) % COL); t = np.zeros((24, W * COL, 3), np.uint8); cv2.putText(t, g, (6, 17), 0, .55, (255, 255, 255), 1, cv2.LINE_AA)
    return np.vstack([t] + [np.hstack(F[a:a + COL]) for a in range(0, len(F), COL)])
with ThreadPoolExecutor(8) as ex: Z = list(ex.map(fila, G))
for k in range(0, len(Z), por): cv2.imwrite(f"{base}_{k // por + 1}.jpg", np.vstack(Z[k:k + por]), [cv2.IMWRITE_JPEG_QUALITY, 80])
print(",".join(G))
