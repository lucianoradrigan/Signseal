"""I4: index.json de avatares — comic (por defecto) + legacy I3 (solo ?debug=1). Calcula sha256 y bytes."""
import hashlib, json, os
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
D = ROOT / "apps/web/public/avatars"
cfg = json.loads((ROOT / "tools/avatars/comic.json").read_text())
out = []
for id_, f, style in (("woman", "woman_comic.glb", "comic"), ("man", "man_comic.glb", "comic"), ("woman", "woman.glb", "legacy"), ("man", "man.glb", "legacy")):
    p = D / f
    if not p.exists():
        continue
    b = p.read_bytes()
    e = {"id": id_ if style == "comic" else f"{id_}_i3", "file": f, "sha256": hashlib.sha256(b).hexdigest(), "bytes": len(b), "style": style,
         "license": "CC0-1.0 (MakeHuman/MPFB assets) + geometría por script; see docs/assets_3d.md"}
    if style == "comic":
        e.update({"proportions": cfg["common"]["proportions"], "toon": cfg["toon"]})
    out.append(e)
(D / "index.json").write_text(json.dumps({"version": "i4", "avatars": out}, indent=1))
print(json.dumps([(e["id"], e["file"], e["bytes"]) for e in out]))
