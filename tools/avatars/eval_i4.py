#!/usr/bin/env python
"""I4 F5 — ida y vuelta: letras (pose de la biblioteca → 21 puntos → M1) y palabras (clip limpio → landmarks
reconstruidos → M2, frente al clip de origen). Entrada: tools/avatars/out/i4rt (clips.gen.test.ts) o SIGNSEAL_I4RT.
Salida: ida_y_vuelta_i4.{json,md} en docs o en SIGNSEAL_RT_DOCS. Woman y Man comparten esqueleto del contrato: la cinemática que ven M1/M2 es la misma."""
import json
import os
import sys
from pathlib import Path

import numpy as np

SCRIPTS = Path(os.environ.get("ASL_REPO", "/home/seven/asl")) / "scripts"
sys.path.insert(0, str(SCRIPTS))
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1] / "parity")]
from data_root import DATA_ROOT  # noqa: E402
from eval import m2_features  # noqa: E402
import onnxruntime as ort  # noqa: E402
from roundtrip import origen as medido  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
PKG = Path(os.environ.get("SIGNSEAL_MODELS_DIR", DATA_ROOT / "release" / "modelos-v1.0.1"))
RT = Path(os.environ.get("SIGNSEAL_I4RT", ROOT / "tools/avatars/out/i4rt"))
SALIDA = Path(os.environ.get("SIGNSEAL_RT_DOCS", ROOT / "docs"))
man = json.loads((PKG / "manifest.json").read_text())
C1 = man["modelos"]["m1_letras_v4"]["classes"]
W = man["modelos"]["m2_palabras_v4"]["classes"]
s1 = ort.InferenceSession(str(PKG / "modelos" / "m1_letras_v4.onnx"), providers=["CPUExecutionProvider"])
s2 = ort.InferenceSession(str(PKG / "modelos" / "m2_palabras_v4.onnx"), providers=["CPUExecutionProvider"])
lex = {s["sign_id"]: s for s in json.loads((PKG / "datos" / "lexico.json").read_text())["senas"]}
i3 = json.loads((ROOT / "docs/ida_y_vuelta.json").read_text()) if (ROOT / "docs/ida_y_vuelta.json").exists() else {}

letters = []
for e in json.loads((RT / "letters.json").read_text()):
    h = np.asarray(e["avatar"], np.float32)[None]
    p = s1.run(["probs"], {"hand": h, "mirror": np.zeros(1, np.float32)})[0][0]
    top = C1[int(np.argmax(p))].split(":")[1]
    letters.append({"letra": e["letra"], "top1": top, "ok": top == e["letra"], "p": float(p[C1.index(f"LETTER:{e['letra']}")])})
origen = {w["sign_id"]: w for w in json.loads((ROOT / "tools/avatars/out/words/clips_origen.json").read_text())}
words = []
for e in json.loads((RT / "words.json").read_text()):
    sid = e["sign_id"]
    o = origen[sid]
    orig = np.fromfile(ROOT / o["archivo"], dtype=np.float32).reshape(-1, 132, 4)
    av = np.fromfile(RT / "words" / e["file"], dtype=np.float32).reshape(-1, 132, 4)
    tgt = sid if sid in W else lex[sid]["glosa"]
    t = W.index(tgt)
    r = {"pedida": o["pedida"], "glosa": o["glosa"], "sign_id": sid, "sample_id": o["sample_id"], "segmentos": [s["shape"] for s in e["segments"]],
         "espejado": e.get("mirrored"), "contactos_o_penetraciones": e["penetrations"], "frames": e["frames"]}
    for k, X in (("original", orig), ("avatar", av)):
        x, valid = m2_features(X, {"fps": 30, "width": None, "height": None, "source": o["dataset"]}, "right")
        p = s2.run(["probs"], {"features": x, "valid": valid})[0][0]
        order = np.argsort(-p)
        r[k] = {"top1": W[int(order[0])], "rank": int(np.where(order == t)[0][0]) + 1, "p": float(p[t])}
    words.append(r)
o = medido()
res = {"origen": o, "letras_m1_top1": sum(x["ok"] for x in letters), "letras_total": len(letters), "letras": letters,
       "palabras_m2_top1": sum(w["avatar"]["rank"] == 1 for w in words), "palabras_m2_top5": sum(w["avatar"]["rank"] <= 5 for w in words),
       "palabras_original_top1": sum(w["original"]["rank"] == 1 for w in words), "palabras_total": len(words), "palabras": words,
       "nota": "Woman y Man usan el mismo esqueleto del contrato (mismas rotaciones → mismos puntos): el resultado vale para los dos personajes. Las proporciones visuales (cabeza ×1,1, manos ×1,25) son escala de hueso en la web y no cambian lo que se evalúa.",
       "i3_referencia": {"letras": "20/24", "palabras": "92/189 (solver en vivo, otro conjunto)"}}
(SALIDA / "ida_y_vuelta_i4.json").write_text(json.dumps(res, indent=1, ensure_ascii=False))
md = ["# Ida y vuelta I4 (clips limpios → M1 / M2)", "",
      f"Medida el {o['fecha']} en el commit `{o['commit']}` (código de `asl-core` `{o['solver_sha256']}`).", "",
      f"- **Letras (M1, top-1): {res['letras_m1_top1']}/{res['letras_total']}** (I3: 20/24). Pose = biblioteca `handshapes.json` en el brazo canónico de deletreo.",
      f"- **Palabras (M2): top-1 {res['palabras_m2_top1']}/{res['palabras_total']}, top-5 {res['palabras_m2_top5']}/{res['palabras_total']}** (clip de origen: top-1 {res['palabras_original_top1']}/{res['palabras_total']}).",
      f"- {res['nota']}", "", "## Palabras", "",
      "| Pedida | Seña | sample_id | Segmentos de mano | Espejada | Origen: rango M2 | Avatar: rango M2 (top-1) | Contactos/penetraciones (frames) |", "|---|---|---|---|---|---|---|---|"]
for w in words:
    md.append(f"| {w['pedida']} | {w['glosa']} | `{w['sample_id']}` | {' → '.join(w['segmentos'])} | {'sí' if w['espejado'] else 'no'} | {w['original']['rank']} | **{w['avatar']['rank']}** ({w['avatar']['top1']}) | {w['contactos_o_penetraciones']}/{w['frames']} |")
md += ["", "## Letras", "", "| Letra | M1 top-1 | p |", "|---|---|---|"] + [f"| {x['letra']} | {x['top1']}{'' if x['ok'] else ' ✗'} | {x['p']:.2f} |" for x in letters]
(SALIDA / "ida_y_vuelta_i4.md").write_text("\n".join(md) + "\n")
print(res["letras_m1_top1"], res["palabras_m2_top1"], res["palabras_m2_top5"], [(w["glosa"], w["original"]["rank"], w["avatar"]["rank"], w["avatar"]["top1"]) for w in words])
