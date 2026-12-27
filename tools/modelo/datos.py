#!/usr/bin/env python
"""
N10 (D-PN-21): los puntos con que se entrena el modelo candidato de palabras. Va a la memoria (/dev/shm), fuera de git y del disco.

Solo asl-signs (CC BY 4.0), particiones `train` (15 personas) y `val` (4). **Nunca lee `test`:** el constructor de v4 (`cache.py` de los scripts) sí lo
hacía, y por eso este no lo usa. El preprocesado y el segmentador son los de v4, importados sin copiar.

Versiones del mismo intento:
  base    como M2: 30 cuadros por segundo y recorte del segmentador (`train` y `val`)
  cam     lo que vería la app con una cámara lenta: 1 s de reposo, de 7 a 26 cuadros por segundo, su rejilla de 30 y su tramo (solo `train`)
  mano    como `base`, quitándole la mano en los mismos cuadros en que le faltó a otro intento de entrenamiento (solo `train`)
  juntas  las dos cosas (solo `train`)
Uso: /home/seven/asl/.venv/bin/python tools/modelo/datos.py base cam1 cam2 mano1 mano2 [--procesos 9]
El número al final es la semilla del azar de esa versión.
"""
import argparse
import hashlib
import json
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow.parquet as pq

sys.path.insert(0, str(Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts"))
D = Path(os.environ.get("ASL_DATA_ROOT", "/mnt/datos/asl-datset"))
PKG = Path(os.environ.get("SIGNSEAL_MODELS_DIR", D / "release" / "modelos-v1.0.1"))
CACHE = Path(os.environ.get("N10_CACHE", "/dev/shm/signseal_n10"))
M2 = json.loads((PKG / "manifest.json").read_text())["modelos"]["m2_palabras_v4"]
CLASES = M2["classes"]
FPS = (7.0, 26.0)
MAX = 400                                     # como v4: los más largos se submuestrean
LH, RH, LSH, RSH, LW, RW = 0, 21, 53, 54, 57, 58


def particion(split):
    """Filas de asl-signs de una partición. El filtro se aplica al leer: las de `test` no llegan a la memoria."""
    assert split in ("train", "val")
    t = pq.read_table(D / "manifests/v4/splits_702010.parquet", columns=["sample_id", "signer_id", "sign_id", "split"],
                      filters=[("split", "=", split), ("dataset", "=", "asl_signs")]).to_pandas()
    return t[t.sign_id.isin(CLASES)].reset_index(drop=True)


# ---------------------------------------------------------------- lo mismo que hace el banco (apps/web/audit/palabras_motor.ts)
def reposo(f, a=9 / 16):
    g = f.copy()
    y, w = (f[LSH, 1] + f[RSH, 1]) / 2, np.hypot((f[LSH, 0] - f[RSH, 0]) * a, f[LSH, 1] - f[RSH, 1])
    g[:42] = np.nan
    g[57:65, 1] = y + 1.8 * w
    return g


def elegidos(n, fps, fase):
    """Qué cuadros de una cámara a 30 alcanza a procesar una máquina de `fps`."""
    t = np.floor(np.arange(fase * 30 / fps, n, 30 / fps) + .5).astype(int)
    return np.unique(t[t < n])


def rejilla(x, ix):
    """`TimeResampler` con `keep`: del primer cuadro elegido al último, uno por cada 1/30 s; si a un punto le falta un vecino, vale el del más cercano."""
    j = np.arange(ix[0], ix[-1] + 1)
    b = np.searchsorted(ix, j).clip(1 if len(ix) > 1 else 0)
    p, q = ix[np.maximum(b - 1, 0)], ix[b]
    # la hora, en ms y con la misma cuenta que el motor: a 15 por segundo casi todo cae a medio camino, y el redondeo decide qué vecino vale
    ms = 1000 / 30
    w = np.where(q > p, (ix[0] * 1000 / 30 + np.arange(len(j)) * ms - p * 1000 / 30) / np.maximum(q * 1000 / 30 - p * 1000 / 30, 1e-9), 0)[:, None, None]
    A, B = x[p], x[q]
    out = np.where(w <= 1e-6, A, np.where(np.isnan(A) | np.isnan(B), np.where(w < .5, A, B), (1 - w) * A + w * B))
    return np.where((q - p > 7.5)[:, None, None], np.nan, out).astype(np.float32)


def tramo(f):
    """El tramo que leería la app: el primero que se cierra y, si no se abrió ninguno, de la primera mano en la zona de señas a la última."""
    from asl_preproc.segment import ActivitySegmenter
    s, cerca = ActivitySegmenter(30.0), []
    for t, q in enumerate(f):
        s.step(q)
        if q[LH, 1] < 1 or q[RH, 1] < 1:
            cerca.append(t)
        if s.segments:
            break
    segs = s.finish()
    if segs:
        return max(segs, key=lambda z: (z[1] - z[0], z[2]))[:2]
    return (max(0, cerca[0] - 3), min(s.t, cerca[-1] + 4)) if len(cerca) >= 3 else None


def con_mano(x):
    return ~np.isnan(x[:, LH, 0]) | ~np.isnan(x[:, RH, 0])


# ---------------------------------------------------------------- trabajo de cada proceso
def _leer(ids):
    import landmarks_io as lio
    for s in ids:
        a, _ = lio.load_with_meta(s)
        yield s, np.asarray(a, np.float32)


def _trabajo(job):
    os.nice(10)
    from asl_preproc import PreprocConfig, preprocess
    from asl_preproc.segment import segment_activity
    from asl_preproc.steps import assign_handedness
    ids, tipo, semilla, donantes = job
    cfg, out = PreprocConfig(mode="online"), []
    pre = lambda x: preprocess(x, {"fps": 30.0, "dataset": "asl_signs", "dominant_hand": "right"}, cfg)[0]      # noqa: E731
    for s, x in _leer(ids):
        _, h = assign_handedness(x)
        r = np.random.default_rng([semilla, int.from_bytes(hashlib.sha256(s.encode()).digest()[:4], "little")])
        falta, quitada = 1 - con_mano(x).mean(), False
        if tipo in ("mano", "juntas") and falta <= .2:
            m = donantes[r.integers(len(donantes))]
            x = x.copy()
            x[~m[(np.arange(len(x)) * len(m)) // len(x)], :42] = np.nan
            quitada = True
        if tipo in ("cam", "juntas"):
            y = np.concatenate([np.repeat(reposo(x[0])[None], 30, 0), x, np.repeat(reposo(x[-1])[None], 12, 0)])
            fps = float(np.exp(r.uniform(*np.log(FPS))))
            f = pre(rejilla(y, elegidos(len(y), fps, r.random())))
            t = tramo(f)
        else:
            f, fps = pre(x), 30.0
            a, b, _ = segment_activity(f, 30.0)
            t = (a, b) if b > a else (0, len(f))
        if t is None or t[1] - t[0] < 2 or (quitada and np.isnan(f[t[0]:t[1], [LH, RH], 0]).all()):
            out.append((s, h["dominant"], falta, fps, None))          # no se leería nada: el entrenamiento usa la versión `base`
            continue
        g = f[t[0]:t[1]]
        if len(g) > MAX:
            g = g[np.linspace(0, len(g) - 1, MAX).round().astype(int)]
        out.append((s, h["dominant"], falta, fps, g.astype(np.float16)))
    return out


def _mascaras(ids):
    os.nice(10)
    return [m for _, x in _leer(ids) if len(x) >= 15 for m in [con_mano(x)] if .2 < 1 - m.mean() < .9]


def construir(nombre, procesos):
    import landmarks_io as lio
    t0, tipo, semilla = time.time(), nombre.rstrip("0123456789"), int(nombre.lstrip("abcdefghijklmnopqrstuvwxyz") or 0)
    assert tipo in ("base", "cam", "mano", "juntas")
    sel = pd.concat([particion("train")] + ([particion("val")] if tipo == "base" else []), ignore_index=True)
    ix = lio.index()
    ok = ix[ix.error.isna() & (ix.n_frames > 1)]
    sel = sel[sel.sample_id.isin(ok.index)].reset_index(drop=True)
    grupos = [g.sample_id.tolist() for _, g in sel.groupby(ok.landmarks_file.reindex(sel.sample_id).to_numpy())]
    lotes = [g[i:i + 300] for g in grupos for i in range(0, len(g), 300)]
    with ProcessPoolExecutor(procesos) as ex:
        don = None
        if tipo in ("mano", "juntas"):                              # de quién se copia la pérdida: solo intentos de entrenamiento
            r = np.random.default_rng(semilla)
            don = [m for g in ex.map(_mascaras, [lotes[i][:60] for i in r.permutation(len(lotes))[:90]]) for m in g]
        res = [q for g in ex.map(_trabajo, [(g, tipo, semilla, don) for g in lotes]) for q in g]
    por = {q[0]: q for q in res}
    q = [por[s] for s in sel.sample_id]
    m = sel.assign(mano=[z[1] for z in q], falta=[z[2] for z in q], fps=[z[3] for z in q], length=[0 if z[4] is None else len(z[4]) for z in q])
    d = CACHE / nombre
    d.mkdir(parents=True, exist_ok=True)
    fr = np.concatenate([z[4] for z in q if z[4] is not None])
    np.save(d / "frames.npy", fr)
    m["start"] = np.concatenate([[0], np.cumsum(m.length)[:-1]])
    m.to_parquet(d / "meta.parquet", index=False)
    info = {"version": nombre, "intentos": len(m), "sin_lectura": int((m.length == 0).sum()), "cuadros": len(fr), "donantes": len(don or []), "segundos": round(time.time() - t0),
            "particiones": m.split.value_counts().to_dict(), "personas": m.groupby("split").signer_id.nunique().to_dict(),
            "sha256": hashlib.sha256(m.start.to_numpy().tobytes() + "".join(m.sample_id).encode() + fr[::97].tobytes()).hexdigest()[:16]}
    (d / "info.json").write_text(json.dumps(info, indent=1))
    print(json.dumps(info), flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("versiones", nargs="+")
    ap.add_argument("--procesos", type=int, default=9)
    a = ap.parse_args()
    for v in a.versiones:
        construir(v, a.procesos)
