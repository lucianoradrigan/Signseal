#!/usr/bin/env python
"""I5 F3: orquestador. Limpia todas las mallas crudas (clean.py), elige las 2 mejores por silueta
(personaje × herramienta × cuerpo/cabeza; criterio = media del IoU frente y perfil), proyecta colores (project.py) y
arma las variantes (finish.py): proyectada; color propio (TripoSR); combinada (mejor cuerpo + mejor cabeza).
Idempotente: no rehace lo que ya existe. Uso: process.py [--only woman|man] [--tool triposg|triposr]"""
import argparse
import json
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
G = ROOT / "tools/avatars/gen"
BL = [str(Path.home() / ".local/blender/blender-4.5.18-linux-x64/blender"), "-b", "--factory-startup", "--python"]
ENV = dict(os.environ, BLENDER_USER_RESOURCES=str(Path.home() / ".local/blender/user"))
PY = "/home/seven/asl/.venv/bin/python"
SH = {"triposg": "sg", "triposr": "sr"}
ap = argparse.ArgumentParser()
ap.add_argument("--only")
ap.add_argument("--tool")
A = ap.parse_args()


def run(cmd):
    r = subprocess.run(cmd, env=ENV, capture_output=True, text=True)
    if r.returncode != 0 or "Traceback" in r.stdout + r.stderr:
        print("ERROR", " ".join(cmd[:8]), (r.stdout + r.stderr)[-1500:], flush=True)
        return False
    return True


def score(j):
    return (j["silueta"]["front"]["iou"] + j["silueta"]["side"]["iou"]) / 2


for who in ("woman", "man"):
    if A.only and who != A.only:
        continue
    cdir = G / "clean" / who
    cdir.mkdir(parents=True, exist_ok=True)
    for tool in ("triposg", "triposr"):
        if A.tool and tool != A.tool:
            continue
        raws = sorted((G / "raw" / who / tool).glob("*.glb"), key=lambda r: "_head_" in r.stem)   # cuerpos primero
        best = {}
        rf = G / "clean" / f"rot_{tool}.json"      # convención de ejes de la herramienta (fija): la da el primer cuerpo
        rot = json.loads(rf.read_text()) if rf.exists() else None
        for raw in raws:
            kind = "head" if "_head_" in raw.stem else "body"
            base = cdir / f"{SH[tool]}_{raw.stem.replace(who + '_', '')}"
            if not Path(str(base) + ".json").exists():
                print("clean", base.name, flush=True)
                cmd = BL + [str(ROOT / "tools/avatars/gen3d/clean.py"), "--", "--mesh", str(raw), "--who", who, "--kind", kind, "--out", str(base)]
                if tool == "triposr":
                    cmd.append("--keep-color")
                if rot is not None:   # misma convención de ejes para todas las mallas de la herramienta
                    cmd += ["--rot", json.dumps(rot)]
                if not run(cmd):
                    continue
            j = json.loads(Path(str(base) + ".json").read_text())
            if kind == "body" and rot is None:
                rot = j["rotacion"]
                rf.write_text(json.dumps(rot))
            best.setdefault(kind, []).append((score(j), base))
        sel = {}
        for kind, lst in best.items():
            lst.sort(reverse=True)
            sel[kind] = [b for _, b in lst[:2]]
            print(who, tool, kind, "ranking", [(round(s, 3), b.name) for s, b in lst], flush=True)
            for b in sel[kind]:
                if not Path(str(b) + "_tex.png").exists():
                    run([PY, str(ROOT / "tools/avatars/gen3d/project.py"), str(b)])
                variants = [("proj", "")] + ([("own", ":own")] if tool == "triposr" else [])
                for tag, t in variants:
                    name = f"{who}_{b.name}_{tag}"
                    if not (cdir / f"{name}.json").exists():
                        print("finish", name, flush=True)
                        run(BL + [str(ROOT / "tools/avatars/gen3d/finish.py"), "--", "--name", name, "--out", str(cdir), "--who", who, "--part", str(b) + t])
        if "body" in sel and "head" in sel:
            b, h = sel["body"][0], sel["head"][0]
            name = f"{who}_{SH[tool]}_combinada_proj"
            if not (cdir / f"{name}.json").exists():
                print("finish", name, flush=True)
                run(BL + [str(ROOT / "tools/avatars/gen3d/finish.py"), "--", "--name", name, "--out", str(cdir), "--who", who, "--neck", "--part", str(b), "--part", str(h)])
print("listo", flush=True)
