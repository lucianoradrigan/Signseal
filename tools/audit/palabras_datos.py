#!/usr/bin/env python
"""
Datos del banco de palabras (N02), fuera de git. Escribe en <datos>/derived/palabras_n02/:
  asl_signs.f16 + asl_signs.json      puntos [T, 132, 3] de la validación de asl-signs y su índice
  popsign.f16 + popsign.json          lo mismo con los puntos del piloto `val` de PopSign (video entero)
Solo lee la partición de validación: nunca `test`, T1–T5 ni los vetados. Uso (con el .venv de los scripts, ~20 s):
  /home/seven/asl/.venv/bin/python tools/audit/palabras_datos.py
Con --acuerdo <carpeta de pnpm audit:words --completo>, compara la condición "recortado" con el volcado de v4 (PyTorch), intento a intento.
"""
import hashlib
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow.parquet as pq

sys.path.insert(0, str(Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts"))
D = Path(os.environ.get("ASL_DATA_ROOT", "/mnt/datos/asl-datset"))
OUT = D / "derived" / "palabras_n02"
PKG = Path(os.environ.get("SIGNSEAL_MODELS_DIR", D / "release" / "modelos-v1.0.1"))
CLASSES = json.loads((PKG / "manifest.json").read_text())["modelos"]["m2_palabras_v4"]["classes"]


def halves(signers):
    """Mitades por hash (D-PN-13.2): la primera comprueba, la segunda elige."""
    s = sorted(set(signers), key=lambda x: hashlib.sha256(x.encode()).hexdigest())
    return {x: "comprueba" if i < len(s) // 2 else "elige" for i, x in enumerate(s)}


def _shard(job):
    import landmarks_codec
    path, enc, rows = job
    arr = landmarks_codec.ShardCodec(enc).decode((D / path.replace(".meta.parquet", ".lmz")).read_bytes())
    return [np.asarray(arr[r], np.float16)[:, :, :3] for r in rows]


def write(name, arrays, rows, meta):
    off = 0
    with open(OUT / f"{name}.f16.tmp", "wb") as f:
        for a, r in zip(arrays, rows):
            f.write(np.ascontiguousarray(a, "<f2").tobytes())
            r["off"], r["T"] = off, len(a)
            off += len(a)
    (OUT / f"{name}.f16.tmp").rename(OUT / f"{name}.f16")
    (OUT / f"{name}.json").write_text(json.dumps({**meta, "frames": off, "items": rows}))
    n = pd.DataFrame(rows).groupby(["mitad", "persona"]).size()
    print(name, len(rows), "intentos", off, "cuadros\n", n.to_string())


def asl_signs():
    h = pd.read_parquet(D / "manifests/v6/val_halves.parquet")
    h = h[h.domain == "asl_signs"].set_index("sample_id")
    # doble comprobación: la partición v4 dice `val` para todos
    sp = pd.read_parquet(D / "manifests/v4/splits_702010.parquet", columns=["sample_id", "split"]).set_index("sample_id")
    assert (sp.split.loc[h.index] == "val").all()
    root = D / "landmarks/v1c/asl_signs"
    enc = json.loads((root.parent / "_meta.json").read_text())["encoding"]
    enc = enc if enc.startswith("shard:") else f"shard:{enc}"
    jobs, rows = [], []
    half = halves(h.signer_id)
    for f in sorted(root.glob("shard-*.meta.parquet")):
        ids = pq.read_table(f, columns=["sample_id"]).column(0).to_pylist()
        mine = [(i, s) for i, s in enumerate(ids) if s in h.index]
        jobs.append((str(f.relative_to(D)), enc[6:], [i for i, _ in mine]))
        for _, s in mine:
            r = h.loc[s]
            rows.append({"id": s, "persona": r.signer_id, "mitad": half[r.signer_id], "y": CLASSES.index(r.sign_id)})
    with ProcessPoolExecutor(6) as ex:
        arrays = [a for part in ex.map(_shard, jobs) for a in part]
    write("asl_signs", arrays, rows, {"fuente": "asl-signs, validación", "fps": 30, "w": 540, "h": 960})


def popsign():
    parts = [pd.read_parquet(f) for f in sorted((D / "derived_v5/popsign_piloto/landmarks").glob("shard-*.parquet"))]
    P = pd.concat(parts, ignore_index=True)
    lex = {s["glosa"]: s["sign_id"] for s in json.loads((PKG / "datos/lexico.json").read_text())["senas"]}
    who = [s.split("/", 1)[1].split("-")[0] for s in P.sample_id]
    half = halves(who)
    rows, arrays = [], []
    for s, w, n, b, fps, W, H in zip(P.sample_id, who, P.n_frames, P.landmarks, P.fps, P.width, P.height):
        g = s.split(":", 1)[1].split("/")[0]
        rows.append({"id": s, "persona": w, "mitad": half[w], "y": CLASSES.index(lex[g]), "fps": float(fps), "w": int(W), "h": int(H)})
        arrays.append(np.frombuffer(b, np.float16).reshape(n, 132, 4)[:, :, :3])
    write("popsign", arrays, rows, {"fuente": "PopSign, piloto val", "fps": 30, "w": 720, "h": 960})


def acuerdo(carpeta):
    """v4 declaró la mano por persona (la mayoritaria) y el banco, por intento: se separan los intentos en que coinciden."""
    z = np.load(D / "reports/data/v4/val_dump/f3_tres_m2_v4_s0.npz", allow_pickle=False)
    cls = list(z["classes"])
    orden = [cls.index(c) for c in CLASSES]
    v4 = dict(zip(z["asl_signs__signs_sample_id"], z["asl_signs__signs_logits"][:, orden].argmax(1)))
    items = json.loads((OUT / "asl_signs.json").read_text())["items"]
    d = []
    for f in sorted(Path(carpeta).glob("asl_signs.recortado.*.json")):
        P = np.fromfile(f.with_suffix(".f32"), np.float32).reshape(-1, 206)
        for i, _, _, mano, _, n in json.loads(f.read_text())["filas"]:
            it = items[i]
            d.append((it["persona"], mano, it["y"], P[n].argmax(), v4[it["id"]]))
    d = pd.DataFrame(d, columns=["persona", "mano", "y", "banco", "v4"])
    d["misma_mano"] = d.mano == d.groupby("persona").mano.transform(lambda m: m.mode()[0])
    d["igual"], d["ok"], d["ok4"] = d.banco == d.v4, d.banco == d.y, d.v4 == d.y
    r = {"intentos": len(d), "acierto_banco": d.ok.mean(), "acierto_v4": d.ok4.mean(), "misma_respuesta": d.igual.mean(),
         "misma_mano": {"intentos": int(d.misma_mano.sum()), "misma_respuesta": d[d.misma_mano].igual.mean(), "acierto_banco": d[d.misma_mano].ok.mean(), "acierto_v4": d[d.misma_mano].ok4.mean()},
         "otra_mano": {"intentos": int((~d.misma_mano).sum()), "acierto_banco": d[~d.misma_mano].ok.mean(), "acierto_v4": d[~d.misma_mano].ok4.mean()}}
    print(json.dumps(r, indent=1, default=lambda x: round(float(x), 4)))


if __name__ == "__main__":
    if "--acuerdo" in sys.argv:
        sys.exit(acuerdo(sys.argv[-1]))
    OUT.mkdir(parents=True, exist_ok=True)
    asl_signs()
    popsign()
