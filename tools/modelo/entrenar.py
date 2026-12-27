#!/usr/bin/env python
"""
N10 (D-PN-21): entrena los experimentos del plan, de a uno, y anota cada corrida. Guarda avances: si se corta, el mismo comando sigue donde quedó.
  /home/seven/asl/.venv/bin/python tools/modelo/entrenar.py cache                       el M2 entregado, sobre estos datos: tiene que dar las cifras publicadas
  /home/seven/asl/.venv/bin/python tools/modelo/entrenar.py corre m2 vista --semillas 0 1
  /home/seven/asl/.venv/bin/python tools/modelo/entrenar.py reproduce                   ¿M2 da lo que dio en v4? Si no, el plan manda parar
  /home/seven/asl/.venv/bin/python tools/modelo/entrenar.py tiempo                      cuánto tarda una época (no mira aciertos)
Las corridas quedan en <datos>/derived/modelos-candidatos/entrenamiento/, con `corridas.jsonl`.
"""
import argparse
import gc
import json
import time

import torch

import evaluar
import tarea as T
from trainer import EXP, train

CAM, MANO = ["cam1", "cam2"], ["mano1", "mano2"]
EXPERIMENTOS = {
    "m2": {},
    "cuadros": {"versiones": CAM},
    "manos": {"versiones": MANO},
    "vista": {"vista": True},
    "velocidad": {"velocidad": True, "aug": {**T.base()["aug"], "speed": 0.0}},
    "dificiles": {"dificiles": True},
    "declarada": {"declarada": True},
    # D-PN-21.10: los que sirvieron, a la vez. Solo `cuadros` y `velocidad` llegaron aquí; las versiones `juntas` (con la mano perdida) no hicieron falta
    "juntas": {"versiones": CAM, "velocidad": True, "aug": {**T.base()["aug"], "speed": 0.0}},
}
GRUPO = "n10"


def anotar(r):
    EXP.mkdir(parents=True, exist_ok=True)
    with open(EXP / "corridas.jsonl", "a") as f:
        f.write(json.dumps(r, default=float) + "\n")


def corre(nombre, semilla):
    d = EXP / GRUPO / f"{nombre}_s{semilla}"
    if (d / "summary.json").exists():
        return print(nombre, semilla, "ya está")
    t0 = time.time()
    # la época, para todos igual: la de más acierto por el camino de la app en la mitad que elige (D-PN-21.8)
    t, red, cfg = T.montar({**EXPERIMENTOS[nombre], "seed": semilla, "name": nombre, "select_metric": "val_app15"}, conds=evaluar.CONDS)
    red, s = train(red, t, cfg, GRUPO, d.name)
    m = json.loads((d / "summary.json").read_text())
    evaluar.guardar(d.name, t, red)
    anotar({"experimento": nombre, "semilla": semilla, "minutos": (time.time() - t0) / 60, **m})
    print(f"== {nombre} s{semilla}: {(time.time() - t0) / 60:.1f} min", flush=True)
    del t, red
    T.M._STORE.clear()
    gc.collect()
    torch.cuda.empty_cache()


def cache():
    for s in (0, 1, 2):
        t, red, _ = T.montar({"seed": 0}) if s == 0 else (t, red, None)      # noqa: F821
        ck = torch.load(T.D / f"experiments/v4/f3_tres/m2_v4_s{s}/best.pt", map_location="cuda", weights_only=False)
        red = red.cuda().eval()
        red.load_state_dict(ck["model"])
        r = t.evaluate(red)
        pub = max((json.loads(x) for x in open(T.D / f"experiments/v4/f3_tres/m2_v4_s{s}/metrics.jsonl")), key=lambda q: q["val_top1"])
        print(f"semilla {s}: aquí {r['val_asl_signs_top1']:.4f}, publicado {pub['val_asl_signs_top1']:.4f} · por la app a 15 {r['val_app15']:.4f}", flush=True)


def reproduce():
    """D-PN-21.4: la mejor época de cada semilla, a 1 punto o menos de lo que dio v4 en asl-signs con la misma cuenta. Si no, no se sigue."""
    bien = True
    for s in (0, 1):
        a, b = [max(json.loads(x)["val_asl_signs_top1"] for x in open(f)) for f in (EXP / GRUPO / f"m2_s{s}/metrics.jsonl", T.D / f"experiments/v4/f3_tres/m2_v4_s{s}/metrics.jsonl")]
        bien &= a >= b - .01
        print(f"m2 semilla {s}: {a:.4f}, v4 {b:.4f} ({(a - b) * 100:+.2f} puntos)", flush=True)
    print("M2 SE REPRODUCE" if bien else "NO SE REPRODUCE: N10 termina aquí", flush=True)
    raise SystemExit(0 if bien else 1)


def tiempo(nombre):
    t, red, cfg = T.montar({**EXPERIMENTOS[nombre], "seed": 9, "name": "tiempo"})
    red = red.cuda()
    f, op, sc = torch.compile(red), torch.optim.AdamW(red.parameters(), 1e-4), torch.amp.GradScaler()
    gen, k, t0 = torch.Generator(device="cuda").manual_seed(0), 0, 0
    for b in t.batches(0, gen):
        if k == 40:
            torch.cuda.synchronize()
            t0 = time.time()
        with torch.autocast("cuda", dtype=torch.float16):
            loss = t.loss(f, b)
        op.zero_grad(set_to_none=True)
        sc.scale(loss).backward()
        sc.step(op)
        sc.update()
        k += 1
        if k == 140:
            break
    torch.cuda.synchronize()
    q = (time.time() - t0) / 100
    print(f"{nombre}: {q * 1000:.0f} ms por paso, {q * t.n_steps_per_epoch():.1f} s por época de {t.n_steps_per_epoch()} pasos; memoria {torch.cuda.max_memory_allocated() / 2**30:.1f} GB", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("que", choices=["cache", "corre", "reproduce", "tiempo"])
    ap.add_argument("nombres", nargs="*")
    ap.add_argument("--semillas", nargs="*", type=int, default=[0])
    a = ap.parse_args()
    if a.que == "cache":
        cache()
    if a.que == "reproduce":
        reproduce()
    for n in a.nombres if a.que in ("corre", "tiempo") else []:
        if a.que == "tiempo":
            tiempo(n)
        else:
            for s in a.semillas:
                corre(n, s)
