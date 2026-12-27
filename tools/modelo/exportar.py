#!/usr/bin/env python
"""
N10 (D-PN-21): lleva corridas de `entrenar.py` a ONNX, con el mismo grafo, nombres y opset que M2, y escribe la ficha. No usa la tarjeta gráfica (~20 s por modelo).
  /home/seven/asl/.venv/bin/python tools/modelo/exportar.py control                    el M2 de v4 exportado aquí contra el ONNX de la release: tienen que dar lo mismo
  /home/seven/asl/.venv/bin/python tools/modelo/exportar.py candidato <experimento>    semilla 0 en modelos-candidatos/m2_n10/ y las otras dos en m2_n10/semillas/
Nunca escribe en `release/`.
"""
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

os.environ["CUDA_VISIBLE_DEVICES"] = ""
import numpy as np  # noqa: E402
import onnxruntime as ort  # noqa: E402
import torch  # noqa: E402

import datos  # noqa: E402
import tarea as T  # noqa: E402

sys.path.insert(0, str(T.REPO / "scripts/eval"))
from canonical import fit_temperature  # noqa: E402
from export_v3 import SeqFull  # noqa: E402

DEST = T.SALIDA / "m2_n10"
ENTRENADAS = T.SALIDA / "entrenamiento/n10"
AUX = ("handshape", "location", "movement", "sign_type")
sha = lambda f: hashlib.sha256(Path(f).read_bytes()).hexdigest()                              # noqa: E731


def red(pesos):
    cfg, aux = T.base(), T.U.lexicon_aux(T.CLASES[:-1])
    m = T.U.build_model(cfg, len(T.CLASES), {k: (v[0][:len(T.CLASES) - 1], v[1]) for k, v in aux.items()})
    m.load_state_dict(torch.load(pesos, map_location="cpu", weights_only=False)["model"])
    return m.float().eval()


def entradas(n=None):
    """Lo que la app le dio al modelo en la mitad que elige, a 15 cuadros por segundo: (x, valid, y)."""
    fr, d = T.lecturas("elige", ("15",))["15"]
    d = d[d.length > 0]
    d = d if n is None else d.sample(n, random_state=0)
    x, v = np.full((len(d), 96, 174, 3), np.nan, np.float32), np.zeros((len(d), 96), bool)
    for i, (s, k) in enumerate(zip(d.start, d.length)):
        x[i, :k], v[i, :k] = fr[s:s + k], True
    return x, v, d.y.to_numpy()


def exportar(m, temp, destino):
    aux = [k for k in AUX if k in m.aux]
    full = SeqFull(m, temp, True, False, aux, m.type_head is not None).eval()
    x, v, y = entradas(1000)
    tx, tv = torch.from_numpy(x), torch.from_numpy(v)
    sal = ["probs", "emb"] + [f"aux_{k}" for k in aux] + (["type"] if full.has_type else [])
    destino.parent.mkdir(parents=True, exist_ok=True)
    torch.onnx.export(full, (tx[:2], tv[:2]), str(destino), input_names=["features", "valid"], output_names=sal,
                      dynamic_axes={k: {0: "n"} for k in ["features", "valid", *sal]}, opset_version=17, dynamo=False)
    with torch.no_grad():
        a = torch.cat([full(tx[i:i + 100], tv[i:i + 100])[0] for i in range(0, len(x), 100)]).numpy()
    b = probs(destino, x, v)
    return {"intentos": len(x), "diferencia_maxima": float(np.abs(a - b).max()), "misma_sena": float((a.argmax(1) == b.argmax(1)).mean()), "acierto": float((b.argmax(1) == y).mean())}


def probs(onnx, x, v):
    s = ort.InferenceSession(str(onnx), providers=["CPUExecutionProvider"])
    return np.concatenate([s.run(["probs"], {"features": x[i:i + 100], "valid": v[i:i + 100]})[0] for i in range(0, len(x), 100)])


def control():
    m2 = datos.M2
    f = Path("/tmp/n10_control_m2.onnx")
    p = exportar(red(T.D / "experiments/v4/f3_tres/m2_v4_s0/best.pt"), m2["temperature"], f)
    x, v, y = entradas(1000)
    a, b = probs(f, x, v), probs(datos.PKG / m2["file"], x, v)
    print("PyTorch contra ONNX:", p)
    print(f"contra el de la release: diferencia máxima {np.abs(a - b).max():.1e}, misma seña en {(a.argmax(1) == b.argmax(1)).sum()} de {len(a)}, tamaño {f.stat().st_size} y {m2['bytes']}")
    f.unlink()


def temperatura(m):
    x, v, y = entradas()
    full = SeqFull(m, 1., True, False, [], False).eval()
    with torch.no_grad():
        p = torch.cat([full(torch.from_numpy(x[i:i + 256]), torch.from_numpy(v[i:i + 256]))[0] for i in range(0, len(x), 256)]).numpy()
    return float(fit_temperature([np.log(np.maximum(p, 1e-30))], [y]))


def candidato(exp):
    git = subprocess.run(["git", "-C", str(Path(__file__).parent), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()
    fichas = {}
    for s in (0, 1, 2):
        d = ENTRENADAS / f"{exp}_s{s}"
        m, cfg = red(d / "best.pt"), json.loads((d / "config.json").read_text())
        t = temperatura(m)
        f = DEST / ("" if s == 0 else "semillas") / f"m2_n10_{exp}_s{s}.onnx"
        p = exportar(m, t, f)
        r = json.loads((d / "summary.json").read_text())
        fichas[s] = {"archivo": f.name, "sha256": sha(f), "bytes": f.stat().st_size, "semilla": s, "temperatura": t, "pesos_sha256": sha(d / "best.pt"),
                     "epoca": r.get("best_epoch", r.get("best_ep")), "paridad_pytorch_onnx": p}
        print(s, fichas[s], flush=True)
    info = json.loads((datos.CACHE / "base/info.json").read_text())
    ficha = {
        "nombre": f"m2_n10_{exp}_s0", "estado": "candidato: no está activo ni forma parte de la release", "tarea": "205 señas del vocabulario semilla + nada; las mismas clases y el mismo orden que m2_palabras_v4",
        "onnx": fichas[0], "otras_semillas": [fichas[1], fichas[2]], "por_que_la_semilla_0": "fijada en D-PN-21 antes de entrenar; no es la mejor de las tres",
        "red": {"parametros": sum(q.numel() for q in m.parameters()), "igual_a": "m2_palabras_v4 (misma red, entrada, salidas y opset 17)"},
        "receta": {"base": "configs/v4/f3_tres.yaml, m2_v4", "cambio": exp, "configuracion": {k: v for k, v in cfg.items() if k not in ("task", "hardware")}, "datos_sha256": cfg["task"]["cache"], "epoca_elegida_por": "acierto por el camino de la app a 15 cuadros por segundo, mitad que elige"},
        "datos": {"entrenamiento": "asl-signs (Google Isolated Sign Language Recognition), partición train", "intentos": info["particiones"]["train"], "personas": info["personas"]["train"],
                  "elige": "asl-signs val: 2 personas", "comprueba": "asl-signs val: otras 2 personas", "personas_compartidas": 0},
        "licencias": ["asl-signs: CC BY 4.0 según la copia local, sin confirmar en Kaggle (pn/PENDIENTES.md)", "ASL-LEX 2.0: CC BY-NC 4.0 (etiquetas de las cabezas auxiliares)"], "licencia": "CC BY-NC 4.0", "comercial": False,
        "codigo": {"repositorio": "signseal, tools/modelo/", "commit": git}, "criterios": "docs/audit/DECISION_LOG.md, D-PN-21; resultados en docs/audit/08_PALABRAS.md",
    }
    (DEST / "ficha.json").write_text(json.dumps(ficha, indent=1, ensure_ascii=False) + "\n")
    print(DEST / "ficha.json")


if __name__ == "__main__":
    control() if sys.argv[1] == "control" else candidato(sys.argv[2])
