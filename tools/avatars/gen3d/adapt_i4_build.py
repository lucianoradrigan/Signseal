"""I4 adaptado a las referencias: aplica las texturas de adapt_tex.py a la ropa, pelo y zapatos del personaje I4 y
exporta un GLB (mismo esqueleto, manos, shape keys y clips que I4).

blender -b tools/avatars/out/comic/<female|male>.blend --python adapt_i4_build.py -- --who woman --out DIR

- Ropa y zapatos: color base = textura (téxel de la hoja) × color de vértice (blanco).
- Pelo: RGB de la textura nueva + el alfa de las tarjetas de pelo de I4 (recorte).
- Piel, cara, ojos, cejas y pestañas: texturas de face_tex.py (si existen); aros, lentes y boca como en I4.
"""
import argparse
import os
import sys

import bpy
import numpy as np

a = sys.argv[sys.argv.index("--") + 1:]
ap = argparse.ArgumentParser()
ap.add_argument("--who", required=True)
ap.add_argument("--out", required=True)
A = ap.parse_args(a)
AD = os.path.normpath(os.path.join(os.path.dirname(__file__), "..", "gen", "adapt"))


def log(*m):
    print("[adapt_i4]", *m, flush=True)


def load_png(path):
    img = bpy.data.images.load(path)
    img.pack()
    return img


def alpha_image(mat):
    if not mat or not mat.use_nodes:
        return None
    for n in mat.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image:
            return n.image
    return None


done = []
for o in bpy.data.objects:
    if o.type != "MESH":
        continue
    short = o.name.split(".")[-1] if "." in o.name else ("body" if o.name.endswith("_body") else None)
    if short is None:
        continue
    png = os.path.join(AD, f"{A.who}_{short}.png")
    rgba = os.path.join(AD, f"{A.who}_{short}.rgba.png")      # cejas/pestañas: color y alfa propios (face_tex.py)
    if not os.path.exists(png) and not os.path.exists(rgba):
        continue
    img = load_png(rgba if os.path.exists(rgba) else png)
    w, h = img.size
    mat_old = o.data.materials[0] if o.data.materials else None
    al = alpha_image(mat_old)
    if os.path.exists(rgba):
        pass
    elif al is not None:   # pelo: RGB nuevo + alfa de I4 (remuestreado al tamaño nuevo, vecino más cercano)
        aw, ah = al.size
        ap_ = np.empty(aw * ah * 4, np.float32)
        al.pixels.foreach_get(ap_)
        alpha = ap_.reshape(ah, aw, 4)[..., 3]
        yy = (np.arange(h) * ah // h)[:, None]
        xx = (np.arange(w) * aw // w)[None, :]
        alpha = alpha[yy, xx]
        px = np.empty(w * h * 4, np.float32)
        img.pixels.foreach_get(px)
        px = px.reshape(h, w, 4)
        px[..., 3] = alpha
        new = bpy.data.images.new(f"{A.who}_{short}_rgba", w, h, alpha=True)
        new.pixels.foreach_set(px.ravel())
        new.pack()
        img = new
    m = bpy.data.materials.new(f"adapt_{short}")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    b.inputs["Roughness"].default_value = 1.0
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.interpolation = "Linear"
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type = "RGBA"
    mul.blend_type = "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    nt.links.new(tex.outputs["Color"], mul.inputs[6])
    nt.links.new(vc.outputs["Color"], mul.inputs[7])
    nt.links.new(mul.outputs[2], b.inputs["Base Color"])
    if al is not None or os.path.exists(rgba):
        nt.links.new(tex.outputs["Alpha"], b.inputs["Alpha"])
        if hasattr(m, "blend_method"):
            m.blend_method = "CLIP"
    o.data.materials.clear()
    o.data.materials.append(m)
    ca = o.data.color_attributes.get("Col")
    if ca is not None:
        ca.data.foreach_set("color", np.ones(len(ca.data) * 4, np.float32))
    done.append(short)
log("texturas aplicadas:", done)

os.makedirs(A.out, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(A.out, f"{A.who}_adapt.blend"), copy=True)
out = os.path.join(A.out, f"{A.who}_adapt.raw.glb")
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=False, export_morph=True,
                          export_skins=True, export_animations=False, export_morph_normal=False, export_extras=False,
                          export_vertex_color="ACTIVE")
log("exportado", out, os.path.getsize(out), "bytes")
