#!/usr/bin/env python
"""
Prueba de ida y vuelta (I3): ¿el avatar sigue siendo reconocible por los propios modelos?
- M1: las 24 letras estáticas, mano ASL-HG original frente a la mano del avatar (cinemática directa del rig).
- M2: las 205 plantillas, original frente a la reconstrucción desde el avatar (manos y brazos del rig, cara original).
Entrada: el directorio de packages/asl-core/test/roundtrip.gen.test.ts (SIGNSEAL_RT_OUT). Salida: ida_y_vuelta.json y .md.
Criterio (prompt I3): letras ≥ 22/24 en top-1 y ninguna peor que la original; palabras ≥ 90 % del top-1 original.
"""
import argparse
import json
import hashlib
import os
import subprocess
import sys
from datetime import date
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts"
sys.path.insert(0, str(SCRIPTS))
sys.path.insert(0, str(ROOT / "tools" / "parity"))
from data_root import DATA_ROOT  # noqa: E402

PKG = Path(os.environ.get("SIGNSEAL_MODELS_DIR", DATA_ROOT / "release" / "modelos-v1.0.1"))


def origen():
    """Fecha, commit y hash de lo que se midió: sin esto no se sabe cuándo vence una cifra (H6)."""
    def git(*x):
        return subprocess.run(["git", *x], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
    solver = ["packages/asl-core/src"]
    h = hashlib.sha256()
    for f in sorted((ROOT / solver[0]).rglob("*.ts")):
        h.update(f.relative_to(ROOT).as_posix().encode() + b"\0" + f.read_bytes())
    return {"fecha": date.today().isoformat(), "commit": git("rev-parse", "--short", "HEAD") + ("+cambios" if git("status", "--porcelain", "--", *solver) else ""),
            "solver_sha256": h.hexdigest()[:12],
            "modelos": {m: hashlib.sha256((PKG / "modelos" / f"{m}.onnx").read_bytes()).hexdigest()[:12] for m in ("m1_letras_v4", "m2_palabras_v4")}}


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("rt_dir")
    ap.add_argument("--out", default=str(ROOT / "docs" / "ida_y_vuelta"))
    ap.add_argument("--variante", default="con las proporciones propias del avatar")
    a = ap.parse_args(argv)
    import onnxruntime as ort
    from eval import m2_features
    rt = Path(a.rt_dir)
    man = json.loads((PKG / "manifest.json").read_text())
    L = man["modelos"]["m1_letras_v4"]["classes"]
    W = man["modelos"]["m2_palabras_v4"]["classes"]
    s1 = ort.InferenceSession(str(PKG / "modelos" / "m1_letras_v4.onnx"), providers=["CPUExecutionProvider"])
    s2 = ort.InferenceSession(str(PKG / "modelos" / "m2_palabras_v4.onnx"), providers=["CPUExecutionProvider"])

    # ---------------- M1
    letters = json.loads((rt / "letters.json").read_text())
    lrows = []
    for e in letters:
        cls = "LETTER:" + e["letra"]
        if cls not in L:
            continue
        r = {"letra": e["letra"]}
        for k in ("original", "avatar"):
            H = np.asarray(e[k], np.float32)[None]
            p = s1.run(["probs"], {"hand": H, "mirror": np.zeros(1, np.float32)})[0][0]
            order = np.argsort(-p)
            r[k] = {"top1": L[int(order[0])].split(":")[-1], "rank": int(np.where(order == L.index(cls))[0][0]) + 1,
                    "p_target": float(p[L.index(cls)])}
        r["empeora"] = r["avatar"]["rank"] > r["original"]["rank"]
        lrows.append(r)
    n_or = sum(r["original"]["top1"] == r["letra"] for r in lrows)
    n_av = sum(r["avatar"]["top1"] == r["letra"] for r in lrows)

    # ---------------- M2
    lex = {s["sign_id"]: s for s in json.loads((PKG / "datos" / "lexico.json").read_text())["senas"]}
    words = json.loads((rt / "words.json").read_text())
    idx = {e["sign_id"]: e for e in json.loads((PKG / "datos" / "plantillas_index.json").read_text())}
    v = {"fps": 30, "width": None, "height": None, "source": "asl_signs"}
    wrows = []
    for e in words:
        sid = e["sign_id"]
        orig = np.fromfile(PKG / "datos" / idx[sid]["archivo"], dtype=np.float16).astype(np.float32).reshape(-1, 132, 4)
        av = np.fromfile(rt / "words" / e["file"], dtype=np.float32).reshape(-1, 132, 4)
        tgt = sid if sid in W else lex.get(sid, {}).get("glosa")
        t = W.index(tgt) if tgt in W else -1
        r = {"sign_id": sid, "glosa": lex.get(sid, {}).get("glosa"), "en_m2": t >= 0}
        for k, X in (("original", orig), ("avatar", av)):
            x, valid = m2_features(X, v, "right")
            p = s2.run(["probs"], {"features": x, "valid": valid})[0][0]
            order = np.argsort(-p)
            r[k] = {"top1": W[int(order[0])], "ok": t >= 0 and int(order[0]) == t,
                    "rank": int(np.where(order == t)[0][0]) + 1 if t >= 0 else None}
        r["empeora"] = r["en_m2"] and r["original"]["ok"] and not r["avatar"]["ok"]
        wrows.append(r)
    valid_w = [r for r in wrows if r["en_m2"]]
    w_or = sum(r["original"]["ok"] for r in valid_w)
    w_av = sum(r["avatar"]["ok"] for r in valid_w)
    o = origen()
    res = {
        "origen": {**o, "variante": a.variante},
        "letras": {"n": len(lrows), "top1_original": n_or, "top1_avatar": n_av,
                   "criterio": "avatar ≥ 22/24 y ninguna con peor rango que la original",
                   "cumple": n_av >= 22 and not any(r["empeora"] for r in lrows), "filas": lrows},
        "palabras": {"n": len(valid_w), "top1_original": w_or, "top1_avatar": w_av,
                     "ratio": (w_av / w_or) if w_or else None, "criterio": "avatar ≥ 90 % del top-1 original",
                     "cumple": bool(w_or) and w_av >= 0.9 * w_or,
                     "empeoran": [r["glosa"] for r in valid_w if r["empeora"]],
                     "mejoran": [r["glosa"] for r in valid_w if r["avatar"]["ok"] and not r["original"]["ok"]], "filas": wrows},
    }
    out = Path(a.out)
    out.with_suffix(".json").write_text(json.dumps(res, indent=1, ensure_ascii=False))
    md = ["# Prueba de ida y vuelta (I3)", "",
          f"Medida el {o['fecha']} en el commit `{o['commit']}`, {a.variante}. Código de `asl-core` `{o['solver_sha256']}` · M1 `{o['modelos']['m1_letras_v4']}` · "
          f"M2 `{o['modelos']['m2_palabras_v4']}`.", "",
          "Mide el solver en vivo sobre las plantillas del diccionario. No es lo que se ve en Words ni en Spelling, que usan clips de video: eso está en",
          "`audit/fidelidad_medida.json` (señal S4). Es una alarma de regresión, no una prueba de que la seña sea correcta.", "",
          "Se reconstruyen los landmarks desde el avatar y se pasan por los propios modelos, sin cambiar los pesos.",
          "",
          "- **M1:** las 24 letras de ASL-HG; se compara la mano original con la mano del avatar.",
          "- **M2:** las 205 plantillas; manos y brazos salen del rig, cabeza y cara son las originales (D-I3-03).",
          "",
          f"## Letras (M1): original {n_or}/{len(lrows)} · avatar **{n_av}/{len(lrows)}** · criterio "
          f"{'**cumple**' if res['letras']['cumple'] else '**no cumple**'}", "",
          "| Letra | Original top-1 (rango) | Avatar top-1 (rango) | ¿Empeora? |", "|---|---|---|---|"]
    md += [f"| {r['letra']} | {r['original']['top1']} ({r['original']['rank']}) | {r['avatar']['top1']} ({r['avatar']['rank']}) | "
           f"{'sí' if r['empeora'] else ''} |" for r in lrows]
    md += ["", f"## Palabras (M2): original {w_or}/{len(valid_w)} · avatar **{w_av}/{len(valid_w)}** "
           f"({100 * (res['palabras']['ratio'] or 0):.1f} % del original) · criterio "
           f"{'**cumple**' if res['palabras']['cumple'] else '**no cumple**'}", "",
           f"Empeoran ({len(res['palabras']['empeoran'])}): {', '.join(res['palabras']['empeoran']) or '—'}", "",
           f"Mejoran ({len(res['palabras']['mejoran'])}): {', '.join(res['palabras']['mejoran']) or '—'}", "",
           f"La lista completa por seña está en `{out.name}.json`."]
    out.with_suffix(".md").write_text("\n".join(md) + "\n")
    print(f"letras original {n_or}/{len(lrows)} avatar {n_av}/{len(lrows)}; palabras original {w_or}/{len(valid_w)} avatar {w_av}/{len(valid_w)}")


if __name__ == "__main__":
    main()
