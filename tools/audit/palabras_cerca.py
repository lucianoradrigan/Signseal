#!/usr/bin/env python
"""
Candidatas de N03 que necesitan imagen (D-PN-14, puntos 5 a 7), con videos de PopSign (CC BY 4.0, piloto `val`) pegados en un cuadro de cámara,
como en palabras_video.py. Escribe, fuera de git, <datos>/derived/palabras_n02/n03_<condición>.{f16,json}. Los cuadros solo viven en memoria.

  /home/seven/asl/.venv/bin/python tools/audit/palabras_cerca.py --mitad elige [--solo c50,c30] [--procesos 6]
  … --quieta     una persona quieta, con ruido de cámara: cuánto se mueven los puntos con y sin recorte
"""
import argparse
import json
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent))
import palabras_video as V  # noqa: E402

OUT = V.OUT
# ancho de hombros, cuadros por segundo, ancho de la cámara, confianza de la mano, recorte que sigue a la persona, extractores que se turnan
COND = {
    "c50": (.30, 15, 960, .5, False, 1), "c30": (.30, 15, 960, .3, False, 1), "c10": (.30, 15, 960, .1, False, 1),
    "uno30": (.30, 30, 960, .5, False, 1), "dos30": (.30, 30, 960, .5, False, 2),
    "lejos20": (.20, 15, 960, .5, False, 1), "lejos20_cerca": (.20, 15, 960, .5, True, 1), "lejos20_cerca_hd": (.20, 15, 1920, .5, True, 1),
    "lejos13": (.13, 15, 960, .5, False, 1), "lejos13_cerca": (.13, 15, 960, .5, True, 1), "lejos13_cerca_hd": (.13, 15, 1920, .5, True, 1),
}
LS, RS = 53, 54


class Recorte:
    """Qué parte del cuadro mirar, según los hombros de los cuadros anteriores: un cuadrado de 3,5 anchos de hombros con ellos algo por encima del medio.
    Sigue despacio (15 % por cuadro) y solo si se corrió más de un 5 %. Se corre para no salirse. None: el cuadro entero."""

    def __init__(self, w, h):
        self.w, self.h, self.c = w, h, None

    def ve(self, f):
        l, r = f[LS, :2] * (self.w, self.h), f[RS, :2] * (self.w, self.h)
        if np.isnan(l[0]) or np.isnan(r[0]):
            self.c = None
            return
        q = np.array([(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, np.hypot(*(l - r))])
        if self.c is None:
            self.c = q
        elif np.abs(q - self.c).max() > .05 * self.c[2]:
            self.c = self.c + .15 * (q - self.c)

    def caja(self):
        if self.c is None:
            return None
        x, y, s = self.c
        lado = int(round(min(3.5 * s, self.h)))
        a = int(round(min(max(0, x - lado / 2), self.w - lado)))
        c = int(round(min(max(0, y - 1.6 * s), self.h - lado)))
        return a, c, a + lado, c + lado


def extraer(cuadros, conf, cerca, n):
    """cuadros: (imagen, ms). Con n extractores, cada uno recibe uno de cada n. Devuelve [T, 132, 3] en el cuadro entero.
    Holistic se detiene si la imagen cambia de tamaño: el recorte va siempre al mismo, con su propio extractor."""
    import cv2
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    from pose_extractor import MODEL, K, _resize, _result_to_frame

    def nuevo():
        return vision.HolisticLandmarker.create_from_options(vision.HolisticLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(MODEL)), running_mode=vision.RunningMode.VIDEO, min_hand_landmarks_confidence=conf))
    lms, de_cerca, out, rec = [nuevo() for _ in range(n)], nuevo() if cerca else None, [], None
    for i, (im, ts) in enumerate(cuadros):
        h, w = im.shape[:2]
        rec = rec or Recorte(w, h)
        caja = rec.caja() if cerca else None
        if caja:
            fijo = min(960, h)
            im = cv2.resize(im[caja[1]:caja[3], caja[0]:caja[2]], (fijo, fijo), interpolation=cv2.INTER_AREA if caja[2] - caja[0] > fijo else cv2.INTER_LINEAR)
        rgb = cv2.cvtColor(_resize(im), cv2.COLOR_BGR2RGB)
        buf = np.full((1, K, 4), np.nan, np.float32)
        lm = de_cerca if caja else lms[i % n]
        _result_to_frame(lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), int(ts)), buf, 0)
        f = buf[0, :, :3]
        if caja:
            f[:, 0] = (caja[0] + f[:, 0] * (caja[2] - caja[0])) / w
            f[:, 1] = (caja[1] + f[:, 1] * (caja[3] - caja[1])) / h
            f[:, 2] *= (caja[2] - caja[0]) / w
        rec.ve(f)
        out.append(f)
    for x in [*lms, *([de_cerca] if cerca else [])]:
        x.close()
    return np.stack(out).astype(np.float16)


def montar(frames, pose, frac, W):
    """El video en un cuadro de cámara de W de ancho y 16:9, con los hombros a esa fracción del ancho y al 65 % del alto."""
    import cv2
    H = W * 9 // 16
    l, r, _ = pose
    h, w = frames[0].shape[:2]
    s = frac * W / (abs(l[0] - r[0]) * w)
    x0, y0 = W / 2 - (l[0] + r[0]) / 2 * w * s, .65 * H - (l[1] + r[1]) / 2 * h * s
    z = min(1.0, max(s, .05))
    P = np.float32([[s / z, 0, x0], [0, s / z, y0]])
    return lambda f: cv2.warpAffine(cv2.resize(f, None, fx=z, fy=z, interpolation=cv2.INTER_AREA) if z < 1 else f, P, (W, H))


def work(job):
    os.nice(10)
    it, pose, conds = job
    frames, res = V.leer(it), {}
    for c in conds:
        frac, fps, W, conf, cerca, n = COND[c]
        idx, k, m = [], 0.0, montar(frames, pose, frac, W)
        while round(k) < len(frames):
            idx.append(round(k)); k += 30 / fps
        res[c] = (extraer(((m(frames[i]), i * 1000 / 30) for i in idx), conf, cerca, n), idx)
    return it["id"], res


def quieta(job):
    """Un cuadro repetido 3 s con ruido: velocidad media de cada parte, en anchos de hombros por segundo."""
    os.nice(10)
    it, pose = job
    frames, azar, out = V.leer(it), np.random.default_rng(7), {}
    base = frames[len(frames) // 2]
    for nombre, frac, W, cerca in (("entero", .20, 960, False), ("cerca", .20, 960, True), ("cerca_hd", .20, 1920, True)):
        im = montar(frames, pose, frac, W)(base).astype(np.int16)
        def cuadros():
            for i in range(45):
                yield np.clip(im + azar.normal(0, 4, im.shape), 0, 255).astype(np.uint8), i * 1000 / 15
        x = extraer(cuadros(), .5, cerca, 1).astype(np.float32)[10:]
        x[:, :, 0] *= 16 / 9
        sw = np.nanmedian(np.hypot(*(x[:, LS, :2] - x[:, RS, :2]).T))
        v = np.hypot(np.diff(x[:, :, 0], axis=0), np.diff(x[:, :, 1], axis=0)) * 15 / sw
        out[nombre] = {k: float(np.nanmean(v[:, a:b])) if not np.isnan(v[:, a:b]).all() else None for k, a, b in (("manos", 0, 42), ("pose", 42, 67), ("cara", 67, 132))}
    return it["persona"], out


def main(a):
    items = [it for it in json.loads((OUT / "popsign.json").read_text())["items"] if it["mitad"] == a.mitad]
    if a.muestra:                                    # los mismos 6 por persona y seña de palabras_video.py
        vistos = {it["id"] for it in json.loads((OUT / "pop_d30.json").read_text())["items"]}
        items = [it for it in items if it["id"] in vistos]
    P, t0 = V.poses(items, None), time.time()
    with ProcessPoolExecutor(a.procesos) as ex:
        if a.quieta:
            uno = {(it["persona"], it["y"]): it for it in items}.values()
            R = list(ex.map(quieta, [(it, P[it["id"]]) for it in uno]))
            for n in ("entero", "cerca", "cerca_hd"):
                print(n, {k: round(float(np.mean([r[n][k] for _, r in R if r[n][k] is not None])), 3) for k in ("manos", "pose", "cara")})
            return
        conds, got = a.solo.split(",") if a.solo else list(COND), {}
        for n, (i, r) in enumerate(ex.map(work, [(it, P[it["id"]], conds) for it in items])):
            got[i] = r
            if n % 20 == 0:
                print(n, "/", len(items), f"{time.time() - t0:.0f} s", flush=True)
    for c in conds:
        rows, off, nombre = [], 0, f"n03_{c}_{a.mitad}"
        with open(OUT / f"{nombre}.f16", "wb") as f:
            for it in items:
                x, idx = got[it["id"]][c]
                f.write(np.ascontiguousarray(x, "<f2").tobytes())
                rows.append({**{k: it[k] for k in ("id", "persona", "mitad", "y")}, "off": off, "T": len(x), "idx": idx})
                off += len(x)
        (OUT / f"{nombre}.json").write_text(json.dumps({"fuente": f"PopSign val, {c}", "fps": COND[c][1], "w": 960, "h": 540, "items": rows}))
    print("listo", len(items), "videos", f"{time.time() - t0:.0f} s")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--mitad", choices=["elige", "comprueba"], required=True)
    ap.add_argument("--solo", default="")
    ap.add_argument("--procesos", type=int, default=6)
    ap.add_argument("--quieta", action="store_true")
    ap.add_argument("--muestra", action="store_true", help="solo los 6 videos por persona y seña que usó N02")
    main(ap.parse_args())
