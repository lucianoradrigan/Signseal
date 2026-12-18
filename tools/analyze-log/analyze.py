#!/usr/bin/env python3
"""Analizador del registro de intentos de SignSeal (signseal-attempt-log/1, I2.6).

    python tools/analyze-log/analyze.py 2026-12-18.signseal-log.zip [-o informe_uso.md] [--rerun] [--replay-dir DIR]

Escribe informe_uso.md con:
  - resumen (versiones, dispositivo, test drive), precisión por modo y por objetivo, matriz de confusión (letras);
  - motivos de sin_evidencia, casos "the app was wrong", tasas de cara, fps y latencias, casos a revisar;
  - con landmarks y --rerun: re-ejecuta la decisión en Python (M1/M2 ONNX del paquete + decisiones de referencia) y
    compara con lo que decidió el navegador (paridad). --replay-dir escribe cada intento como .npy [T,132,4] (el zip
    también se puede abrir en la app: /replay).
Solo lee el zip que le das; no envía nada a ninguna parte.
"""
import argparse
import io
import json
import os
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np

SCHEMA = "signseal-attempt-log/1"
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SCHEMA_FILE = ROOT / "packages" / "contracts" / "schemas" / "signseal-attempt-log-1.schema.json"
GRADED = ("letters", "speed", "words")
RESULTS = ("correcto", "casi", "se_parecio_a_otra", "necesita_ajuste", "sin_evidencia")


def load(path):
    """zip → (documento, {archivo: ndarray [T,132,4]})"""
    with zipfile.ZipFile(path) as z:
        doc = json.loads(z.read("signseal-log.json"))
        lms = {}
        for a in doc.get("attempts", []):
            lm = a.get("landmarks")
            if lm and lm["file"] in z.namelist():
                arr = np.frombuffer(z.read(lm["file"]), dtype="<f4")
                lms[lm["file"]] = arr.reshape(lm["shape"])
    return doc, lms


def validate(doc):
    """Valida contra el JSON Schema si jsonschema está instalado; devuelve la lista de errores (vacía = válido)."""
    if doc.get("schema") != SCHEMA:
        return [f"schema = {doc.get('schema')!r}, se esperaba {SCHEMA!r}"]
    try:
        import jsonschema
    except ImportError:
        return []
    schema = json.loads(SCHEMA_FILE.read_text())
    v = jsonschema.Draft202012Validator(schema)
    return [f"{'/'.join(map(str, e.path))}: {e.message}" for e in v.iter_errors(doc)]


def pct(a, q):
    a = [x for x in a if x is not None]
    return None if not a else float(np.percentile(a, q))


def fmt(x, d=2):
    return "—" if x is None else (f"{x:.{d}f}" if isinstance(x, float) else str(x))


def table(head, rows):
    out = ["| " + " | ".join(head) + " |", "|" + "|".join("---" for _ in head) + "|"]
    out += ["| " + " | ".join(fmt(c) for c in r) + " |" for r in rows]
    return "\n".join(out)


def wilson(k, n, z=1.96):
    if n == 0:
        return (None, None)
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (c - h, c + h)


# ---------------------------------------------------------------- re-ejecución en Python (paridad)
def _pkg():
    sys.path.insert(0, str(Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts"))
    from data_root import DATA_ROOT
    return Path(os.environ.get("SIGNSEAL_MODELS_DIR", DATA_ROOT / "release" / "modelos-v1.0.1"))


def rerun(doc, lms):
    """Re-ejecuta M1 (letras) y M2 + decisión (palabras) sobre los landmarks del registro. Devuelve filas de paridad."""
    import onnxruntime as ort
    pkg = _pkg()
    sys.path.insert(0, str(Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts" / "train"))
    sys.path.insert(0, str(Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts" / "eval"))
    man = json.loads((pkg / "manifest.json").read_text())
    s1 = ort.InferenceSession(str(pkg / "modelos" / "m1_letras_v4.onnx"), providers=["CPUExecutionProvider"])
    s2 = None
    letters = man["modelos"]["m1_letras_v4"]["classes"]
    words = man["modelos"]["m2_palabras_v4"]["classes"]
    rows = []
    for a in doc["attempts"]:
        lm = a.get("landmarks")
        if not lm or lm["file"] not in lms:
            continue
        X = lms[lm["file"]]
        if a["mode"] in ("letters", "speed") and lm.get("window") and lm.get("probs"):
            i0, i1 = lm["window"]
            h0 = 0 if a["dominant_hand"] == "left" else 21
            raw = X[i0:i1, h0:h0 + 21, :3].astype(np.float32)
            asp = lm["width"] / lm["height"]
            H = raw.copy()
            H[..., 0] *= asp
            H[..., 2] *= asp
            mir = np.full((len(H),), 1.0 if a["dominant_hand"] == "left" else 0.0, np.float32)
            P = s1.run(["probs"], {"hand": H, "mirror": mir})[0]
            B = np.asarray(lm["probs"], np.float32)
            top_py, top_js = letters[int(P.mean(0).argmax())], letters[int(B.mean(0).argmax())]
            rows.append({"id": a["id"], "mode": a["mode"], "target": a["target"], "max_abs_dp": float(np.abs(P - B).max()),
                         "top1_python": top_py, "top1_browser": top_js, "agree": top_py == top_js, "result_browser": a["result"],
                         "result_python": None})
        elif a["mode"] == "words":
            from practice_v4 import practice_decision_v4
            if s2 is None:
                s2 = ort.InferenceSession(str(pkg / "modelos" / "m2_palabras_v4.onnx"), providers=["CPUExecutionProvider"])
                sys.path.insert(0, str(ROOT / "tools" / "parity"))
            from eval import m2_features
            if not np.isfinite(X[:, :, 0]).any():
                continue
            x, valid = m2_features(X.astype(np.float32), {"fps": lm["fps"], "width": lm["width"], "height": lm["height"],
                                                          "source": "signseal"}, a["dominant_hand"])
            P = s2.run(["probs"], {"features": x, "valid": valid})[0][0]
            t = words.index(a["target"]) if a["target"] in words else -1
            th = {k: v for k, v in (a.get("thresholds") or {}).items() if isinstance(v, (int, float))}
            none = words.index("NADA") if "NADA" in words else -1
            d = practice_decision_v4(1.0, P, t, none, 0.0, 0.0, th) if th else None
            js_top = a["top5"][0]["label"] if a.get("top5") else None
            rows.append({"id": a["id"], "mode": "words", "target": a["target"], "max_abs_dp": None, "top1_python": words[int(P.argmax())],
                         "top1_browser": js_top, "agree": js_top == words[int(P.argmax())], "result_browser": a["result"],
                         "result_python": d["resultado"] if d else None})
    return rows


# ---------------------------------------------------------------- informe
def report(doc, lms, parity=None, src="(zip)"):
    A = doc["attempts"]
    L = [f"# Informe de uso de SignSeal ({src})", ""]
    L += [f"- Exportado: {doc['exported_at']} · app {doc['app_version']} · paquete {doc['package']} · esquema {doc['schema']}",
          f"- Intentos: {len(A)} · con landmarks: {sum(1 for a in A if a.get('landmarks'))}"]
    dev = doc.get("device") or {}
    if dev:
        L.append(f"- Dispositivo: {dev.get('platform', '?')} · {dev.get('cores', '?')} núcleos · {dev.get('memory_gb', '?')} GB · pantalla {dev.get('screen', '?')}"
                 f" · {'móvil' if dev.get('phone_like') else 'portátil/escritorio'} · aislado {dev.get('isolated')}")
        L.append(f"- Navegador: `{dev.get('user_agent', '?')}`")
    td = doc.get("test_drive")
    if td:
        L += ["", "## Test drive", "", "```json", json.dumps(td, ensure_ascii=False, indent=1), "```"]

    L += ["", "## Precisión por modo", ""]
    rows = []
    for m in ("letters", "speed", "spell", "words", "turns"):
        xs = [a for a in A if a["mode"] == m]
        if not xs:
            continue
        c = Counter(a["result"] for a in xs)
        ok = c.get("correcto", 0) + c.get("aceptada", 0)
        lo, hi = wilson(ok, len(xs))
        rows.append([m, len(xs), ok, f"{ok / len(xs):.2f} [{fmt(lo)}–{fmt(hi)}]", ", ".join(f"{k} {v}" for k, v in c.most_common())])
    L.append(table(["modo", "n", "correctos", "tasa [IC95 Wilson]", "resultados"], rows))
    L += ["", "Turnos: \"correcto\" no aplica (no hay objetivo); la columna cuenta 0." if any(a["mode"] == "turns" for a in A) else ""]

    L += ["## Por objetivo", ""]
    by = defaultdict(Counter)
    for a in A:
        if a["mode"] in GRADED + ("spell",):
            by[(a["mode"], a.get("target_label") if a["mode"] == "words" else a["target"])][a["result"]] += 1
    rows = [[m, t, sum(c.values()), c.get("correcto", 0) + c.get("aceptada", 0)] + [c.get(r, 0) for r in RESULTS[1:]] for (m, t), c in sorted(by.items(), key=lambda kv: (kv[0][0], str(kv[0][1])))]
    L.append(table(["modo", "objetivo", "n", "correcto", "casi", "otra", "ajuste", "sin_evid."], rows) if rows else "_sin intentos con objetivo_")

    L += ["", "## Matriz de confusión (letras y carrera: objetivo → top-1 del modelo)", ""]
    conf = defaultdict(Counter)
    for a in A:
        if a["mode"] in ("letters", "speed") and a.get("top5"):
            conf[a["target"]][a["top5"][0]["label"]] += 1
    if conf:
        cols = sorted({k for c in conf.values() for k in c})
        L.append(table(["objetivo \\ top-1"] + cols, [[t] + [conf[t].get(k, 0) or "" for k in cols] for t in sorted(conf)]))
    else:
        L.append("_sin intentos de letras con top-5 (sin_evidencia no tiene probabilidades)_")
    wconf = Counter((a.get("target_label"), a["top5"][0]["label"]) for a in A if a["mode"] == "words" and a.get("top5") and a["top5"][0]["label"] != a["target"])
    if wconf:
        L += ["", "Palabras: objetivo → top-1 cuando no coinciden:", ""]
        L.append(table(["objetivo", "top-1", "n"], [[t, o, n] for (t, o), n in wconf.most_common(30)]))

    L += ["", "## Motivos de sin_evidencia / no entendido", ""]
    mot = Counter((a["mode"], a.get("reason") or "—") for a in A if a["result"] in ("sin_evidencia", "no_entendido", "nada"))
    L.append(table(["modo", "motivo", "n"], [[m, r, n] for (m, r), n in mot.most_common()]) if mot else "_ninguno_")

    L += ["", "## Notas de la persona (\"Report a problem\")", ""]
    rep = [a for a in A if a.get("report")]
    if rep:
        L.append(table(["id", "modo", "objetivo", "resultado", "top-1", "tipo", "comentario"],
                       [[a["id"], a["mode"], a.get("target_label") or a.get("target"), a["result"], (a.get("top5") or [{}])[0].get("label"),
                         a["report"]["kind"], (a["report"].get("comment") or "").replace("|", "/")[:120]] for a in rep]))
    else:
        L.append("_ninguna_")

    L += ["", "## Cara, fps y latencias", ""]
    rows = []
    for m in ("letters", "speed", "spell", "words", "turns"):
        xs = [a.get("metrics") or {} for a in A if a["mode"] == m]
        if not xs:
            continue
        g = lambda k: [x.get(k) for x in xs]
        rows.append([m, len(xs), pct(g("face_rate"), 10), pct(g("face_rate"), 50), pct(g("fps"), 10), pct(g("fps"), 50),
                     pct(g("vision_ms"), 50), pct(g("model_ms"), 50), pct(g("model_ms"), 95), pct(g("latency_ms"), 50), pct(g("latency_ms"), 95)])
    L.append(table(["modo", "n", "cara p10", "cara p50", "fps p10", "fps p50", "visión ms p50", "modelo ms p50", "modelo ms p95", "latencia p50", "latencia p95"], rows))
    L += ["", "Objetivos: letras ≥ 20 fps; palabras/turnos según docs/rendimiento.md; modelo de turnos ≤ 300 ms por turno."]

    L += ["", "## Casos a revisar", ""]
    rev = []
    for a in A:
        why = []
        if (a.get("report") or {}).get("kind") == "app_wrong":
            why.append("la persona dice que la app se equivocó")
        if a["result"] == "se_parecio_a_otra":
            why.append(f"se pareció a {a.get('other')}")
        if a["result"] == "correcto" and a.get("target_rank") not in (None, 1):
            why.append(f"correcto con rango {a.get('target_rank')}")
        fr = (a.get("metrics") or {}).get("face_rate")
        if a["mode"] in ("words", "turns") and fr is not None and fr < 0.9:
            why.append(f"cara {fr:.2f}")
        fps = (a.get("metrics") or {}).get("fps")
        if fps is not None and fps < (20 if a["mode"] in ("letters", "speed", "spell") else 15):
            why.append(f"fps {fps:.1f}")
        if a.get("hand_alert"):
            why.append("alerta de mano")
        if why:
            rev.append([a["id"], a["mode"], a.get("target_label") or a.get("target"), a["result"], "; ".join(why), "sí" if a.get("landmarks") else ""])
    L.append(table(["id", "modo", "objetivo", "resultado", "por qué", "landmarks"], rev) if rev else "_ninguno_")

    if parity is not None:
        L += ["", "## Paridad navegador ↔ Python (re-ejecución con los landmarks)", ""]
        if parity:
            ag = sum(r["agree"] for r in parity)
            L.append(f"Top-1 coincide en {ag}/{len(parity)}. Letras: M1 sobre la ventana decidida (máx. |Δp| por frame); palabras: "
                     "preprocesado online + M2 + practice_decision_v4 con los umbrales registrados.")
            L.append("")
            L.append(table(["id", "modo", "objetivo", "top-1 navegador", "top-1 Python", "máx |Δp|", "resultado navegador", "resultado Python"],
                           [[r["id"], r["mode"], r["target"], r["top1_browser"], r["top1_python"], r["max_abs_dp"], r["result_browser"], r["result_python"]] for r in parity]))
        else:
            L.append("_no hay intentos con landmarks re-ejecutables_")
    L.append("")
    return "\n".join(L)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("zip")
    ap.add_argument("-o", "--out", default="informe_uso.md")
    ap.add_argument("--rerun", action="store_true", help="re-ejecutar decisiones en Python (requiere onnxruntime y el paquete)")
    ap.add_argument("--replay-dir", help="escribir los landmarks de cada intento como .npy [T,132,4]")
    a = ap.parse_args(argv)
    doc, lms = load(a.zip)
    errs = validate(doc)
    if errs:
        print("AVISO: el registro no valida contra el esquema:\n  " + "\n  ".join(errs[:20]), file=sys.stderr)
    parity = rerun(doc, lms) if a.rerun else None
    Path(a.out).write_text(report(doc, lms, parity, src=Path(a.zip).name))
    if a.replay_dir:
        d = Path(a.replay_dir)
        d.mkdir(parents=True, exist_ok=True)
        for f, x in lms.items():
            np.save(d / (Path(f).stem + ".npy"), x)
    print(f"informe: {a.out} · intentos {len(doc['attempts'])} · errores de esquema {len(errs)}")
    return 0 if not errs else 2


if __name__ == "__main__":
    sys.exit(main())
