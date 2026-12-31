"""
Copias de los avatares activos con más recorrido de cejas, SOLO para el piloto de Text to ASL (D-SEN-03). No toca los activos y no sobrescribe: la salida debe ser nueva.
Uso: python tools/avatars/cejas_piloto.py <entrada.glb> <salida.glb> <subir> <bajar> [--bajar-desde-subir]
`subir` y `bajar` multiplican el recorrido de browInnerUp/browOuterUp* y browDown*. Con --bajar-desde-subir, "bajar" se arma con el recorrido de subir al revés, cada lado por separado:
al hombre las cejas le bajan solo 1 mm, y multiplicar eso solo mueve la piel hacia los lados.
"""
import json, struct, sys
from pathlib import Path
import numpy as np

src, dst, up, down = Path(sys.argv[1]), Path(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4])
if dst.exists(): sys.exit(f"ya existe: {dst}")
b = src.read_bytes(); n = struct.unpack("<I", b[12:16])[0]; g = json.loads(b[20:20 + n]); B = b[28 + n:28 + n + struct.unpack("<I", b[20 + n:24 + n])[0]]
DT = {5126: "<f4", 5123: "<u2", 5125: "<u4", 5122: "<i2", 5120: "i1", 5121: "u1"}

def raw(view, off, ct, cnt, k):
    v = g["bufferViews"][view]; o = v.get("byteOffset", 0) + off; sz = np.dtype(DT[ct]).itemsize; st = v.get("byteStride") or sz * k
    return np.stack([np.frombuffer(B, DT[ct], count=k, offset=o + i * st) for i in range(cnt)]).astype(np.float64)
def read(i):
    a = g["accessors"][i]; esc = {5122: 1 / 32767, 5120: 1 / 127}.get(a["componentType"], 1) if a.get("normalized") else 1
    out = raw(a["bufferView"], a.get("byteOffset", 0), a["componentType"], a["count"], 3) if "bufferView" in a else np.zeros((a["count"], 3))
    if "sparse" in a:
        s = a["sparse"]; ix = raw(s["indices"]["bufferView"], s["indices"].get("byteOffset", 0), s["indices"]["componentType"], s["count"], 1).astype(int)[:, 0]
        out[ix] = raw(s["values"]["bufferView"], s["values"].get("byteOffset", 0), a["componentType"], s["count"], 3)
    return out * esc
extra = bytearray(B)
def write(d):
    """un accessor nuevo al final del buffer: los que usa el resto del GLB no cambian"""
    while len(extra) % 4: extra.append(0)
    g["bufferViews"].append({"buffer": 0, "byteOffset": len(extra), "byteLength": d.size * 4}); extra.extend(d.astype("<f4").tobytes()); f = d.astype("<f4")
    g["accessors"].append({"bufferView": len(g["bufferViews"]) - 1, "componentType": 5126, "count": len(d), "type": "VEC3", "min": [float(x) for x in f.min(0)], "max": [float(x) for x in f.max(0)]}); return len(g["accessors"]) - 1

for m in g["meshes"]:
    names = m.get("extras", {}).get("targetNames", [])
    if "browInnerUp" not in names: continue
    for p in m["primitives"]:
        P = read(p["attributes"]["POSITION"]); T = {k: read(p["targets"][names.index(k)]["POSITION"]) for k in names if k.startswith("brow")}; out = {}
        for k in ("browInnerUp", "browOuterUpLeft", "browOuterUpRight"): out[k] = T[k] * up
        for side in ("Left", "Right"):
            if "--bajar-desde-subir" in sys.argv:
                sg = np.sign((P[:, 0] * np.linalg.norm(T[f"browOuterUp{side}"], axis=1)).sum()); w = np.clip(0.5 + sg * P[:, 0] / 0.012, 0, 1)[:, None]
                both = T["browInnerUp"] * w + T[f"browOuterUp{side}"]; L = np.linalg.norm(both, axis=1, keepdims=True); both *= np.minimum(1, 0.0085 / np.maximum(L, 1e-9)); out[f"browDown{side}"] = T[f"browDown{side}"] - both * down
            else: out[f"browDown{side}"] = T[f"browDown{side}"] * down
        for k, d in out.items(): p["targets"][names.index(k)]["POSITION"] = write(d); print(p.get("material"), k, round(float(np.abs(d).max()) * 1000, 1), "mm")
while len(extra) % 4: extra.append(0)
g["buffers"][0]["byteLength"] = len(extra); j = json.dumps(g, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
dst.write_bytes(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(extra)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(extra), 0x004E4942) + extra)
