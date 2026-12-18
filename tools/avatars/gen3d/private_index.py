"""I5: índice de los avatares privados (parecido de personas reales, con consentimiento): apps/web/public/avatars/private/
(fuera de git). La web lo mezcla con el índice público si existe."""
import hashlib, json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
D = ROOT / "apps/web/public/avatars/private"
cfg = json.loads((ROOT / "tools/avatars/comic.json").read_text())
# el dibujo ya trae sus sombras y contornos en la textura: rampa suave (casi plana) y sin contorno extra; con la rampa
# de 3 tonos de I4 el ruido de la superficie generada se veía como manchas
toon = json.loads(json.dumps(cfg["toon"]))
toon["ramp"] = [0.86, 0.95, 1.0]
toon["rim"] = [0.06, 3.0]
out = []
# I5 (D-I5-15): los ids woman_3d / man_3d son ahora I4 adaptado a la hoja (geometría, manos, cara y clips de I4 + texturas
# de ropa, pelo y zapatos tomadas del dibujo); la malla generada animada ({id}.glb) queda guardada pero fuera del menú
for id_, f in (("woman_3d", "woman_adapt.glb"), ("man_3d", "man_adapt.glb")):
    p = D / f
    if not p.exists():
        continue
    b = p.read_bytes()
    out.append({"id": id_, "file": f"private/{f}", "sha256": hashlib.sha256(b).hexdigest(), "bytes": len(b), "style": "comic",
                "private": True, "outline_textured": True,
                "license": "privado: parecido con consentimiento (docs/consentimiento_parecido.md); MPFB/MakeHuman (CC0) + texturas del dibujo",
                "proportions": cfg["common"]["proportions"], "toon": cfg["toon"]})
(D / "index.json").write_text(json.dumps({"version": "i5", "avatars": out}, indent=1))
print([(e["id"], e["bytes"]) for e in out])
