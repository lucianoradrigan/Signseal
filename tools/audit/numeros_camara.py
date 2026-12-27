#!/usr/bin/env python
"""Clasificador de los números 1 a 9 sobre los 21 puntos de la mano (N09; la regla está en D-PN-20). Datos: ASL-HG, CC BY 4.0, sin P5 ni P10.

  numeros_camara.py fotos <carpeta>    copia las fotos permitidas y escribe items.json; lo llama numeros_camara.mjs
  numeros_camara.py entrenar           ocho modelos, cada uno sin una persona, y uno con todas; tres semillas (~1 min). Escribe en derived/numeros_n09/modelos/
Después, `node tools/audit/cargador.mjs numeros_camara.ts` los mide con el código de la app.
"""
import hashlib
import json
import os
import re
import sys
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

DATOS = Path(os.environ.get("ASL_DATA_ROOT", "/mnt/datos/asl-datset"))
ZIP = DATOS / "raw/asl_hg/ASL_Raw_Images.zip"
PERSONAS = ["P1", "P2", "P3", "P4", "P6", "P7", "P8", "P9"]          # P5 y P10 son personas de prueba: no se leen
OTRAS = "ACEGHILMNOPQSTY"                                           # letras que no son un número
ACOSTADAS = "GHPQ"                                                  # con la mano derecha serían un 1 o un 2: se miden, pero no se aprenden (D-PN-20.13)
POR_LETRA = 40
SALIDA = DATOS / "derived/numeros_n09"
# la receta, fija desde antes de medir (D-PN-20.6)
OCULTAS, PASOS, LOTE, LR, DECAE, SUAVE = 32, 6000, 256, 2e-3, 1e-3, 0.05
GIRO, CABECEO, HONDO, RUIDO = 25, 20, (0.5, 1.5), 0.02                 # grados, grados, escala de z y ruido en largos de palma


def fotos(sal: Path):
    z = zipfile.ZipFile(ZIP)
    por = {}
    for n in z.namelist():
        m = re.search(r"/([1-9]|[A-Z])/(P\d+)_[0-9A-Z]_(\d+)\.jpg$", n)
        if m and m[2] in PERSONAS and (m[1].isdigit() or m[1] in OTRAS) and (m[1], m[2]) != ("I", "P6"):
            por.setdefault((m[1], m[2]), []).append((int(m[3]), n))
    items, vistas, copias = [], set(), 0
    for (que, quien), xs in sorted(por.items()):
        buenas = []
        for k, n in sorted(xs):
            b = z.read(n)
            h = hashlib.sha256(b).hexdigest()
            if h in vistas:
                copias += 1
                continue
            vistas.add(h)
            buenas.append((k, b))
        if not que.isdigit():
            buenas = [buenas[int(i * len(buenas) / POR_LETRA)] for i in range(POR_LETRA)]
        for k, b in buenas:
            f = f"{que}_{quien}_{k}.jpg"
            (sal / f).write_bytes(b)
            base = {"foto": f, "id": f"{que}_{quien}_{k}", "que": que, "persona": quien}
            items += [{**base, "px": px, "espejo": False} for px in ((320, 200, 130) if que.isdigit() else (320, 200))]
            if que.isdigit():
                items.append({**base, "px": 200, "espejo": True})
    (sal / "items.json").write_text(json.dumps(items))
    print(len({x["id"] for x in items}), "fotos,", copias, "copias fuera,", len(items), "medidas")


def entrada(H):
    """[N,21,3] → [N,60], como `numberInput` en packages/vision/src/numbers.ts (mano derecha)."""
    import torch
    q = H - H[:, :1]
    m = q[:, 9]
    flat, size = m[:, :2].norm(dim=1).clamp_min(1e-6), m.norm(dim=1).clamp_min(1e-6)
    c, n = (-m[:, 1] / flat)[:, None], (m[:, 0] / flat)[:, None]
    x, y = q[..., 0], q[..., 1]
    return (torch.stack([c * x + n * y, c * y - n * x, q[..., 2]], -1) / size[:, None, None])[:, 1:].flatten(1)


def leer():
    import numpy as np
    j = json.loads((SALIDA / "puntos/items.json").read_text())
    P = np.fromfile(SALIDA / "puntos/puntos.f32", np.float32).reshape(-1, 5, 21, 3).copy()
    a = j["cuadro"][0] / j["cuadro"][1]
    P[..., 0] *= a
    P[..., 2] *= a
    return j["items"], P


def uno(tarea):
    """Entrena sin `fuera` (None: con todas) y guarda la red."""
    fuera, semilla = tarea
    import numpy as np
    import torch
    torch.set_num_threads(1)
    torch.manual_seed(semilla)
    items, P = leer()
    ok = np.array([x["persona"] != fuera and not x["espejo"] and x["que"] not in ACOSTADAS for x in items]) & ~np.isnan(P[:, :, 0, 0]).any(1)
    clase = np.array([int(x["que"]) - 1 if x["que"].isdigit() else 9 for x in items])[ok]
    X = torch.from_numpy(P[ok])
    por = [torch.from_numpy(np.flatnonzero(clase == c)) for c in range(10)]
    base = entrada(X[:, -1])
    mu, sd = base.mean(0), base.std(0).clamp_min(1e-3)
    red = torch.nn.Sequential(torch.nn.Linear(60, OCULTAS), torch.nn.ReLU(), torch.nn.Linear(OCULTAS, 10))
    opt = torch.optim.AdamW(red.parameters(), lr=LR, weight_decay=DECAE)
    plan = torch.optim.lr_scheduler.CosineAnnealingLR(opt, PASOS)
    rad = np.pi / 180
    for _ in range(PASOS):
        y = torch.randint(0, 10, (LOTE,))
        i = torch.stack([por[c][torch.randint(0, len(por[c]), (1,))][0] for c in y.tolist()])
        H = X[i, torch.randint(0, 5, (LOTE,))]
        H = H - H[:, :1]
        palma = H[:, 9].norm(dim=1)[:, None, None]
        H = H / palma + RUIDO * torch.randn_like(H)
        H[..., 2] *= HONDO[0] + (HONDO[1] - HONDO[0]) * torch.rand(LOTE, 1)
        g, k = (2 * torch.rand(2, LOTE, 1) - 1) * torch.tensor([GIRO, CABECEO])[:, None, None] * rad
        a, b, c = H.unbind(-1)
        a, c = g.cos() * a + g.sin() * c, g.cos() * c - g.sin() * a       # alrededor de la vertical
        b, c = k.cos() * b - k.sin() * c, k.cos() * c + k.sin() * b       # hacia delante y atrás
        z = red((entrada(torch.stack([a, b, c], -1)) - mu) / sd)
        loss = torch.nn.functional.cross_entropy(z, y, label_smoothing=SUAVE)
        opt.zero_grad()
        loss.backward()
        opt.step()
        plan.step()
    w1, b1, w2, b2 = [p.detach() for p in red.parameters()]
    w1, b1 = w1 / sd, b1 - (w1 / sd) @ mu                                  # la escala queda dentro de la red
    r = lambda t: [[round(v, 4) for v in f] for f in t.tolist()] if t.dim() > 1 else [round(v, 4) for v in t.tolist()]
    (SALIDA / "modelos").mkdir(parents=True, exist_ok=True)
    (SALIDA / f"modelos/{fuera or 'todas'}_{semilla}.json").write_text(json.dumps({"w1": r(w1), "b1": r(b1), "w2": r(w2), "b2": r(b2)}, separators=(",", ":")))
    return f"{fuera or 'todas'}_{semilla}: {len(clase)} manos, pérdida {loss.item():.3f}"


def entrenar():
    with ProcessPoolExecutor(10) as ex:
        for x in ex.map(uno, [(p, s) for s in (0, 1, 2) for p in [*PERSONAS, None]]):
            print(x, flush=True)


if __name__ == "__main__":
    fotos(Path(sys.argv[2])) if sys.argv[1] == "fotos" else entrenar()
