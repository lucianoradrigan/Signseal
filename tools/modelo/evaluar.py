#!/usr/bin/env python
"""
N10 (D-PN-21.8 a .10): mide las corridas en la mitad que elige, por el camino de la app, y las compara con `m2` semilla a semilla.
  /home/seven/asl/.venv/bin/python tools/modelo/evaluar.py medir [corridas…]     sin nombres, las que falten; en el procesador (~2 min cada una); `entrenar.py` ya lo hace al terminar
  /home/seven/asl/.venv/bin/python tools/modelo/evaluar.py tabla                 lo que dice la regla del plan; escribe tools/audit/out/n10/elige.json
Guarda, por intento, la seña que gana (tools/audit/out/n10/<corrida>.npz): ni puntos ni imágenes.
"""
import json
import sys
from pathlib import Path

import numpy as np

import datos

RAIZ = Path(__file__).resolve().parents[2]
SAL = RAIZ / "tools/audit/out/n10"
DATOS = Path("/mnt/datos/asl-datset/derived")
CORRIDAS = DATOS / "modelos-candidatos/entrenamiento/n10"
CONDS, CORTO, NADA = ("15", "30", "8"), 15, 205


def parecidas(mitad):
    """Las 3 que más confunde M2 con cada seña, sacadas de la otra mitad con la app de N02, como `lasParecidas` en palabras_n03.ts."""
    items = json.loads((DATOS / "palabras_n02/asl_signs.json").read_text())["items"]
    S = np.zeros((NADA, NADA))
    for f in sorted((RAIZ / "tools/audit/out/palabras/completo").glob("asl_signs.m15.*.json")):
        P = np.fromfile(str(f)[:-5] + ".f32", np.float32).reshape(-1, NADA + 1)
        for i, *_, n in json.loads(f.read_text())["filas"]:
            if items[i]["mitad"] != mitad and not np.isnan(P[n, 0]):
                S[items[i]["y"]] += P[n, :NADA]
    np.fill_diagonal(S, 0)
    return np.argsort(-S, 1)[:, :3]


def guardar(nombre, t, red):
    """Al terminar de entrenar, con los pesos elegidos y las lecturas ya en la tarjeta (`entrenar.py`)."""
    SAL.mkdir(parents=True, exist_ok=True)
    out = {}
    red.eval()
    for c in CONDS:
        d, (_, z, lee) = t.st.lecturas[c], t.app(red, c)
        g = np.full(len(d), -1)
        g[lee] = z.argmax(1)
        o = np.argsort(d.i.to_numpy())
        out[f"g{c}"] = g[o]
    np.savez(SAL / f"{nombre}.npz", i=d.i.to_numpy()[o], persona=np.array(list(d.persona), 'U')[o], y=d.y.to_numpy()[o], T=d["T"].to_numpy()[o], **out)
    print(nombre, {c: round(float((out[f"g{c}"] == d.y.to_numpy()[o]).mean()) * 100, 2) for c in CONDS}, flush=True)


def medir(nombres):
    import torch
    import exportar as E
    torch.set_num_threads(4)
    SAL.mkdir(parents=True, exist_ok=True)
    nombres = nombres or [d.parent.name for d in sorted(CORRIDAS.glob("*/summary.json")) if not (SAL / f"{d.parent.name}.npz").exists()]
    lec = E.T.lecturas("elige", CONDS) if nombres else {}
    for n in nombres:
        full = E.SeqFull(E.red(CORRIDAS / n / "best.pt"), 1., True, False, [], False).eval()
        out = {}
        for c in CONDS:
            fr, d = lec[c]
            d = d.sort_values("i")
            g, hay = np.full(len(d), -1), np.flatnonzero(d.length > 0)                          # sin lectura, fallo
            hay = hay[np.argsort(d.length.to_numpy()[hay])]
            for j in range(0, len(hay), 128):
                k = hay[j:j + 128]
                x, v = np.full((len(k), 96, 174, 3), np.nan, np.float32), np.zeros((len(k), 96), bool)
                for r, (o, m) in enumerate(zip(d.start.to_numpy()[k], d.length.to_numpy()[k])):
                    x[r, :m], v[r, :m] = fr[o:o + m], True
                with torch.inference_mode():
                    g[k] = full(torch.from_numpy(x), torch.from_numpy(v))[0].argmax(1).numpy()
            out[f"g{c}"] = g
        np.savez(SAL / f"{n}.npz", i=d.i, persona=np.array(list(d.persona), 'U'), y=d.y, T=d["T"], **out)
        print(n, {c: round(float((out[f"g{c}"] == d.y.to_numpy()).mean()) * 100, 2) for c in CONDS}, flush=True)


def tabla():
    R = {f.stem: np.load(f, allow_pickle=False) for f in sorted(SAL.glob("*_s*.npz"))}
    q = R["m2_s0"]
    y, per, largo, par = q["y"], q["persona"], q["T"] >= CORTO, parecidas("elige")
    dif22 = [c["sign_id"] for c in json.loads((datos.PKG / "datos/limitaciones.json").read_text())]
    es22 = np.isin(y, [datos.CLASES.index(c) for c in dif22])
    ps = sorted(set(per))
    ok = {n: {c: (r[f"g{c}"] == y).astype(float) for c in CONDS} for n, r in R.items()}
    sim = {n: (r["g15"][:, None] == par[y]).mean(1) for n, r in R.items()}
    out = {}
    print(f"{'':12}{'a 15':>7}  {'dif 15':>7} ({' / '.join(p.split(':')[-1] for p in ps)})   {'≥0,5 s':>6} {'dif 30':>7} {'dif 8':>7} {'parec.':>7} {'las 22':>7}  por semilla")
    for e in dict.fromkeys(n.rsplit("_s", 1)[0] for n in R):
        ss = [s for s in range(3) if f"{e}_s{s}" in R and f"m2_s{s}" in R]
        if not ss:
            continue
        D = {c: np.mean([ok[f"{e}_s{s}"][c] - ok[f"m2_s{s}"][c] for s in ss], 0) for c in CONDS}
        P = np.mean([sim[f"{e}_s{s}"] - sim[f"m2_s{s}"] for s in ss], 0)
        r = {"semillas": ss, "a15": [float(ok[f"{e}_s{s}"]["15"].mean()) for s in ss], "dif15": float(D["15"].mean()), "personas": {p: float(D["15"][per == p].mean()) for p in ps},
             "largos": float(D["15"][largo].mean()), "dif30": float(D["30"].mean()), "dif8": float(D["8"].mean()), "parecidas": float(P.mean()), "las22": float(D["15"][es22].mean()),
             "por_semilla": [float((ok[f"{e}_s{s}"]["15"] - ok[f"m2_s{s}"]["15"]).mean()) for s in ss]}
        r["sirve"] = e != "m2" and (r["las22"] >= .02 and r["dif15"] >= 0 if e == "dificiles" else
                                    r["dif15"] >= .005 and min(r["personas"].values()) > 0 and r["largos"] > 0 and r["dif30"] >= -.005 and r["dif8"] >= -.005 and r["parecidas"] <= .005)
        out[e] = r
        f = lambda v: f"{v * 100:+7.2f}"                                                         # noqa: E731
        print(f"{e:12}{np.mean(r['a15']) * 100:7.2f}  {f(r['dif15'])} ({' / '.join(f(v).strip() for v in r['personas'].values())}) {f(r['largos'])} {f(r['dif30'])} {f(r['dif8'])} {f(r['parecidas'])} {f(r['las22'])}  "
              f"{' '.join(f(v).strip() for v in r['por_semilla'])}  {'SIRVE' if r['sirve'] else ''}")
    (SAL / "elige.json").write_text(json.dumps(out, indent=1) + "\n")


if __name__ == "__main__":
    medir(sys.argv[2:]) if sys.argv[1] == "medir" else tabla()
