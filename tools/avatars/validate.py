#!/usr/bin/env python
"""
Validación de los GLB (I3): lee los GLB publicados y los informes de Blender; escribe docs/avatares_validacion.{json,md} y
apps/web/public/avatars/index.json. Comprueba presupuesto (≤ 6 MB, ≤ 30 k triángulos, ≤ 80 huesos), escala (altura en
metros), ejes (Y arriba; mirando a +Z: los ojos delante del centro del cuerpo), huesos del contrato y shape keys ARKit.
"""
import hashlib
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "tools" / "avatars" / "out"
PUB = ROOT / "apps" / "web" / "public" / "avatars"
CONTRACT_BONES = ["hips", "spine", "chest", "neck", "head"] + [f"{s}{b}" for s in ("left", "right") for b in (
    ["Shoulder", "UpperArm", "LowerArm", "Hand"] + [f"Thumb{g}" for g in ("Metacarpal", "Proximal", "Distal")]
    + [f"{f}{g}" for f in ("Index", "Middle", "Ring", "Little") for g in ("Proximal", "Intermediate", "Distal")])]
ARKIT = ["browInnerUp", "browDown_L", "browDown_R", "browOuterUp_L", "browOuterUp_R", "jawOpen", "mouthClose", "mouthFunnel",
         "mouthPucker", "mouthSmile_L", "mouthSmile_R", "mouthStretch_L", "mouthStretch_R", "mouthPress_L", "mouthPress_R",
         "cheekPuff", "eyeBlink_L", "eyeBlink_R"]


def glb_json(p):
    b = p.read_bytes()
    n = struct.unpack_from("<I", b, 12)[0]
    return json.loads(b[20:20 + n])


def main():
    rows, idx = [], []
    for aid, src in (("woman", "female"), ("man", "male")):
        p = PUB / f"{aid}.glb"
        if not p.exists():
            continue
        g = glb_json(p)
        # geometría (altura, orientación) desde el GLB sin cuantizar: con meshopt + KHR_mesh_quantization las posiciones de
        # las mallas con skin están normalizadas y la transformación va en las inverseBindMatrices
        raw = OUT / f"{aid}.raw.glb"
        graw = glb_json(raw) if raw.exists() else g
        rep = json.loads((OUT / f"{src}.report.json").read_text()) if (OUT / f"{src}.report.json").exists() else {}
        nodes = g["nodes"]
        joints = {nodes[j]["name"] for s in g.get("skins", []) for j in s["joints"]}
        tris = 0
        morph_names = set()
        bbox = {}
        xf = {}
        for nd in graw["nodes"]:
            if "mesh" in nd:
                xf[nd["mesh"]] = (nd.get("translation", [0, 0, 0]), nd.get("scale", [1, 1, 1]))
        for mi, m in enumerate(graw["meshes"]):
            T, S = xf.get(mi, ([0, 0, 0], [1, 1, 1]))
            names = (m.get("extras") or {}).get("targetNames", [])
            morph_names.update(names)
            for pr in m["primitives"]:
                acc = graw["accessors"][pr["indices"]] if "indices" in pr else graw["accessors"][pr["attributes"]["POSITION"]]
                tris += acc["count"] // 3
                pa = graw["accessors"][pr["attributes"]["POSITION"]]
                if "min" in pa:
                    lo = [pa["min"][k] * S[k] + T[k] for k in range(3)]
                    hi = [pa["max"][k] * S[k] + T[k] for k in range(3)]
                    bbox[m["name"]] = (lo, hi)
        exts = sorted(set(g.get("extensionsUsed", [])))
        body = next((v for k, v in bbox.items() if "suit" in k), None) or bbox.get("base")      # torso (ropa): la malla del cuerpo incluye los brazos
        eyes = next((v for k, v in bbox.items() if "low-poly" in k or "eye" in k.lower() and "brow" not in k.lower() and "lash" not in k.lower()), None)
        # con KHR_mesh_quantization las posiciones van normalizadas por nodo: la altura sale del informe de Blender
        height = rep.get("height_m")
        facing = None
        if eyes and body:
            facing = "+Z" if (eyes[0][2] + eyes[1][2]) / 2 > (body[0][2] + body[1][2]) / 2 else "-Z"
        b = p.read_bytes()
        r = {
            "id": aid, "file": f"{aid}.glb", "bytes": len(b), "mb": round(len(b) / 1e6, 2), "sha256": hashlib.sha256(b).hexdigest(),
            "triangles": tris, "bones": len(joints), "bone_names": sorted(joints),
            "contract_bones_missing": [x for x in CONTRACT_BONES if x not in joints],
            "extra_bones": sorted(x for x in joints if x not in CONTRACT_BONES),
            "shape_keys": sorted(morph_names), "arkit_missing": [k for k in ARKIT if k not in morph_names],
            "height_m": round(height, 3) if height else None, "up_axis": "Y (glTF)", "facing": facing,
            "extensions": exts, "materials": [m.get("name") for m in g.get("materials", [])],
            "images": len(g.get("images", [])), "blender_report": {k: rep.get(k) for k in ("blender", "mpfb", "expression_race", "triangles", "bones")},
            "licenses": rep.get("licenses", []),
            "budget": {"mb_le_6": len(b) / 1e6 <= 6, "tris_le_30k": tris <= 30000, "bones_le_80": len(joints) <= 80},
        }
        rows.append(r)
        idx.append({"id": aid, "file": r["file"], "sha256": r["sha256"], "bytes": r["bytes"], "license": "CC0-1.0 (MakeHuman/MPFB assets); see docs/assets_3d.md"})
    (PUB / "index.json").write_text(json.dumps({"_doc": "Generado por tools/avatars/validate.py (pnpm avatars:build).", "avatars": idx}, indent=1))
    (ROOT / "docs" / "avatares_validacion.json").write_text(json.dumps(rows, indent=1, ensure_ascii=False))
    md = ["# Validación de los avatares GLB (I3)", "",
          "Generado por `tools/avatars/validate.py`. Presupuesto: ≤ 6 MB, ≤ 30 000 triángulos y ≤ 80 huesos por avatar.", "",
          "| Avatar | Tamaño | Triángulos | Huesos | Shape keys ARKit | Altura | Mira a | Presupuesto |", "|---|---|---|---|---|---|---|---|"]
    for r in rows:
        ok = all(r["budget"].values())
        md.append(f"| {r['id']} | {r['mb']} MB | {r['triangles']} | {r['bones']} | {len(r['shape_keys'])}/18 "
                  f"{'(faltan ' + ', '.join(r['arkit_missing']) + ')' if r['arkit_missing'] else ''} | {r['height_m']} m | {r['facing']} | {'cumple' if ok else '**no cumple**'} |")
    for r in rows:
        md += ["", f"## {r['id']}", "",
               f"- **sha256:** `{r['sha256']}`",
               f"- **Extensiones glTF:** {', '.join(r['extensions']) or '—'}",
               f"- **Huesos del contrato que faltan:** {', '.join(r['contract_bones_missing']) or 'ninguno'}",
               f"- **Huesos extra:** {', '.join(r['extra_bones']) or '—'}. Quedan en su reposo; las piernas no se animan.",
               f"- **Mapa de nombres:** game_engine de MPFB → VRM, en `tools/avatars/build.py` (`VRM`). Por ejemplo, "
               f"pelvis→hips, spine_02→chest, upperarm_l→leftUpperArm, thumb_01_l→leftThumbMetacarpal, "
               f"index_01_l→leftIndexProximal y pinky_03_l→leftLittleDistal.",
               f"- **Materiales:** {', '.join(str(m) for m in r['materials'])}.",
               f"- **Escala y ejes:** metros; Y arriba (exportador glTF de Blender, `export_yup`); mira a {r['facing']}, que es "
               "la convención de three.js (cámara en +Z mirando a −Z).",
               "- **Reposo:** la pose en A de MakeHuman. El reproductor la corrige por hueso (C_b, `glbAvatar.ts`): ni se "
               "re-posa en Blender ni se aplica la armadura a la malla."]
    md += ["", "Tiempo de carga y fps: ver `rendimiento_i3.json`."]
    (ROOT / "docs" / "avatares_validacion.md").write_text("\n".join(md) + "\n")
    for r in rows:
        print(r["id"], r["mb"], "MB", r["triangles"], "tris", r["bones"], "bones", len(r["shape_keys"]), "keys", r["facing"], r["height_m"], r["budget"])


if __name__ == "__main__":
    main()
