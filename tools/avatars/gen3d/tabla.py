#!/usr/bin/env python
"""I5 F4: tabla resumen de variantes (docs/tabla_variantes.{md,json}) y casillas de elección (docs/eleccion_personajes.md).
Junta: finish (silueta final, triángulos, GLB), clean (piezas, rotación), logs de generación (herramienta, parámetros,
tiempo, VRAM) y las notas propias 1–5 de tools/avatars/gen3d/notas_i5.json (escritas a mano mirando las láminas)."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
G = ROOT / "tools/avatars/gen"
gen = {}
for f in (G / "logs").glob("*.jsonl"):
    for line in f.read_text().splitlines():
        r = json.loads(line)
        gen[Path(r["archivo"]).stem + "|" + r["herramienta"]] = r
notas = json.loads((ROOT / "tools/avatars/gen3d/notas_i5.json").read_text()) if (ROOT / "tools/avatars/gen3d/notas_i5.json").exists() else {}
rows = []
for who in ("woman", "man"):
    for f in sorted((G / "clean" / who).glob(f"{who}_*.json")):
        j = json.loads(f.read_text())
        tool = "TripoSG" if "_sg_" in f.stem else "TripoSR"
        gens, cleans = [], []
        for p in j["partes"]:
            c = json.loads((G / "clean" / who / f"{p}.json").read_text())
            cleans.append(c)
            gens.append(gen.get(Path(c["malla_origen"]).stem + "|" + tool, {}))
        n = notas.get(j["variante"], {})
        rows.append({
            "variante": j["variante"], "personaje": who, "herramienta": tool, "color": j["color"],
            "tipo": "combinada" if j["combinada"] else cleans[0]["tipo"],
            "origen": [g.get("variante") for g in gens],
            "parametros": [{k: g.get(k) for k in ("semilla", "pasos", "cfg", "octree", "foreground_ratio", "mc_resolucion", "dispositivo") if g.get(k) is not None} for g in gens],
            "silueta_frente_iou": j["silueta"]["front"]["iou"], "silueta_frente_dif_pct": j["silueta"]["front"]["dif_area_pct"],
            "silueta_perfil_iou": j["silueta"]["side"]["iou"], "silueta_perfil_dif_pct": j["silueta"]["side"]["dif_area_pct"],
            "triangulos": j["triangulos"], "triangulos_crudo": [c["triangulos_crudo"] for c in cleans],
            "tiempo_gen_s": round(sum(g.get("tiempo_s") or 0 for g in gens), 1),
            "vram_max_gb": max([g.get("vram_max_gb") or 0 for g in gens]) or None, "glb_mb": round(j["glb_bytes"] / 1e6, 2),
            "nota_cara": n.get("cara"), "nota_pelo": n.get("pelo"), "nota_ropa": n.get("ropa"), "motivo": n.get("motivo", ""),
        })
(ROOT / "docs/tabla_variantes.json").write_text(json.dumps(rows, indent=1, ensure_ascii=False))
L = ["# Tabla de variantes I5", "",
     "Silueta: IoU de la variante frente a la hoja, con la misma escala y en ortográfica, y diferencia de área en % del área de la hoja. En las variantes de cabeza solo cuenta la zona de la cabeza.",
     "Notas 1–5 propias, mirando las láminas: cara, pelo y ropa.",
     "Tiempos en CPU: la GPU estaba ocupada por un proceso ajeno (D-I5-04); por eso la VRAM no aplica.", ""]
for who in ("woman", "man"):
    L += [f"## {'Woman' if who == 'woman' else 'Man'}", "",
          "| Variante | Herramienta | Tipo | Color | Origen | IoU frente | IoU perfil | Dif. frente % | Dif. perfil % | Triángulos | Tiempo gen. (s) | VRAM | GLB MB | Cara | Pelo | Ropa | Motivo |",
          "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for r in rows:
        if r["personaje"] != who:
            continue
        L.append(f"| `{r['variante']}` | {r['herramienta']} | {r['tipo']} | {r['color']} | {', '.join(str(o) for o in r['origen'])} | {r['silueta_frente_iou']:.2f} | {r['silueta_perfil_iou']:.2f} | {r['silueta_frente_dif_pct']} | {r['silueta_perfil_dif_pct']} | {format(r['triangulos'], ',').replace(',', '.')} | {r['tiempo_gen_s']} | {r['vram_max_gb'] or 'CPU'} | {r['glb_mb']} | {r['nota_cara'] or '—'} | {r['nota_pelo'] or '—'} | {r['nota_ropa'] or '—'} | {r['motivo']} |")
    L.append("")
(ROOT / "docs/tabla_variantes.md").write_text("\n".join(L))
E = ["# Elección de personajes (I5)", "",
     "Marca con una **x** la variante que prefieres de cada personaje (o varias, si quieres combinar: por ejemplo, el cuerpo de una y la cabeza de otra).",
     "Láminas en `laminas/` del paquete: `<variante>_1_principal.png`, `_2_cabeza.png`, `_3_espalda.png` y `_4_manos.png`.",
     "Escribe en \"Ajustes\" lo que cambiarías.", ""]
for who in ("woman", "man"):
    E += [f"## {'Woman' if who == 'woman' else 'Man'}", ""]
    for r in rows:
        if r["personaje"] == who:
            E.append(f"- [ ] `{r['variante']}` — {r['herramienta']}, {r['tipo']}, color {r['color']} (IoU frente {r['silueta_frente_iou']:.2f}, perfil {r['silueta_perfil_iou']:.2f})")
    E += ["- [ ] Ninguna: pedir ajustes", "", "Ajustes:", "", ""]
(ROOT / "docs/eleccion_personajes.md").write_text("\n".join(E))
print(len(rows), "variantes")
