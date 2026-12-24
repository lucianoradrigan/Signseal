#!/usr/bin/env python
"""
Aplica el criterio de D-I8-48 (escrito antes de medir) a la prueba de 40 de P-25.
Uso: p25_evaluar.py <antes.json> <nuevo.json> <juicios.json> <salida.json>
Una señal que no se puede medir en una palabra (no hay contacto, pausa o recorrido) cuenta como igual.
La salida solo tiene números y juicios: ni landmarks ni imágenes.
"""
import json
import math
import random
import statistics as st
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ciego import invertida  # noqa: E402

AV = ("woman", "man")
SEN = ("mediapipe", "deteccion", "contactos", "amplitud", "temblor", "imagen")


def signo(mejora, empeora):
    return -1 if empeora else 1 if mejora else 0


def palabra(a, n, juicio):
    r, eps = {}, 1e-9
    d = [n[v]["mp_error"] - a[v]["mp_error"] for v in AV if n[v]["mp_error"] is not None and a[v]["mp_error"] is not None]
    dm = st.mean(d) if d else None
    r["mediapipe"] = signo(d and dm <= -0.02 + eps, d and max(d) > 0.02 + eps)
    dd = round(9 * sum(n[v]["mp_deteccion"] - a[v]["mp_deteccion"] for v in AV))
    r["deteccion"] = signo(dd >= 2, dd <= -2)
    c = [1000 * (n[v][k] - a[v][k]) for v in AV for k in ("contacto_cara", "contacto_manos") if n[v][k] is not None and a[v][k] is not None]
    r["contactos"] = signo(c and min(c) < -2 and max(c) <= 0, c and max(c) > 2)
    am = [max((abs(math.log(x[v]["amplitud"])) for v in AV if x[v]["amplitud"]), default=None) for x in (a, n)]
    da = 0 if None in am else am[1] - am[0]
    r["amplitud"] = signo(da < -0.05, da > 0.05)
    t = [max((x[v]["temblor"] for v in AV if x[v]["temblor"] is not None), default=None) for x in (a, n)]
    dt = 0 if None in t else t[1] - t[0]
    r["temblor"] = signo(dt < -0.005 and dt < -0.1 * t[0], dt > 0.005 and dt > 0.1 * t[0]) if dt else 0
    r["imagen"] = 0 if juicio == "=" else 1 if (juicio == "A") == invertida(a["glosa"]) else -1
    cumple = (r["mediapipe"] == 1 or r["imagen"] == 1) and min(r.values()) >= 0
    return {"palabra": a["glosa"], "antes": a["sha256"], "candidata": n["sha256"], "mp_diferencia": None if dm is None else round(dm, 4), "senales": r, "cumple": cumple}


def main():
    antes, nuevo, juicios = (json.loads(Path(p).read_text()) for p in sys.argv[1:4])
    por = {x["glosa"]: x for x in nuevo}
    pal = [palabra(a, por[a["glosa"]], juicios[a["glosa"]]) for a in antes]
    dif = [p["mp_diferencia"] for p in pal if p["mp_diferencia"] is not None]
    rng = random.Random(25)
    b = sorted(st.median(rng.choices(dif, k=len(dif))) for _ in range(10000))
    ic = [round(b[249], 4), round(b[9749], 4)]
    cuenta = {s: {"mejoran": sum(p["senales"][s] == 1 for p in pal), "igual": sum(p["senales"][s] == 0 for p in pal), "empeoran": sum(p["senales"][s] == -1 for p in pal)} for s in SEN}
    med = st.median(dif)
    cond = {
        "mediapipe_baja": med < 0 and ic[1] < 0,
        "imagen_prefiere_candidata": cuenta["imagen"]["mejoran"] > cuenta["imagen"]["empeoran"],
        "ninguna_senal_empeora": all(c["empeoran"] <= min(4, max(2, c["mejoran"])) for c in cuenta.values()),
    }
    out = {"criterio": "D-I8-48", "palabras_medidas": len(pal), "mediapipe_mediana": round(med, 4), "mediapipe_ic95": ic, "con_mediapipe": len(dif),
           "senales": cuenta, "condiciones": cond, "pasa": all(cond.values()), "cumplen_solas": [p["palabra"] for p in pal if p["cumple"]], "palabras": pal}
    Path(sys.argv[4]).write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print(json.dumps({k: v for k, v in out.items() if k != "palabras"}, ensure_ascii=False, indent=1))


main()
