"""Avatares `_r3` (rutina docs/RUTINA_AVATARES.md): parte de los activos `avatar_asl_{mujer,hombre}_r2.glb` y escribe `avatar_asl_{mujer,hombre}_r3.glb`. No toca ninguno de los anteriores.
La página solo los pide con `?realismo=3`.

  /home/seven/asl/.venv/bin/python tools/avatars/avatar_r3.py [mujer|hombre] [--sin paso,paso] [--salida /ruta/prueba.glb]

Pasos (--sin los apaga):
  marca     `signseal_brazos`: la app usa con estos GLB el plan de brazos (un codo y un orden por seña)
"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from glb_edit import Glb, Malla  # noqa: E402

MODELOS = Path(__file__).resolve().parents[2] / "apps/web/public/models"
PASOS = ["marca"]


def construir(quien, salida, sin=()):
    g = Glb(MODELOS / f"avatar_asl_{quien}_r2.glb"); hace = lambda p: p not in sin; print(f"{quien} → {salida}")
    if hace("marca"): g.j["scenes"][g.j.get("scene", 0)].setdefault("extras", {})["signseal_brazos"] = 1
    g.guardar(salida); print("  triángulos", sum(g.j["accessors"][p["indices"]]["count"] // 3 for m in g.j["meshes"] for p in m["primitives"]), "·", round(Path(salida).stat().st_size / 1e6, 2), "MB")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("quien", nargs="?", choices=["mujer", "hombre"]); ap.add_argument("--sin", default=""); ap.add_argument("--salida")
    A = ap.parse_args(); sin = [x for x in A.sin.split(",") if x]; assert set(sin) <= set(PASOS), f"pasos: {PASOS}"
    for q in [A.quien] if A.quien else ["mujer", "hombre"]:
        s = Path(A.salida) if A.salida else MODELOS / f"avatar_asl_{q}_r3.glb"; assert s.name.endswith("_r3.glb") or MODELOS not in s.resolve().parents, "en models/ solo se escriben los *_r3.glb"
        construir(q, s, sin)
