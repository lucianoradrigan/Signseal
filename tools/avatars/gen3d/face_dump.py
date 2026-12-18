"""Vuelca la geometría de cara/manos del personaje I4 para pintar texturas (face_tex.py).

blender -b tools/avatars/out/comic/<female|male>.blend --python face_dump.py -- --who woman

Salida: tools/avatars/gen/adapt/<who>_face.npz con, por objeto (body, eyes, brows, lashes):
posición de reposo de cada vértice (mundo), triángulos (índices de vértice), UV y color de vértice (sRGB) por esquina,
pesos de grupos (labios, uñas, manos, cabeza) y el alfa original de cejas/pestañas.
"""
import json
import os
import sys

import bpy
import numpy as np

who = sys.argv[sys.argv.index("--") + 1:][1]
AD = os.path.normpath(os.path.join(os.path.dirname(__file__), "..", "gen", "adapt"))
out = {}
names = {}


def grab(o, key, groups=()):
    me = o.data
    me.calc_loop_triangles()
    mw = np.array(o.matrix_world)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
    lt = me.loop_triangles
    tl = np.empty(len(lt) * 3, np.int32)
    lt.foreach_get("loops", tl)
    tl = tl.reshape(-1, 3)
    lv = np.empty(len(me.loops), np.int32)
    me.loops.foreach_get("vertex_index", lv)
    uv = np.empty(len(me.loops) * 2, np.float32)
    me.uv_layers.active.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    ca = me.color_attributes.get("Col")
    col = np.ones((len(me.loops), 4), np.float32)
    if ca is not None:
        c = np.empty(len(ca.data) * 4, np.float32)
        ca.data.foreach_get("color_srgb", c)
        c = c.reshape(-1, 4)
        col = c if ca.domain == "CORNER" else c[lv]
    out[f"{key}_pos"] = co
    out[f"{key}_tv"] = lv[tl]
    out[f"{key}_tuv"] = uv[tl]
    out[f"{key}_tcol"] = col[tl]
    for gname, members in groups:
        w = np.zeros(len(me.vertices), np.float32)
        gi = [o.vertex_groups[g].index for g in members if g in o.vertex_groups]
        for v in me.vertices:
            for g in v.groups:
                if g.group in gi:
                    w[v.index] += g.weight
        out[f"{key}_w_{gname}"] = np.clip(w, 0, 1)
    names[key] = o.name


def img_px(o):
    m = o.data.materials[0]
    for n in m.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image:
            w, h = n.image.size
            p = np.empty(w * h * 4, np.float32)
            n.image.pixels.foreach_get(p)
            return p.reshape(h, w, 4)
    return None


body = next(o for o in bpy.data.objects if o.type == "MESH" and o.name.endswith("_body"))
hand = [g.name for g in body.vertex_groups if "Hand" in g.name or any(f in g.name for f in ("Index", "Middle", "Ring", "Little", "Thumb"))]
grab(body, "body", (("lips", ["lips"]), ("nails", ["fingernails"]), ("hand", hand), ("head", ["head", "neck"])))
for o in bpy.data.objects:
    if o.type != "MESH" or o.parent is None:
        continue
    for key, tag in (("eyes", "high-poly"), ("brows", "eyebrow"), ("lashes", "eyelash")):
        if tag in o.name:
            grab(o, key)
            px = img_px(o)
            if px is not None and key != "eyes":
                out[f"{key}_alpha"] = px[..., 3]
np.savez_compressed(os.path.join(AD, f"{who}_face.npz"), names=json.dumps(names), **out)
print("[face_dump]", who, names, {k: v.shape for k, v in out.items() if k.endswith("_pos")}, flush=True)
