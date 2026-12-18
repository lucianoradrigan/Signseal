"""
I4 — renders de validación del personaje cómic con la MISMA rampa toon que el reproductor (comic.json → toon).
Uso: blender -b <out/comic/female.blend> --python tools/avatars/render_comic.py -- --out DIR [--views front,side,threeq,half,face]
     [--faces neutral,smile,...] [--res 1024] [--mask]
Sombreado: color de vértice × rampa(half-Lambert(N·L)) + rim, en emisión (sin luces de escena: idéntico a three.js).
Contorno: casco invertido (solidify con normales volteadas, material negro sin caras frontales), más fino en los dedos.
Proporciones: escala de hueso (cabeza ×1,1, manos ×1,25), como al cargar en la web.
--mask además guarda máscaras de silueta (blanco/negro) para medir coincidencia con la hoja de referencia.
"""
import argparse
import json
import math
import os
import sys

import bpy
import mathutils

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--out", required=True)
ap.add_argument("--views", default="front,side")
ap.add_argument("--faces", default="")
ap.add_argument("--res", type=int, default=1024)
ap.add_argument("--mask", action="store_true")
ap.add_argument("--pose", default="", help="JSON {bone: [x,y,z,w] cuaternión local (contrato, Y arriba)} opcional")
ap.add_argument("--prefix", default="")
A = ap.parse_args(argv)
os.makedirs(A.out, exist_ok=True)
CFG = json.load(open(os.path.join(HERE, "comic.json")))
T = CFG["toon"]
avatar = "female" if "female" in bpy.data.filepath else "male"
PROP = CFG["common"]["proportions"]
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
body = next(o for o in meshes if o.name.endswith("_body"))


def srgb_lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c]


# luz en espacio de cámara de three.js (+Z hacia la cámara, Y arriba) → mundo Blender (frente −Y, Z arriba)
L3 = mathutils.Vector(T["light_dir"]).normalized()
LB = mathutils.Vector((L3.x, -L3.z, L3.y))


def toon_material(src):
    """emisión = vértice × rampa(half-Lambert) + rim; conserva el alfa de la textura del original si la hay"""
    m = bpy.data.materials.new(f"toon_{src.name if src else 'x'}")
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    dot = nt.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = LB
    nt.links.new(geo.outputs["Normal"], dot.inputs[0])
    half = nt.nodes.new("ShaderNodeMath")
    half.operation = "MULTIPLY_ADD"
    half.inputs[1].default_value = 0.5
    half.inputs[2].default_value = 0.5
    nt.links.new(dot.outputs["Value"], half.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    r = T["ramp"]
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, (r[0], r[0], r[0], 1)
    els[1].position, els[1].color = 1 / 3, (r[1], r[1], r[1], 1)
    e = els.new(2 / 3)
    e.color = (r[2], r[2], r[2], 1)
    nt.links.new(half.outputs["Value"], ramp.inputs["Fac"])
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    mul = nt.nodes.new("ShaderNodeVectorMath")
    mul.operation = "MULTIPLY"
    nt.links.new(vc.outputs["Color"], mul.inputs[0])
    nt.links.new(ramp.outputs["Color"], mul.inputs[1])
    # rim: k·(1−|N·V|)^p
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.5
    pw = nt.nodes.new("ShaderNodeMath")
    pw.operation = "POWER"
    pw.inputs[1].default_value = T["rim"][1]
    nt.links.new(lw.outputs["Facing"], pw.inputs[0])
    k = nt.nodes.new("ShaderNodeMath")
    k.operation = "MULTIPLY"
    k.inputs[1].default_value = T["rim"][0]
    nt.links.new(pw.outputs["Value"], k.inputs[0])
    add = nt.nodes.new("ShaderNodeVectorMath")
    add.operation = "ADD"
    nt.links.new(mul.outputs["Vector"], add.inputs[0])
    nt.links.new(k.outputs["Value"], add.inputs[1])
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(add.outputs["Vector"], em.inputs["Color"])
    alpha_img = None
    if src and src.use_nodes:
        for n in src.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image and n.image.name.endswith("_alpha"):
                alpha_img = n.image
    if alpha_img:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = alpha_img
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mx = nt.nodes.new("ShaderNodeMixShader")
        gt = nt.nodes.new("ShaderNodeMath")
        gt.operation = "GREATER_THAN"
        gt.inputs[1].default_value = 0.5
        nt.links.new(tex.outputs["Alpha"], gt.inputs[0])
        nt.links.new(gt.outputs["Value"], mx.inputs[0])
        nt.links.new(tr.outputs[0], mx.inputs[1])
        nt.links.new(em.outputs[0], mx.inputs[2])
        nt.links.new(mx.outputs[0], out.inputs["Surface"])
    else:
        nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


oc = srgb_lin(T["outline"]["color"])
outline = bpy.data.materials.new("outline")
outline.use_nodes = True
outline.use_backface_culling = True
nt = outline.node_tree
for n in list(nt.nodes):
    nt.nodes.remove(n)
em = nt.nodes.new("ShaderNodeEmission")
em.inputs["Color"].default_value = (*oc, 1)
o_ = nt.nodes.new("ShaderNodeOutputMaterial")
nt.links.new(em.outputs[0], o_.inputs["Surface"])
FINGER = ("Thumb", "Index", "Middle", "Ring", "Little")
for o in meshes:
    srcm = o.data.materials[0] if o.data.materials else None
    o.data.materials.clear()
    o.data.materials.append(toon_material(srcm))
    o.data.materials.append(outline)
    if any(o.name.endswith(s) for s in ("_alpha",)) or srcm is None:
        continue
    alpha = srcm.use_nodes and any(n.type == "TEX_IMAGE" and n.image and n.image.name.endswith("_alpha") for n in srcm.node_tree.nodes)
    if alpha or "eye" in o.name.lower() or "mouth" in o.name.lower():
        continue
    # grosor por vértice: más fino en dedos y cara
    g = o.vertex_groups.get("outline_w") or o.vertex_groups.new(name="outline_w")
    fing = {o.vertex_groups[n].index for n in o.vertex_groups.keys() if any(f in n for f in FINGER)}
    head = {o.vertex_groups[n].index for n in ("head",) if n in o.vertex_groups}
    w0 = T["outline"]["width"]
    for v in o.data.vertices:
        wf = sum(gg.weight for gg in v.groups if gg.group in fing)
        wh = sum(gg.weight for gg in v.groups if gg.group in head)
        w = w0 * (1 - wf) + T["outline"]["finger"] * wf
        w = w * (1 - wh) + T["outline"]["face"] * wh
        g.add([v.index], w / w0, "REPLACE")
    s = o.modifiers.new("outline", "SOLIDIFY")
    s.thickness = -w0
    s.offset = 1.0
    s.use_flip_normals = True
    s.use_rim = False
    s.material_offset = 1
    s.vertex_group = "outline_w"

sc = bpy.context.scene
sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys() else "BLENDER_EEVEE"
sc.view_settings.view_transform = "Standard"
sc.world = sc.world or bpy.data.worlds.new("w")
sc.world.use_nodes = True
bg = sc.world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (*srgb_lin("#f6f3fb"), 1)
sc.render.resolution_x = sc.render.resolution_y = A.res
sc.render.film_transparent = False

# proporciones como en la web
pb = rig.pose.bones
for n in ("head",):
    if n in pb:
        pb[n].scale = (PROP["head"],) * 3
for s in ("left", "right"):
    if f"{s}Hand" in pb:
        pb[f"{s}Hand"].scale = (PROP["hand"],) * 3
# brazos abajo (pose de hoja de personaje) salvo --pose
for s, sg in (("left", 1), ("right", -1)):
    b = pb.get(f"{s}UpperArm")
    if b:
        b.rotation_mode = "QUATERNION"
        M = b.bone.matrix_local.to_quaternion()
        cur = (b.bone.tail_local - b.bone.head_local).normalized()
        tgt = mathutils.Vector((sg * math.sin(math.radians(9)), 0.02, -math.cos(math.radians(9))))
        b.rotation_quaternion = M.inverted() @ cur.rotation_difference(tgt) @ M
# piernas casi verticales, como en la hoja (el reposo de MakeHuman las abre)
for s_, sg in (("left", 1), ("right", -1)):
    b = pb.get(f"{s_}UpperLeg")
    if b:
        b.rotation_mode = "QUATERNION"
        M = b.bone.matrix_local.to_quaternion()
        cur = (b.bone.tail_local - b.bone.head_local).normalized()
        tgt = mathutils.Vector((sg * math.sin(math.radians(1.5)), cur.y, -math.cos(math.radians(1.5)))).normalized()
        b.rotation_quaternion = M.inverted() @ cur.rotation_difference(tgt) @ M
if A.pose:
    P = json.load(open(A.pose))
    for n, q in P.items():
        if n in pb:
            pb[n].rotation_mode = "QUATERNION"
            pb[n].rotation_quaternion = mathutils.Quaternion((q[3], q[0], q[1], q[2]))

top = max((o.matrix_world @ mathutils.Vector(c)).z for o in meshes for c in o.bound_box)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
sc.collection.objects.link(cam)
sc.camera = cam
VIEWS = {
    "front": ((0, -4, top / 2), (math.radians(90), 0, 0), top * 1.04, "ORTHO"),
    "side": ((4, 0, top / 2), (math.radians(90), 0, math.radians(90)), top * 1.04, "ORTHO"),
    "threeq": ((2.2, -3.0, top * 0.62), (math.radians(86), 0, math.radians(36)), 0, "PERSP"),
    "half": ((0, -2.2, top * 0.78), (math.radians(90), 0, 0), 0, "PERSP"),
    "face": ((0, -1.0, top * 0.915), (math.radians(90), 0, 0), 0.32, "ORTHO"),
    "hands": ((0, -1.3, top * 0.72), (math.radians(90), 0, 0), 0.55, "ORTHO"),
}


def shoot(view, name):
    loc, rot, sz, kind = VIEWS[view]
    cam.location, cam.rotation_euler = loc, rot
    cam.data.type = kind
    if kind == "ORTHO":
        cam.data.ortho_scale = sz
    else:
        cam.data.lens = 50 if view == "half" else 42
    sc.render.filepath = os.path.join(A.out, name)
    bpy.ops.render.render(write_still=True)


body_keys = body.data.shape_keys.key_blocks if body.data.shape_keys else {}
FACES = {"neutral": {}, "smile": {"mouthSmile_L": 1, "mouthSmile_R": 1, "eyeSquint_L": 0.3, "eyeSquint_R": 0.3},
         "brows_up": {"browInnerUp": 1, "browOuterUp_L": 1, "browOuterUp_R": 1, "eyeWide_L": 0.6, "eyeWide_R": 0.6},
         "brows_down": {"browDown_L": 1, "browDown_R": 1, "eyeSquint_L": 0.4, "eyeSquint_R": 0.4},
         "mouth_open": {"jawOpen": 0.8}, "lips_round": {"mouthFunnel": 0.8, "mouthPucker": 0.6}, "blink": {"eyeBlink_L": 1, "eyeBlink_R": 1}}


def set_face(w):
    for o in meshes:
        if o.data.shape_keys:
            for kb in o.data.shape_keys.key_blocks[1:]:
                kb.value = w.get(kb.name, 0.0)


for v in [x for x in A.views.split(",") if x]:
    shoot(v, f"{A.prefix}{avatar}_{v}.png")
for f in [x for x in A.faces.split(",") if x]:
    set_face(FACES[f])
    shoot("face", f"{A.prefix}{avatar}_face_{f}.png")
set_face({})
if A.mask:   # silueta: todo blanco sobre negro, sin contorno
    for o in meshes:
        for m in o.modifiers:
            if m.name == "outline":
                m.show_render = False
    white = bpy.data.materials.new("white")
    white.use_nodes = True
    n2 = white.node_tree
    for n in list(n2.nodes):
        n2.nodes.remove(n)
    e2 = n2.nodes.new("ShaderNodeEmission")
    e2.inputs["Color"].default_value = (1, 1, 1, 1)
    o2 = n2.nodes.new("ShaderNodeOutputMaterial")
    n2.links.new(e2.outputs[0], o2.inputs["Surface"])
    for o in meshes:
        alpha = any(m and m.use_nodes and any(n.type == "TEX_IMAGE" for n in m.node_tree.nodes) for m in o.data.materials)
        if not alpha:
            o.data.materials[0] = white
    bg.inputs["Color"].default_value = (0, 0, 0, 1)
    for v in ("front", "side"):
        shoot(v, f"{A.prefix}{avatar}_{v}_mask.png")
print("RENDER OK", A.out)
