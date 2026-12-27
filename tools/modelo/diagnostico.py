#!/usr/bin/env python
"""
N10, después de comprobar: por qué el candidato incumple dos reglas. No decide nada (D-PN-21); compara con otras semillas de la receta de M2, que es lo que faltaba saber.
  /home/seven/asl/.venv/bin/python tools/modelo/diagnostico.py leer        exporta esas semillas a una carpeta temporal y lee PopSign con cada una (~1 min)
  /home/seven/asl/.venv/bin/python tools/modelo/diagnostico.py resumen     las cifras, añadidas a docs/audit/palabras_n10.json con lo que se midió al elegir
"""
import json
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

import numpy as np

import evaluar as V

OUT, COND, JSON = V.RAIZ / "tools/audit/out/palabras", "15-keep+rescue3", V.RAIZ / "docs/audit/palabras_n10.json"
OTRAS = ["v4_s1", "v4_s2", "m2_s0", "m2_s1", "cuadros_s0", "cuadros_s1", "velocidad_s0", "velocidad_s1"]
JUNTAS = [f"juntas_s{s}" for s in range(3)]
MITADES = ("elige", "comprueba")


def leer_banco(carpeta, src):
    """[(intento, seña, la que gana)] de una corrida de `palabras.mjs`; −1: la app no leyó ninguna."""
    it, out = json.loads((V.DATOS / f"palabras_n02/{src}.json").read_text())["items"], []
    for f in sorted((OUT / carpeta).glob(f"{src}.{COND}.[0-9].json")):
        p = np.fromfile(str(f)[:-5] + ".f32", np.float32).reshape(-1, V.NADA + 1)
        out += [(i, it[i]["y"], int(p[n].argmax()) if e == "ok" else -1) for i, e, _, _, _, n in json.loads(f.read_text())["filas"]]
    return out


def leer():
    import exportar as E
    pesos = {n: (E.T.D / f"experiments/v4/f3_tres/m2_{n}/best.pt" if n.startswith("v4") else E.ENTRENADAS / n / "best.pt") for n in OTRAS}
    with tempfile.TemporaryDirectory(prefix="signseal-n10-") as t:
        for n in OTRAS + JUNTAS:
            f = Path(t) / f"{n}.onnx"
            if n in pesos:
                E.exportar(E.red(pesos[n]), 1.7, f)                                                    # la temperatura no cambia cuál gana
            else:
                f = E.DEST / ("" if n.endswith("0") else "semillas") / f"m2_n10_{n}.onnx"
            for m in MITADES:
                subprocess.run(["node", "tools/audit/palabras.mjs", "--n03", m, "--solo", COND, "--fuente", "popsign", "--modelo", f, "--carpeta", f"n10_diag_{m}_{n}"], cwd=V.RAIZ, check=True, stdout=subprocess.DEVNULL)


def resumen():
    glosa = {s["sign_id"]: s["glosa"] for s in json.loads((V.datos.PKG / "datos/lexico.json").read_text())["senas"]}
    G = [glosa.get(c, c) for c in V.datos.CLASES]
    pc = lambda v: round(float(np.mean(v)) * 100, 1)                                                   # noqa: E731
    pop = {}
    for n in ["M2 activo (v4_s0)"] + OTRAS + JUNTAS:
        pop[n] = {}
        for m in MITADES:
            x = leer_banco(f"n03_{m}" if n.startswith("M2") else f"n10_diag_{m}_{n}", "popsign")
            pop[n][m] = {"todo": pc([g == y for _, y, g in x]), **{G[y]: pc([g == y for _, q, g in x if q == y]) for y in sorted({q for _, q, _ in x})}}
        print(n.ljust(18), pop[n])
    A, senas = {i: (y, g) for i, y, g in leer_banco("n03_comprueba", "asl_signs")}, {}
    for s in range(3):
        B = {i: g for i, _, g in leer_banco(f"n10_comprueba_s{s}", "asl_signs")}
        r = []
        for y in range(V.NADA):
            k = [i for i in A if A[i][0] == y]
            if len(k) >= 10:
                r.append({"sena": G[y], "n": len(k), "antes": pc([A[i][1] == y for i in k]), "ahora": pc([B[i] == y for i in k]), "ahora_sale": [G[g] for g, _ in Counter(B[i] for i in k if B[i] not in (y, -1)).most_common(2)]})
        r.sort(key=lambda q: q["ahora"] - q["antes"])
        d = np.array([q["ahora"] - q["antes"] for q in r])
        senas[f"s{s}"] = {"suben": int((d > 0).sum()), "bajan": int((d < 0).sum()), "pierden_mas_de_15": [q for q in r if q["ahora"] - q["antes"] < -15], "ganan_mas_de_15": [q for q in r[::-1] if q["ahora"] - q["antes"] > 15]}
        print(s, {k: v if isinstance(v, int) else [(q["sena"], q["antes"], q["ahora"]) for q in v] for k, v in senas[f"s{s}"].items()})
    L = {n: np.load(V.SAL / f"{n}.npz") for n in ["m2_s0", "m2_s1", *JUNTAS]}
    y = L["m2_s0"]["y"]
    peor = lambda a, b: min((round(100 * float(np.mean(1. * (L[b]["g15"][y == k] == k) - (L[a]["g15"][y == k] == k))), 1), G[k]) for k in range(V.NADA) if (y == k).sum() >= 10)   # noqa: E731
    ruido = {f"{a} → {b}": peor(a, b) for a, b in (("m2_s0", "m2_s1"), ("m2_s1", "m2_s0"), ("juntas_s0", "juntas_s1"), ("juntas_s0", "juntas_s2"), ("juntas_s1", "juntas_s2"))}
    print(ruido)
    neg = {}
    for n in ["v4_s0", "m2_s0", "m2_s1", *JUNTAS]:
        f = V.DATOS.parent / f"experiments/v4/f3_tres/m2_{n}/metrics.jsonl" if n.startswith("v4") else V.CORRIDAS / n / "metrics.jsonl"
        e = max((json.loads(q) for q in f.read_text().splitlines()), key=lambda q: q["val_top1" if n.startswith("v4") else "val_app15"])
        neg[n] = {k: round(e[f"val_asl_signs_fp_{k}"] * 100, 2) for k in ("no_hands", "synth_low", "synth_daily")}
    print("tomado por una seña, %:", neg)
    J = json.loads(JSON.read_text()) if JSON.exists() else {}
    J["eleccion"] = json.loads((V.SAL / "elige.json").read_text())
    J["diagnostico"] = {"aviso": "Hecho después de comprobar: no decide nada. Cifras en %.", "popsign": pop, "senas_comprueba": senas, "peor_sena_entre_dos_semillas_de_la_misma_receta": ruido, "no_es_una_sena_tomado_por_una": neg}
    JSON.write_text(json.dumps(J, indent=1, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    leer() if sys.argv[1] == "leer" else resumen()
