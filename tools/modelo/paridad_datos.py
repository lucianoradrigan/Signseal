#!/usr/bin/env python
"""N10: ¿`datos.py` recorre el mismo camino que la app? Repite en Python los mismos intentos y los mismos cuadros que `palabras.mjs --volcar` y compara tramo y puntos.
Uso: /home/seven/asl/.venv/bin/python tools/modelo/paridad_datos.py [cuántos por velocidad]   (~30 s)"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np

import datos
import tarea

I = json.loads((datos.D / "derived/palabras_n02/asl_signs.json").read_text())["items"]


def azar(s):
    """El primer número de `azar(semilla)` del banco (mulberry32)."""
    a = 2166136261
    for c in s:
        a = ((a ^ ord(c)) * 16777619) & 0xffffffff
    a = (a + 0x6d2b79f5) & 0xffffffff
    t = ((a ^ (a >> 15)) * (1 | a)) & 0xffffffff
    t = ((t + (((t ^ (t >> 7)) * (61 | t)) & 0xffffffff)) & 0xffffffff) ^ t
    return ((t ^ (t >> 14)) & 0xffffffff) / 4294967296


def uno(job):
    from asl_preproc import PreprocConfig, preprocess
    from asl_preproc.steps import assign_handedness
    i, fps = job
    it = I[i]
    x = np.fromfile(datos.D / "derived/palabras_n02/asl_signs.f16", np.float16, it["T"] * 396, offset=it["off"] * 792).reshape(-1, 132, 3).astype(np.float32)
    x = np.concatenate([x, np.where(np.isnan(x[..., :1]), np.nan, 1).astype(np.float32)], -1)
    y = np.concatenate([np.repeat(datos.reposo(x[0])[None], 30, 0), x, np.repeat(datos.reposo(x[-1])[None], 30, 0)])
    ix = np.arange(len(y)) if fps == 30 else datos.elegidos(len(y), fps, azar(f"{it['id']}|m{fps}"))
    mano = assign_handedness(x)[1]["dominant"]
    f = preprocess(datos.rejilla(y, ix), {"fps": 30.0, "dataset": "asl_signs", "dominant_hand": "left" if mano == "left" else "right"}, PreprocConfig(mode="online"))[0]
    t = datos.tramo(f)
    if t is None:
        return None
    g = f[t[0]:t[1]]
    return g if len(g) <= 96 else g[np.floor(np.arange(96) * (len(g) - 1) / 95 + .5).astype(int)]


if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 400
    L = tarea.lecturas("elige", ("15", "8", "30"))
    for c, (fr, m) in L.items():
        m = m[m["T"] <= 210]                                       # con más, la app corta a los 8 s y `datos.py` no: son el 2,9 % de los de validación
        q = m.iloc[np.random.default_rng(0).permutation(len(m))[:n]]
        with ProcessPoolExecutor(8) as ex:
            R = list(ex.map(uno, [(int(i), int(c)) for i in q.i], chunksize=20))
        largo = sum((0 if r is None else len(r)) == k for r, k in zip(R, q.length))
        dif, nan = [], 0
        for r, a, k in zip(R, q.start, q.length):
            if r is not None and len(r) == k:
                b = fr[a:a + k].astype(np.float32)
                nan += (np.isnan(r) != np.isnan(b)).any()
                dif.append(np.nanmax(np.abs(r - b)))
        print(f"a {c}: mismo tramo en {largo} de {n}; diferencia de los puntos, mediana {np.median(dif):.1e}, percentil 99 {np.percentile(dif, 99):.1e}, máxima {np.max(dif):.1e}; con otros puntos ausentes, {nan}")
