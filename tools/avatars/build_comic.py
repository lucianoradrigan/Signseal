"""
I4, F1 — personajes estilo cómic. Uso (headless):
  blender -b --factory-startup --python tools/avatars/build_comic.py -- --avatar female|male [--out tools/avatars/out/comic]
Reutiliza las secciones 1–5 de build.py (humano MPFB CC0, shape keys ARKit + extra I4, rig VRM, assets CC0, limpieza) con
tools/avatars/comic.json, y luego estiliza:
 - colores PLANOS por vértice (COLOR_0, esquina de cara): piel, labios, rubor, pecas, iris grande, ropa por clases
   (se clasifica cada cara por el color de su textura original), franjas del chaleco y cuadros de la camisa como color
   de vértice de baja saturación (D-I4-04);
 - el pelo, las cejas y las pestañas conservan solo el alfa de su textura (RGB blanco × color de vértice);
 - cejas más gruesas; pelo con volumen y ondas; accesorios por script: aros, cinturón con hebilla, barba, gafas, bolsillo;
 - el sombreado toon y el contorno NO se hornean: los pone el reproductor (y render_comic.py) con la misma rampa de
   comic.json (D-I4-03); las proporciones (cabeza ×1,1, manos ×1,25) se aplican como escala de hueso al cargar (D-I4-05).
Exporta <out>/<woman|man>.raw.glb sin animaciones (los clips se agregan después, D-I4-06) + informe JSON + .blend.
"""
import argparse
import colorsys
import json
import math
import os
import sys

import bmesh
import bpy
import mathutils
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--avatar", required=True, choices=["female", "male"])
ap.add_argument("--out", default=os.path.join(HERE, "out", "comic"))
A = ap.parse_args(argv)
os.makedirs(A.out, exist_ok=True)
CONFIG = os.path.join(HERE, "comic.json")

# ---------------------------------------------------------------- 0. pipeline de I3 (secciones 1–5)
BUILD = os.path.join(HERE, "build.py")
src = open(BUILD).read()
cut = src.index("# ---------------------------------------------------------------- 6. exportación")
sys.argv = [sys.argv[0], "--", "--avatar", A.avatar, "--config", CONFIG, "--out", A.out]
ns = {"__file__": BUILD, "__name__": "build_i3"}
exec(compile(src[:cut], BUILD, "exec"), ns)
C, basemesh, rig, step, REPORT = ns["C"], ns["basemesh"], ns["rig"], ns["step"], ns["REPORT"]
eyes, lashes, brows, hair, clothes, shoes = (ns[k] for k in ("eyes", "lashes", "brows", "hair", "clothes", "shoes"))
COL = C["colors"]
REPORT["pipeline"] = "I4 build_comic.py (sobre build.py I3 secciones 1–5)"


def srgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def mix(a, b, t):
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def desat(c, k=0.2):
    g = sum(c) / 3
    return mix(c, [g, g, g], k)


def W(o, co):
    return o.matrix_world @ co


def paint(obj, fn, name="Col"):
    """color por esquina de cara: fn(poly, vert_index, world_co) → rgb sRGB"""
    me = obj.data
    for a in list(me.color_attributes):
        me.color_attributes.remove(a)
    ca = me.color_attributes.new(name, "BYTE_COLOR", "CORNER")
    mw = obj.matrix_world
    for p in me.polygons:
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index
            c = fn(p, vi, mw @ me.vertices[vi].co)
            ca.data[li].color_srgb = (*c, 1.0)
    me.color_attributes.active_color = ca
    me.color_attributes.render_color_index = me.color_attributes.active_color_index


def white_material(name, alpha_from=None):
    """material blanco (el color va por vértice). Con alpha_from: conserva solo el alfa de esa imagen (pelo, cejas)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (1, 1, 1, 1)
    b.inputs["Roughness"].default_value = 1.0
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    nt.links.new(vc.outputs["Color"], b.inputs["Base Color"])
    if alpha_from is not None:
        img = alpha_from
        w, h = img.size
        px = np.empty(w * h * 4, dtype=np.float32)
        img.pixels.foreach_get(px)
        px = px.reshape(-1, 4)
        px[:, :3] = 1.0
        new = bpy.data.images.new(f"{name}_alpha", w, h, alpha=True)
        new.pixels.foreach_set(px.ravel())
        new.pack()
        if max(w, h) > 512:
            new.scale(max(1, w * 512 // max(w, h)), max(1, h * 512 // max(w, h)))
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = new
        mul = nt.nodes.new("ShaderNodeMix")
        mul.data_type = "RGBA"
        mul.blend_type = "MULTIPLY"
        mul.inputs["Factor"].default_value = 1.0
        nt.links.new(tex.outputs["Color"], mul.inputs[6])
        nt.links.new(vc.outputs["Color"], mul.inputs[7])
        nt.links.new(mul.outputs[2], b.inputs["Base Color"])
        nt.links.new(tex.outputs["Alpha"], b.inputs["Alpha"])
        m.blend_method = "CLIP" if hasattr(m, "blend_method") else None
        m.alpha_threshold = 0.5 if hasattr(m, "alpha_threshold") else None
    return m


def first_image(obj):
    for m in obj.data.materials:
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image and "normal" not in n.image.name.lower() and "spec" not in n.image.name.lower():
                    return n.image
    return None


def set_material(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.material_index = 0


def face_tex_colors(obj, asset_rel):
    """color medio de la textura ORIGINAL del asset bajo cada cara (build.py ya cambió el material: se busca por nombre)"""
    stem = os.path.splitext(os.path.basename(asset_rel))[0]
    img = bpy.data.images.get(f"{stem}_diffuse.png") or first_image(obj)
    me = obj.data
    if img is None or not me.uv_layers:
        return None
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    uv = me.uv_layers.active.data
    out = []
    for p in me.polygons:
        cs = []
        for li in p.loop_indices:
            u, v = uv[li].uv
            cs.append(px[min(h - 1, max(0, int(v * h))), min(w - 1, max(0, int(u * w))), :3])
        u = sum(uv[li].uv[0] for li in p.loop_indices) / len(p.loop_indices)
        v = sum(uv[li].uv[1] for li in p.loop_indices) / len(p.loop_indices)
        cs.append(px[min(h - 1, max(0, int(v * h))), min(w - 1, max(0, int(u * w))), :3])
        c = np.mean(cs, axis=0)
        out.append([((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c] if False else list(c))
    return out


def boundary_faces(obj, rings=2, among=None):
    """caras a ≤ `rings` anillos de un borde abierto (puños, ruedo, solapas) dentro del conjunto `among`"""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    among = set(range(len(bm.faces))) if among is None else set(among)
    front = {f.index for e in bm.edges if e.is_boundary for f in e.link_faces if f.index in among}
    # bordes entre la clase y otras clases también cuentan (p. ej. chaleco/camiseta)
    for e in bm.edges:
        fs = [f.index for f in e.link_faces]
        if len(fs) == 2 and (fs[0] in among) != (fs[1] in among):
            front |= {f for f in fs if f in among}
    seen = set(front)
    for _ in range(rings - 1):
        nxt = set()
        for fi in front:
            for v in bm.faces[fi].verts:
                for f in v.link_faces:
                    if f.index in among and f.index not in seen:
                        nxt.add(f.index)
        seen |= nxt
        front = nxt
    bm.free()
    return seen


def bone_world(name, tail=False):
    b = rig.data.bones[name]
    return rig.matrix_world @ (b.tail_local if tail else b.head_local)


def rigid_object(name, bm, bone, mat):
    """objeto rígido pegado a un hueso (peso 1) con modificador de armadura"""
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = rig
    o.matrix_parent_inverse = rig.matrix_world.inverted()
    g = o.vertex_groups.new(name=bone)
    g.add(list(range(len(me.vertices))), 1.0, "REPLACE")
    mod = o.modifiers.new("Armature", "ARMATURE")
    mod.object = rig
    set_material(o, mat)
    return o


# ---------------------------------------------------------------- 1. referencias de la cara (mundo Blender: frente = −Y)
mwb = basemesh.matrix_world
vg = {g.name: g.index for g in basemesh.vertex_groups}


def group_verts(name, thr=0.5):
    gi = vg.get(name)
    return [v for v in basemesh.data.vertices if any(g.group == gi and g.weight > thr for g in v.groups)] if gi is not None else []


ev = [W(eyes, v.co) for v in eyes.data.vertices]
eyeL = sum((p for p in ev if p.x > 0), mathutils.Vector()) / max(1, sum(1 for p in ev if p.x > 0))
eyeR = sum((p for p in ev if p.x < 0), mathutils.Vector()) / max(1, sum(1 for p in ev if p.x < 0))
eye_r = max((p - eyeL).length for p in ev if p.x > 0)
lipsv = [mwb @ v.co for v in group_verts("lips")]
mouth = sum(lipsv, mathutils.Vector()) / max(1, len(lipsv))
lips_set = {v.index for v in group_verts("lips", 0.2)}
earsv = [mwb @ v.co for v in group_verts("ears")]
earL = [p for p in earsv if p.x > 0]
earR = [p for p in earsv if p.x < 0]
head_vs = [mwb @ v.co for v in basemesh.data.vertices if (mwb @ v.co).z > mouth.z - 0.06]
nose = min((p for p in head_vs if abs(p.x) < 0.006 and mouth.z < p.z < eyeL.z), key=lambda p: p.y)
chin_z = mouth.z - 0.055
REPORT["face_refs"] = {"eyeL": list(eyeL), "eyeR": list(eyeR), "eye_r": eye_r, "mouth": list(mouth), "nose": list(nose)}
step(f"referencias de la cara: ojos a {eyeL.z:.3f} m, boca {mouth.z:.3f}, nariz y={nose.y:.3f}, radio ojo {eye_r * 1000:.1f} mm")

# cáscara a 3–5 mm de la piel en mejillas bajas, mandíbula, mentón y bigote (sin labios: línea de labio visible)
ear_y = sum(p.y for p in earsv) / len(earsv) if earsv else nose.y + 0.09
ear_x = max(abs(p.x) for p in earsv) if earsv else 0.075
lip_lo = min(p.z for p in lipsv) if lipsv else mouth.z - 0.01
lip_hi = max(p.z for p in lipsv) if lipsv else mouth.z + 0.01
lip_x = max(abs(p.x) for p in lipsv) if lipsv else 0.025

def in_beard(co, vi):
    if vi in lips_set:
        return False
    if co.y > ear_y - 0.005 or abs(co.x) > ear_x - 0.006:
        return False
    if co.z > nose.z - 0.012 and not (abs(co.x) > 0.048 and co.z < eyeL.z - 0.022 and co.y > nose.y + 0.03):
        return False
    if co.z < chin_z - 0.045:
        return False
    if co.z < lip_hi + 0.003 and co.z > lip_lo - 0.004 and abs(co.x) < lip_x + 0.004:
        return False      # margen alrededor de la boca
    if co.z < chin_z - 0.012 and co.y > nose.y + 0.075:
        return False      # cuello por detrás
    return True

# ---------------------------------------------------------------- 2. piel
skin, lipc, blush, freck = srgb(COL["skin"]), srgb(COL["lips"]), srgb(COL["blush"]), srgb(COL["freckle"])
cheeks = [eyeL + mathutils.Vector((0.012, 0, -0.03)), eyeR + mathutils.Vector((-0.012, 0, -0.03))]
lipw = {}
gi = vg.get("lips")
for v in basemesh.data.vertices:
    for g in v.groups:
        if g.group == gi:
            lipw[v.index] = g.weight
freckles = A.avatar == "female"


def skin_fn(p, vi, co):
    c = skin
    if co.y < nose.y + 0.05:
        for ch in cheeks:
            d2 = (co.x - ch.x) ** 2 + (co.z - ch.z) ** 2
            c = mix(c, blush, 0.45 * math.exp(-d2 / (2 * 0.011 ** 2)))
        if freckles and nose.z - 0.01 < co.z < eyeL.z - 0.012 and abs(co.x) < 0.045 and abs(co.x) > 0.008:
            # pecas por CARA (triángulos pequeños nítidos), no por vértice (manchas interpoladas)
            if (math.sin(p.index * 12.9898) * 43758.5453) % 1.0 < 0.06 and p.area < 2.5e-5:
                c = mix(c, freck, 0.55)
    if "beard" in C["accessories"] and in_beard(co, vi):
        c = mix(c, srgb(COL["beard"]), 0.7)     # sombra de barba bajo la cáscara: el borde escalonado no deja ver piel clara
    w = lipw.get(vi, 0.0)
    if w > 0.05:
        c = mix(c, lipc, min(1.0, w * 1.3))
    return c


paint(basemesh, skin_fn)
set_material(basemesh, white_material("skin"))
step("piel en color plano (+ labios, rubor" + (", pecas" if freckles else "") + ")")

# ---------------------------------------------------------------- 3. ojos grandes (iris y pupila por color de vértice)
iris, sclera, pupil = srgb(COL["iris"]), srgb("#f8f4ee"), srgb("#120c0a")
fwd = mathutils.Vector((0, -1, 0))
hl = mathutils.Vector((0.25 * 1, -1, 0.3)).normalized()


def eye_fn(p, vi, co):
    c0 = eyeL if co.x > 0 else eyeR
    d = (co - c0).normalized()
    k = d.dot(fwd)
    hlx = mathutils.Vector((hl.x if co.x > 0 else hl.x, hl.y, hl.z))
    if d.dot(hlx) > 0.985:
        return [1, 1, 1]
    if k > 0.95:
        return pupil
    if k > 0.73:
        return mix(iris, pupil, 0.25 * (k - 0.73) / 0.22)
    if k > 0.70:
        return pupil  # anillo oscuro del iris (cómic)
    return sclera


paint(eyes, eye_fn)
set_material(eyes, white_material("eyes"))
step("ojos: iris grande con anillo, pupila y brillo (color de vértice)")

# ---------------------------------------------------------------- 4. pelo, cejas, pestañas
for obj, key, name in ((hair, "hair", "hair"), (brows, "brows", "brows"), (lashes, "lashes", "lashes")):
    if obj is None:
        continue
    img = first_image(obj)
    c = srgb(COL[key])
    paint(obj, lambda p, vi, co, c=c: c)
    set_material(obj, white_material(name, alpha_from=img))


def xform_keys(obj, f):
    """aplica f(world_co) → world_co a la forma base y a todas las shape keys (conserva los deltas)"""
    mw, inv = obj.matrix_world, obj.matrix_world.inverted()
    if obj.data.shape_keys:
        for kb in obj.data.shape_keys.key_blocks:
            for d in kb.data:
                d.co = inv @ f(mw @ d.co)
    for v in obj.data.vertices:
        v.co = inv @ f(mw @ v.co)


if brows is not None:   # cejas gruesas: ×1,6 en vertical y ×1,08 en horizontal alrededor del centro de cada ceja
    bv = [W(brows, v.co) for v in brows.data.vertices]
    cL = sum((p for p in bv if p.x > 0), mathutils.Vector()) / max(1, sum(1 for p in bv if p.x > 0))
    cR = sum((p for p in bv if p.x < 0), mathutils.Vector()) / max(1, sum(1 for p in bv if p.x < 0))
    xform_keys(brows, lambda p: (lambda c: mathutils.Vector((c.x + (p.x - c.x) * 1.08, p.y - 0.0008, c.z + (p.z - c.z) * 1.6)))(cL if p.x > 0 else cR))
head_c = bone_world("head") + mathutils.Vector((0, 0, 0.09))
if hair is not None:
    neck_z = bone_world("neck").z
    wavy = A.avatar == "female"

    def hair_fn(p):
        d = p - head_c
        q = head_c + mathutils.Vector((d.x * 1.07, d.y * 1.05, d.z * (1.03 if d.z > 0 else 1.0)))
        if wavy and p.z < eyeL.z:
            t = min(1.0, (eyeL.z - p.z) / 0.15)
            q.x += 0.012 * t * math.sin(p.z * 38.0)
            q.y += 0.008 * t * math.cos(p.z * 31.0)
        if wavy and p.z < chin_z:   # la mayor parte cae detrás de los hombros
            t = min(1.0, (chin_z - p.z) / 0.10)
            q.y = q.y + max(0.0, 0.075 - q.y) * t * 0.85
        return q
    xform_keys(hair, hair_fn)
step("pelo (volumen" + (", ondas y caída detrás de los hombros" if A.avatar == "female" else "") + "), cejas gruesas y pestañas: color plano + alfa")

# ---------------------------------------------------------------- 5. ropa por clases
cls_report = {}
if clothes is not None:
    tc = face_tex_colors(clothes, C["clothes"])
    REPORT["clothes_texture_found"] = tc is not None
    mw = clothes.matrix_world
    me = clothes.data
    hips_z = bone_world("hips").z
    klass = []
    for i, p in enumerate(me.polygons):
        r, g, b = tc[i] if tc else (0.5, 0.5, 0.5)
        h, s, v = colorsys.rgb_to_hsv(r, g, b)
        z = (mw @ p.center).z
        if b > r + 0.06 and z < hips_z + 0.12 and 0.5 < h < 0.72:
            klass.append("pants")
        elif A.avatar == "female" and z > hips_z - 0.05 and (((h < 0.08 or h > 0.8) and s > 0.25) or v < 0.13):
            klass.append("top")     # camiseta interior a rayas rojo/negro → suéter mostaza
        else:
            klass.append("vest" if A.avatar == "female" else "top")
    # lo que queda bajo la cadera y no es "top" es pantalón (costuras, bolsillos)
    for i, p in enumerate(me.polygons):
        if klass[i] != "pants" and (mw @ p.center).z < hips_z - 0.10:
            klass[i] = "pants"
    pants_idx = [i for i, k in enumerate(klass) if k == "pants"]
    top_pz = sorted((mw @ me.polygons[i].center).z for i in pants_idx)
    pants_top = top_pz[int(len(top_pz) * 0.985)] if top_pz else hips_z
    belt = {i for i in pants_idx if (mw @ me.polygons[i].center).z > pants_top - 0.032} if "belt" in C["accessories"] else set()
    vest_idx = [i for i, k in enumerate(klass) if k == "vest"]
    trim = boundary_faces(clothes, 2, vest_idx) if vest_idx else set()
    top_idx = [i for i, k in enumerate(klass) if k == "top"]
    cuffs = set()
    if A.avatar == "male":
        bnd = boundary_faces(clothes, 2, top_idx)
        cuffs = {i for i in bnd if abs((mw @ me.polygons[i].center).x) > 0.35}   # puños abotonados
    cls_report = {k: klass.count(k) for k in set(klass)}
    cls_report.update({"belt": len(belt), "trim": len(trim), "cuffs": len(cuffs)})
    stripes = [desat(srgb(h), 0.18) for h in COL.get("vest_stripes", ["#888888"])]
    plaid = [desat(srgb(h), 0.1) for h in COL.get("plaid", ["#666666"])]
    chest = bone_world("upperChest")

    def cloth_fn(p, vi, co):
        k = klass[p.index]
        if p.index in belt:
            return srgb(COL["belt"])
        if k == "pants":
            return srgb(COL["pants"])
        if k == "vest":
            if p.index in trim:
                return srgb(COL["vest_trim"])
            band = int(math.floor(((clothes.matrix_world @ p.center).z - 0.5) / 0.026))   # por cara: franjas nítidas
            return stripes[band % len(stripes)]
        # top
        if A.avatar == "male":
            if p.index in cuffs:
                return srgb(COL["pocket"])
            if "pocket" in C["accessories"] and co.y < chest.y and 0.035 < co.x < 0.105 and chest.z - 0.075 < co.z < chest.z - 0.005:
                edge = min(co.x - 0.035, 0.105 - co.x, co.z - (chest.z - 0.075), (chest.z - 0.005) - co.z)
                return srgb(COL["pocket"]) if edge < 0.006 or abs(co.z - (chest.z - 0.022)) < 0.003 else plaid[0]
            co = clothes.matrix_world @ p.center      # por cara: cuadros nítidos (no interpolados)
            gx = (co.x + 2 * co.y) if abs(co.x) < 0.25 else (co.y + co.z * 0.3)   # mangas: cuadros a lo largo del brazo
            hz = (co.z % 0.05) < 0.014
            vx = (gx % 0.05) < 0.014
            thin = (co.z % 0.05) > 0.03 and (co.z % 0.05) < 0.034
            return plaid[3] if (hz and vx) else plaid[1] if (hz or vx) else plaid[2] if thin else plaid[0]
        return srgb(COL["top"])

    paint(clothes, cloth_fn)
    set_material(clothes, white_material("clothes"))
step(f"ropa por clases {cls_report} y estampados en color de vértice de baja saturación")

if shoes is not None:
    tc = face_tex_colors(shoes, C["shoes"])
    mw = shoes.matrix_world
    floor = min((mw @ v.co).z for v in shoes.data.vertices)

    def shoe_fn(p, vi, co):
        return srgb(COL["sole"]) if (mw @ p.center).z < floor + 0.022 else srgb(COL["shoes"])
    paint(shoes, shoe_fn)
    set_material(shoes, white_material("shoes"))
    step("zapatillas: capellada y suela")

# ---------------------------------------------------------------- 6. accesorios por script
acc = []
if "earrings" in C["accessories"] and earL and earR:
    gold = white_material("gold")
    for ear in (earL, earR):
        lo = min(ear, key=lambda p: p.z)
        lo = min((p for p in ear if p.z < lo.z + 0.006), key=lambda p: p.y)
        bm = bmesh.new()
        R, r = 0.0085, 0.0015
        n, m = 20, 6
        vs = []
        for i in range(n):
            a = 2 * math.pi * i / n
            ring = []
            for j in range(m):
                b = 2 * math.pi * j / m
                rr = R + r * math.cos(b)
                # aro en el plano YZ (cuelga del lóbulo)
                ring.append(bm.verts.new((lo.x + r * math.sin(b) * (1 if lo.x > 0 else -1) + (0.001 if lo.x > 0 else -0.001),
                                          lo.y + rr * math.sin(a), lo.z - R - 0.0015 + rr * math.cos(a))))
            vs.append(ring)
        for i in range(n):
            for j in range(m):
                bm.faces.new((vs[i][j], vs[(i + 1) % n][j], vs[(i + 1) % n][(j + 1) % m], vs[i][(j + 1) % m]))
        o = rigid_object(f"earring_{'L' if lo.x > 0 else 'R'}", bm, "head", gold)
        paint(o, lambda p, vi, co: srgb(COL["gold"]))
        acc.append(o.name)

if "belt" in C["accessories"] and clothes is not None:
    mw = clothes.matrix_world
    bz = [(mw @ clothes.data.polygons[i].center) for i in belt] if belt else []
    if bz:
        zc = sum(p.z for p in bz) / len(bz)
        yf = min(p.y for p in bz if abs(p.x) < 0.03) if any(abs(p.x) < 0.03 for p in bz) else min(p.y for p in bz)
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = mathutils.Vector((v.co.x * 0.034, yf - 0.004 + v.co.y * 0.005, zc + v.co.z * 0.026))
        o = rigid_object("buckle", bm, "hips", white_material("gold_b"))
        paint(o, lambda p, vi, co: srgb(COL["gold"]))
        acc.append(o.name)

# cavidad de la boca: elipsoide oscuro detrás de los labios (con la boca abierta se veía el interior blanco)
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=1.0)
for v in bm.verts:
    v.co = mathutils.Vector((mouth.x + v.co.x * 0.024, mouth.y + 0.024 + v.co.y * 0.016, mouth.z - 0.006 + v.co.z * 0.022))
cav = rigid_object("mouth_cavity", bm, "head", white_material("mouth"))
paint(cav, lambda p, vi, co: srgb("#3a1a1c"))
acc.append(cav.name)

if "glasses" in C["accessories"]:
    bm = bmesh.new()

    def box(c, s):
        r = bmesh.ops.create_cube(bm, size=1.0)
        for v in r["verts"]:
            v.co = mathutils.Vector((c[0] + v.co.x * s[0], c[1] + v.co.y * s[1], c[2] + v.co.z * s[2]))
    yf = min(p.y for p in head_vs if abs(p.z - eyeL.z) < 0.01 and abs(abs(p.x) - abs(eyeL.x)) < 0.01) - 0.012
    w, h, t = 0.050, 0.031, 0.0034
    for e in (eyeL, eyeR):
        cx, cz = e.x + (0.002 if e.x > 0 else -0.002), e.z - 0.002
        box((cx, yf, cz + h / 2), (w, t, t * 1.25))
        box((cx, yf, cz - h / 2), (w, t, t))
        box((cx - w / 2, yf, cz), (t, t, h))
        box((cx + w / 2, yf, cz), (t, t, h))
        ex = cx + (w / 2 if e.x > 0 else -w / 2)
        ear = earL if e.x > 0 else earR
        ey = sum(p.y for p in ear) / len(ear) if ear else yf + 0.09
        exs = (max(p.x for p in ear) if e.x > 0 else min(p.x for p in ear)) if ear else ex
        exs = exs - 0.002 if e.x > 0 else exs + 0.002
        L = ey - yf
        box(((ex + exs) / 2, yf + L / 2, cz + h / 2 - 0.002), (abs(exs - ex) + t, L, t))
    box((0, yf - 0.001, eyeL.z + 0.004), (abs(eyeL.x - eyeR.x) - w + 0.004, t, t))
    o = rigid_object("glasses", bm, "head", white_material("glasses"))
    paint(o, lambda p, vi, co: srgb(COL["glasses"]))
    acc.append(o.name)

if "beard" in C["accessories"]:
    bo = basemesh.copy()
    bo.data = basemesh.data.copy()
    bo.name = "beard"
    bpy.context.scene.collection.objects.link(bo)
    bo.shape_key_clear()
    keep = {v.index for v in bo.data.vertices if in_beard(mwb @ v.co, v.index)}
    bm = bmesh.new()
    bm.from_mesh(bo.data)
    bm.verts.ensure_lookup_table()
    kill = [f for f in bm.faces if sum(v.index in keep for v in f.verts) < 3]   # ≥ 3 vértices dentro: borde menos escalonado
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.normal_update()
    for v in bm.verts:
        edge = v.index not in keep
        v.co += v.normal * (0.0008 if edge else (0.0042 if (mwb @ v.co).z < mouth.z - 0.015 else 0.003))   # borde afinado
    bm.to_mesh(bo.data)
    bm.free()
    for m in list(bo.modifiers):
        if m.type != "ARMATURE":
            bo.modifiers.remove(m)
    paint(bo, lambda p, vi, co: srgb(COL["beard"]))
    set_material(bo, white_material("beard"))
    ns["follow_shape_keys"](bo)      # la barba sigue a jawOpen, sonrisa, etc.
    acc.append(f"beard ({len(bo.data.polygons)} caras)")
step(f"accesorios por script: {acc}")

# ---------------------------------------------------------------- 7. cara base del personaje (horneada en Basis)
BASE = C.get("base_face", {})


def bake_base(obj, w):
    kb = obj.data.shape_keys.key_blocks if obj.data.shape_keys else None
    if not kb or not w:
        return
    n = len(kb["Basis"].data)
    get = lambda k: (lambda a: (k.data.foreach_get("co", a), a.reshape(-1, 3))[1])(np.empty(n * 3, dtype=np.float32))  # noqa: E731
    b0 = get(kb["Basis"])
    full = np.zeros_like(b0)
    no_eye = np.zeros_like(b0)
    for name, wt in w.items():
        if name in kb:
            d = (get(kb[name]) - b0) * wt
            full += d
            if not name.startswith(("eyeWide", "eyeBlink", "eyeSquint")):
                no_eye += d
    for k in kb:
        d = no_eye if k.name.startswith(("eyeBlink",)) else full
        k.data.foreach_set("co", (get(k) + d).ravel())
    obj.data.vertices.foreach_set("co", (get(kb["Basis"])).ravel())


for o in bpy.data.objects:
    if o.type == "MESH":
        bake_base(o, BASE)
if BASE:
    step(f"cara base horneada (rasgos de la hoja: {BASE}); el parpadeo sigue cerrando del todo")

# ---------------------------------------------------------------- 8. exportación e informe
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
REPORT["triangles_before_decimate"] = tris
if tris > 34000 and clothes is not None:   # presupuesto ≤ 35k: se reduce la ropa (no la cara ni las manos)
    ratio = max(0.4, 1 - (tris - 33000) / sum(len(p.vertices) - 2 for p in clothes.data.polygons))
    bpy.context.view_layer.objects.active = clothes
    d = clothes.modifiers.new("dec", "DECIMATE")
    d.ratio = ratio
    bpy.ops.object.modifier_apply(modifier="dec")
    step(f"ropa reducida (decimate {ratio:.2f})")
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
name = C["out_name"]
out = os.path.join(A.out, f"{name}.raw.glb")
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=False, export_morph=True,
                          export_skins=True, export_animations=False, export_image_format="WEBP" if False else "AUTO",
                          export_morph_normal=False, export_extras=False, export_vertex_color="ACTIVE")
REPORT.update({
    "triangles": tris, "bones": len(rig.data.bones), "bone_names": [b.name for b in rig.data.bones],
    "shape_keys": [k.name for k in basemesh.data.shape_keys.key_blocks if k.name != "Basis"],
    "height_m": max((o.matrix_world @ mathutils.Vector(c)).z for o in bpy.data.objects if o.type == "MESH" for c in o.bound_box),
    "file_raw": out, "bytes_raw": os.path.getsize(out), "blender": bpy.app.version_string, "mpfb": "2.0.18",
    "clothes_classes": cls_report, "accessories": acc, "proportions": C["proportions"], "toon": json.load(open(CONFIG))["toon"],
})
json.dump(REPORT, open(os.path.join(A.out, f"{A.avatar}.report.json"), "w"), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(A.out, f"{A.avatar}.blend"))
step(f"exportado {out} ({REPORT['bytes_raw'] / 1e6:.1f} MB, {tris} triángulos, {len(rig.data.bones)} huesos, {len(REPORT['shape_keys'])} shape keys)")
