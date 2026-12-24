#!/usr/bin/env python
"""Lee con MediaPipe las manos que dibujó apps/web/audit/ruido_mediapipe.ts y las compara con los puntos del propio avatar (D-I8-57).
Uso: ruido_mediapipe.py <carpeta> [salida.json]. Con salida, también por grupo (letras y palabras) y si es fiable según D-I8-60. Error en palmas, medido igual que en lamina.py."""
import json
import sys
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np

from lamina import FONDO, LADO, MODELO, PALMAS, YEMAS, leer

d, V = Path(sys.argv[1]), mp.tasks.vision
det = V.HandLandmarker.create_from_options(V.HandLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=MODELO), num_hands=2, running_mode=V.RunningMode.IMAGE))


def detectar(im):
    r = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(im)))
    H = [h for h in (np.array([[p.x, p.y] for p in h]) for h in r.hand_landmarks) if np.linalg.norm(h[9] - 0.5) < 0.25]
    return min(H, key=lambda h: np.linalg.norm(h[9] - 0.5)) if H else None


res, vistos, ve = {}, [], {}
for f in sorted(d.glob("puntos_*.json")):
    for x in json.loads(f.read_text()):
        im, m = leer(d / x["f"]), LADO // 2
        h = detectar(cv2.copyMakeBorder(im, m, m, m, m, cv2.BORDER_CONSTANT, value=FONDO))
        h = h * 2 - 0.5 if h is not None else detectar(im)
        vistos.append(h is not None)
        ve.setdefault(("letras" if x["glosa"].startswith("letra:") else "palabras", x["quien"]), []).append(h is not None)
        if h is not None:
            real = np.array(x["real"])
            res.setdefault((x["glosa"], x["quien"]), []).append(float(np.median(np.linalg.norm((h[YEMAS] - h[0]) - (real[1:] - real[0]), axis=1)) * PALMAS))
P = {k: float(np.median(v)) for k, v in res.items()}
out = {}
for q in ("woman", "man"):
    e = sorted(v for (_, quien), v in P.items() if quien == q)
    out[q] = {"palabras": len(e), "mediana": round(float(np.median(e)), 3), "p10": round(float(np.quantile(e, 0.1)), 3), "p90": round(float(np.quantile(e, 0.9)), 3), "pasan_de_0.22": sum(v > 0.22 for v in e), "bajo_0.11": sum(v < 0.11 for v in e)}
out["detecta"] = round(float(np.mean(vistos)), 3)
print(json.dumps(out))
grupos = {}
for (g, q), v in sorted(ve.items()):
    e = [x for (n, quien), x in P.items() if quien == q and n.startswith("letra:") == (g == "letras")]
    d, m, f = float(np.mean(v)), float(np.median(e)), float(np.mean([x > 0.22 for x in e]))
    grupos[f"{g} {q}"] = {"imagenes": len(v), "detecta": round(d, 3), "senas_leidas": len(e), "error_mediano": round(m, 3), "fraccion_sobre_0.22": round(f, 3), "fiable": d >= 0.9 and m <= 0.11 and f <= 0.1}
print(json.dumps(grupos))
if len(sys.argv) > 2:
    filas = {f"{g}|{q}": round(v, 3) for (g, q), v in sorted(P.items())}
    Path(sys.argv[2]).write_text("{\n" + f' "_": "Cuánto acierta MediaPipe al leer manos del avatar cuya posición exacta se conoce (P-32, D-I8-60). Error de las yemas en palmas. Lo escribe tools/audit/ruido_mediapipe.py.",\n "fiable": {json.dumps(all(x["fiable"] for x in grupos.values()))},\n "grupos": {json.dumps(grupos, ensure_ascii=False)},\n "por_sena": {json.dumps(filas, ensure_ascii=False)}\n' + "}\n")
