#!/usr/bin/env python
"""I4 F2: arma tools/avatars/handshapes.json (letras ajustadas con M1 + configuraciones con nombre) y docs/handshapes.md.
Uso: make_handshapes.py <letters_fit.json>"""
import copy, json, sys
import numpy as np
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
fit = json.loads(Path(sys.argv[1]).read_text())
L = fit["letters"]
S = lambda k: copy.deepcopy(L[k]["shape"])
FI = ["Index", "Middle", "Ring", "Little"]
def mk(fingers, thumb): return {"fingers": fingers, "thumb": thumb}
fist = S("S")["fingers"]
thumb_out = S("L")["thumb"]
TOG = {"Index": -6, "Middle": 0, "Ring": 6, "Little": 12}      # dedos juntos (abducción + = hacia el pulgar)
SPR = {"Index": 12, "Middle": 0, "Ring": -8, "Little": -18}    # dedos separados
def fin(flex, abd, pip, dip): return {f: [flex, abd[f], pip, dip] for f in FI}
T_OUT, T_SIDE, T_ACROSS = [5, 35, 0, 5, 0], [0, -12, 0, 0, 0], [30, -35, 0, 20, 20]
# I4 (corrección): las formas con nombre son priors anatómicos escritos a mano; antes salían de letras ajustadas desde
# datos (p. ej. la B ajustada tenía los dedos doblados) y al reemplazar los dedos de las palabras M2 dejaba de reconocerlas
named = {
  "5": (mk(fin(0, SPR, 0, 0), T_OUT), "Mano abierta, dedos separados, pulgar afuera"),
  "flat-O": (mk(fin(50, TOG, 30, 10), [35, -25, 0, 20, 10]), "Yemas juntas tocando el pulgar, dedos rectos (O plana)"),
  "bent-5": (mk(fin(60, SPR, 0, 0), T_OUT), "5 con los nudillos doblados ~60°, dedos rectos"),
  "claw-5": (mk(fin(10, SPR, 75, 55), [10, 25, 0, 30, 30]), "5 con los dedos en garra"),
  "1": (mk({"Index": [0, 0, 0, 0], **{f: fist[f] for f in ["Middle", "Ring", "Little"]}}, [30, -25, 0, 20, 20]), "Índice extendido, resto en puño con el pulgar sobre el medio"),
  "V": (S("V"), "= letra V"),
  "3": (mk({**S("V")["fingers"]}, T_OUT), "V con el pulgar extendido"),
  "X": (S("X"), "= letra X (índice en gancho)"),
  "open-B": (mk(fin(0, TOG, 0, 0), T_SIDE), "Dedos rectos y juntos, pulgar al costado del índice"),
  "bent-B": (mk(fin(80, TOG, 0, 0), T_ACROSS), "B doblada en los nudillos (~80°)"),
  "flat-B": (mk(fin(0, TOG, 0, 0), T_ACROSS), "Dedos rectos y juntos, pulgar cruzado sobre la palma (B)"),
  "C": (S("C"), "= letra C"),
  "O": (S("O"), "= letra O"),
  "baby-O": (mk({"Index": S("O")["fingers"]["Index"], **{f: fist[f] for f in ["Middle", "Ring", "Little"]}}, S("O")["thumb"]), "Índice y pulgar en pinza, resto cerrado"),
  "Y": (S("Y"), "= letra Y"),
  "open-H": (mk({"Index": [0, -3, 0, 0], "Middle": [0, 3, 0, 0], "Ring": fist["Ring"], "Little": fist["Little"]}, T_OUT), "Índice y medio extendidos juntos, pulgar afuera (NO, apertura)"),
  "closed-H": (mk({"Index": [50, -3, 30, 12], "Middle": [50, 3, 30, 12], "Ring": fist["Ring"], "Little": fist["Little"]}, [30, -20, 0, 20, 10]), "Índice y medio cerrados sobre el pulgar (NO, cierre)"),
  "ILY": (mk({**S("Y")["fingers"], "Index": [0, 0, 0, 0]}, T_OUT), "Y con el índice extendido (I love you)"),
}
LIMF = [[-20, 95], [-25, 25], [-5, 110], [-5, 90]]; LIMT = [[-40, 75], [-45, 60], [-60, 60], [-20, 80], [-25, 90]]
def clampshape(sh):
    for f in FI: sh["fingers"][f] = [max(LIMF[i][0], min(LIMF[i][1], a)) for i, a in enumerate(sh["fingers"][f])]
    sh["thumb"] = [max(LIMT[i][0], min(LIMT[i][1], a)) for i, a in enumerate(sh["thumb"])]
    return sh
for k in L: clampshape(L[k]["shape"])
for k in named: clampshape(named[k][0])
# P y Q apuntan hacia abajo (K y G giradas): se inclinan 50° hacia abajo; M1 las sigue reconociendo (P 0,88, Q 0,95)
def pitch_down(o, deg):
    f, pa = np.array(o["fingers"]), np.array(o["palm"])
    ax = np.cross(f, [0, -1, 0]); ax /= np.linalg.norm(ax)
    t = np.radians(deg)
    R = lambda v: v * np.cos(t) + np.cross(ax, v) * np.sin(t) + ax * np.dot(ax, v) * (1 - np.cos(t))  # noqa: E731
    return {"fingers": [round(float(x), 3) for x in R(f)], "palm": [round(float(x), 3) for x in R(pa)]}
for k, d in (("P", 50), ("Q", 50)):
    L[k]["orient"] = pitch_down(L[k]["orient"], d)
    L[k]["orient_note"] = f"inclinada {d}° hacia abajo respecto del ajuste (orientación ASL)"
out = {"_doc": "I4 F2. Ángulos en grados. Dedos: [flexión MCP, abducción, flexión PIP, flexión DIP]; pulgar: [flexión CMC, abducción CMC, giro, flexión MCP, flexión IP]. Convención: packages/asl-core/src/rig/handshape.ts. 'orient' (solo letras): dirección de los dedos y normal de la palma en el espacio del avatar (+Z cámara, +Y arriba).",
       "letters": {k: L[k] for k in sorted(L)}, "shapes": {k: {"shape": v[0], "desc": v[1]} for k, v in named.items()}}
for k in out["letters"]: out["shapes"].setdefault(k, {"shape": out["letters"][k]["shape"], "desc": f"= letra {k}"})
(ROOT / "tools/avatars/handshapes.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
rep = {r["letra"]: r for r in fit["report"]}
md = ["# Biblioteca de configuraciones de mano (I4, F2)", "",
      "Archivo: `tools/avatars/handshapes.json`. Código: `packages/asl-core/src/rig/handshape.ts` (`applyHandshape`).",
      "Ángulos en grados. **Dedos**: `[flexión MCP, abducción, flexión PIP, flexión DIP]` (flexión positiva = hacia la palma).",
      "**Pulgar**: `[flexión CMC, abducción CMC, giro (oposición), flexión MCP, flexión IP]`.", "",
      "## Letras (24 estáticas, ajustadas contra M1)", "",
      "Inicio: prior escrito a mano (A, S, T, M, N, E: `tools/avatars/handshape_priors.json`) o ángulos del solver de I3 sobre la mano ASL-HG; luego búsqueda por coordenadas que maximiza p(letra) de M1 con regularización (±20°/±30° del inicio), límites anatómicos y penalización de interpenetración (cápsulas de 7,5 mm).", "",
      "| Letra | Inicio | Antes: top-1 (p) | Después: top-1 (p) | Contactos dedo-dedo | Índice | Medio | Anular | Meñique | Pulgar |", "|---|---|---|---|---|---|---|---|---|---|"]
for k in sorted(L):
    r = rep[k]; s = L[k]["shape"]
    md.append(f"| {k} | {r['init']} | {r['antes']['top1']} ({r['antes']['p']:.2f}) | **{r['despues']['top1']}** ({r['despues']['p']:.2f}) | {r['despues']['col']} | {s['fingers']['Index']} | {s['fingers']['Middle']} | {s['fingers']['Ring']} | {s['fingers']['Little']} | {s['thumb']} |")
md += ["", "J y Z (con movimiento) usan I y 1 (índice) más una trayectoria: ver `tools/avatars/clips.ts`.", "",
       "## Configuraciones con nombre", "", "| Nombre | Descripción | Dedos (I, M, A, Me) | Pulgar |", "|---|---|---|---|"]
for k, v in named.items():
    s = v[0]; md.append(f"| {k} | {v[1]} | {s['fingers']['Index']} {s['fingers']['Middle']} {s['fingers']['Ring']} {s['fingers']['Little']} | {s['thumb']} |")
md += ["", "**Aviso**: el ajuste maximiza lo que M1 reconoce; que la mano *se vea* bien lo decide la revisión visual (capturas `c_manos_*`). Las letras de puño partieron de priors anatómicos para que el ajuste no invente formas raras."]
(ROOT / "docs/handshapes.md").write_text("\n".join(md) + "\n")
print(len(out["letters"]), "letras,", len(out["shapes"]), "configuraciones")
