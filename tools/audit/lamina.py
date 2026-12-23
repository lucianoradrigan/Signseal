#!/usr/bin/env python
"""
Compone las láminas del banco de fidelidad (S3) y pasa HandLandmarker por la mano del video y la del avatar.
Uso: lamina.py <carpeta con plan.json> (la llama apps/web/audit/laminas.ts). Escribe s3.json en esa carpeta y un JPG por seña
en tools/audit/out/laminas/. Nada de esto va a git: contiene fotogramas de videos con derechos reservados.
"""
import json
import os
import sys
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from PIL import Image, ImageDraw, ImageFont

MODELO = os.environ.get("ASL_HAND_TASK", "/home/seven/asl/models/hand_landmarker.task")
LADO = 420
PALMAS = 3.4                       # alto del recorte de la mano: el mismo que dibuja estudio.ts
YEMAS = [4, 8, 12, 16, 20]
FONDO = (241, 241, 238)


def leer(f):
    im = cv2.imread(str(f))
    return cv2.cvtColor(im, cv2.COLOR_BGR2RGB)


def encajar(im, w, h):
    k = min(w / im.shape[1], h / im.shape[0])
    im = cv2.resize(im, (max(1, round(im.shape[1] * k)), max(1, round(im.shape[0] * k))), interpolation=cv2.INTER_AREA)
    out = np.full((h, w, 3), FONDO, np.uint8)
    y, x = (h - im.shape[0]) // 2, (w - im.shape[1]) // 2
    out[y:y + im.shape[0], x:x + im.shape[1]] = im
    return out


def recorte(im, centro, palma):
    """centro y palma en altos de imagen, con Y hacia arriba; None si el video nunca muestra esa mano"""
    if centro is None:
        return None
    H = im.shape[0]
    x, y, r = centro[0] * H, -centro[1] * H, max(8, palma * H * PALMAS / 2)
    M = np.float32([[LADO / (2 * r), 0, LADO / 2 - x * LADO / (2 * r)], [0, LADO / (2 * r), LADO / 2 - y * LADO / (2 * r)]])
    return cv2.warpAffine(im, M, (LADO, LADO), flags=cv2.INTER_CUBIC, borderValue=FONDO)


def torso(im, cuerpo):
    """el cuerpo de quien seña, con los hombros donde los deja el encuadre del avatar"""
    if not cuerpo:
        return encajar(im, LADO, LADO)
    H = im.shape[0]
    x, y, k = cuerpo["centro"][0] * H, -cuerpo["centro"][1] * H, LADO / (3.4 * cuerpo["hombros"] * H)
    M = np.float32([[k, 0, LADO / 2 - x * k], [0, k, LADO * 0.42 - y * k]])
    return cv2.warpAffine(im, M, (LADO, LADO), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC, borderValue=FONDO)


def main():
    d = Path(sys.argv[1])
    plan = json.loads((d / "plan.json").read_text())
    V = mp.tasks.vision
    det = V.HandLandmarker.create_from_options(V.HandLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=MODELO), num_hands=2, running_mode=V.RunningMode.IMAGE))

    def detectar(im):
        """la mano más cercana al centro, en coordenadas de la imagen (0–1), o None"""
        r = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(im)))
        H = [np.array([[p.x, p.y] for p in h]) for h in r.hand_landmarks]
        H = [h for h in H if np.linalg.norm(h[9] - 0.5) < 0.25]
        return min(H, key=lambda h: np.linalg.norm(h[9] - 0.5)) if H else None

    def mano(im):
        """con margen alrededor (el detector de palmas lo necesita: 10 de 12 letras en vez de 3) y, si no, sin margen"""
        m = LADO // 2
        h = detectar(cv2.copyMakeBorder(im, m, m, m, m, cv2.BORDER_CONSTANT, value=FONDO))
        return h * 2 - 0.5 if h is not None else detectar(im)

    def yemas(h):
        return (h[YEMAS] - h[0]) * PALMAS   # en palmas: el recorte abarca PALMAS largos de palma

    fuente = ImageFont.load_default(size=20)
    salida = {}
    for p in plan:
        cols = ["Video", "Woman", "Man"]
        nombres = [f"{c} · cuerpo" for c in cols] + [f"{c} · mano" for c in cols]
        filas, res, visto = [], {q: {"det": [], "err": []} for q in ("woman", "man")}, []   # filas: (títulos, imagen)
        for f in p["filas"]:
            v = leer(d / f["video"]["f"]) if f["video"] else None
            vm = recorte(v, f["video"]["centro"], f["video"]["palma"]) if v is not None else None
            hv = mano(vm) if vm is not None else None
            if vm is not None:
                visto.append(hv is not None)
            vacio = np.full((LADO, LADO, 3), FONDO, np.uint8)
            fila = [(torso(v, f["video"].get("cuerpo")) if p.get("tira") else encajar(v, LADO, LADO)) if v is not None else vacio] + [leer(d / f["cuerpo"][q]) for q in ("woman", "man")]
            fila += [vm if vm is not None else vacio]
            for q in ("woman", "man"):
                h = mano(leer(d / f["mano"][q]))
                res[q]["det"].append(h is not None)
                if h is not None and hv is not None:
                    res[q]["err"].append(float(np.median(np.linalg.norm(yemas(h) - yemas(hv), axis=1))))
                fila.append(leer(d / f["mano"][q]))
            filas.append(([f"{f['nombre']} · {nombres[0]}"] + nombres[1:], np.hstack(fila)))
            if f["giros"]["woman"]:                       # letras quietas: la mano desde los dos lados
                de_lado = [leer(d / g) for q in ("woman", "man") for g in f["giros"][q]]
                filas.append((["", ""] + [f"{c} · {g}" for c in cols[1:] for g in ("desde su derecha", "desde su izquierda")], np.hstack([vacio, vacio] + de_lado)))
        cab = 34
        W = filas[0][1].shape[1]
        im = Image.new("RGB", (W, cab + sum(x.shape[0] + cab for _, x in filas)), (255, 255, 255))
        dr = ImageDraw.Draw(im)
        dr.text((8, 6), p["titulo"], fill=(20, 20, 20), font=fuente)
        y = cab
        for nom, x in filas:
            for k, n in enumerate(nom):
                dr.text((k * LADO + 8, y + 6), n, fill=(60, 60, 60), font=fuente)
            im.paste(Image.fromarray(x), (0, y + cab))
            y += cab + x.shape[0]
        if p.get("tira"):                                  # una columna por instante; cuerpo y mano en archivos distintos
            for que, a in (("cuerpo", 0), ("mano", 3)):
                g = Image.new("RGB", (len(filas) * LADO, 34 + 3 * LADO), (255, 255, 255))
                dg = ImageDraw.Draw(g)
                for c, (nom, x) in enumerate(filas):
                    dg.text((c * LADO + 8, 6), f"{p['titulo'] + ' · ' if c == 0 else ''}{nom[0].split(' · ')[0]}", fill=(20, 20, 20), font=fuente)
                    for q in range(3):
                        g.paste(Image.fromarray(x[:, (a + q) * LADO:(a + q + 1) * LADO]), (c * LADO, 34 + q * LADO))
                g.save(p["salida"].replace(".jpg", f"_{que}.jpg"), quality=88)
        else:
            k = min(1, 2520 / W)
            im = im.resize((round(W * k), round(im.height * k)), Image.LANCZOS)
            im.save(p["salida"], quality=88)
        salida[p["id"]] = {"archivo": p["salida"], "video": round(float(np.mean(visto)), 3) if visto else None, **{q: {"deteccion": round(float(np.mean(r["det"])), 3), "yemas": round(float(np.median(r["err"])), 3) if r["err"] else None} for q, r in res.items()}}
    (d / "s3.json").write_text(json.dumps(salida))


if __name__ == "__main__":
    main()
