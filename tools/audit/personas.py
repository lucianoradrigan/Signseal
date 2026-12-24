"""Clips cuyo video muestra a más de una persona (T10, causa «Referencia»): candidatas para mirar, no un veredicto. Solo lee.
Usa el detector de caras que ya viene dentro de holistic_landmarker.task, sobre el cuadro entero y tres recortes cuadrados, en 4 instantes.
  python -I tools/audit/personas.py <salida.json> [procesos]      (fuera de git: lleva identificadores de los videos)"""
import json, os, sys, tempfile, zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[2]; PRIV = RAIZ / "apps/web/public/avatars/private"; D = Path("/mnt/datos/asl-datset"); TASK = "/home/seven/asl/models/holistic_landmarker.task"
_d = None
def _init():
    global _d
    os.environ.setdefault("GLOG_minloglevel", "2")
    from mediapipe.tasks.python import BaseOptions, vision
    b = zipfile.ZipFile(TASK).read("face_detector.tflite")
    _d = vision.FaceDetector.create_from_options(vision.FaceDetectorOptions(base_options=BaseOptions(model_asset_buffer=b), min_detection_confidence=0.5))

def caras(im):
    import cv2, numpy as np, mediapipe as mp
    h, w = im.shape[:2]; out = []
    for x0, x1 in [(0, w)] + [(x, x + h) for x in (0, (w - h) // 2, w - h)] if w > h else [(0, w)]:
        r = _d.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(im[:, x0:x1])))
        for q in r.detections:
            b = q.bounding_box; c = (x0 + b.origin_x + b.width / 2, b.origin_y + b.height / 2, b.width)
            if q.categories[0].score >= 0.6 and all(abs(c[0] - o[0]) + abs(c[1] - o[1]) > 0.8 * max(c[2], o[2]) for o in out): out.append(c)
    return len(out)

def mirar(t):
    import cv2
    cap = cv2.VideoCapture(t["video"]); n = []
    for k in (0.15, 0.4, 0.65, 0.9):
        cap.set(1, t["i0"] + int(t["n"] * k)); ok, im = cap.read()
        n.append(caras(cv2.cvtColor(im, cv2.COLOR_BGR2RGB)) if ok else None)
    return {"glosa": t["glosa"], "fuente": t["fuente"], "caras": n}

if __name__ == "__main__":
    tr = {e["clip"]: e["i0"] for e in json.load(open(D / "derived/learnhowtosign/tramos.json")) if "i0" in e}; T = []
    for e in json.load(open(PRIV / "lhts/index.json"))["senas"]: T.append({"glosa": e["glosa"], "fuente": "lhts", "video": str(D / "derived/learnhowtosign/clips" / f"{e['clip']}.mp4"), "i0": tr[e["clip"]], "n": e["n"]})
    for e in json.load(open(PRIV / "lifeprint/index.json"))["senas"]: T.append({"glosa": e["glosa"], "fuente": "lifeprint", "video": str(D / "videos/Signs" / e["archivo"]), "i0": round(e["t0"] * e["fps"]), "n": e["n"]})
    with ProcessPoolExecutor(int(sys.argv[2]) if len(sys.argv) > 2 else 5, initializer=_init) as ex: R = list(ex.map(mirar, T, chunksize=16))
    json.dump(R, open(sys.argv[1], "w"), indent=0)
    dos = [r for r in R if sum((x or 0) >= 2 for x in r["caras"]) >= 2]
    print("clips", len(R), "sin leer", sum(all(x is None for x in r["caras"]) for r in R), "sin cara", sum(all(not x for x in r["caras"]) and any(x is not None for x in r["caras"]) for r in R), "con dos personas o más", len(dos)); print(", ".join(r["glosa"] for r in dos))
