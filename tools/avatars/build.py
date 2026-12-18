"""
Pipeline de avatares (I3, Fase 2A). Uso:
  blender -b --factory-startup --python tools/avatars/build.py -- --avatar female [--out tools/avatars/out]
Requiere la extensión MPFB 2 (GPL-3.0; solo herramienta, no se redistribuye) y el paquete de assets CC0 de MakeHuman en
SIGNSEAL_MH_ASSETS. Todo es reproducible desde tools/avatars/avatars.json. Pasos:
 1. humano MPFB con macros medias (no es nadie real) y macros horneadas;
 2. shape keys ARKit desde las "expression units" de MakeHuman (CC0), divididas en izquierda/derecha cuando hace falta;
 3. rig game_engine (53 huesos, pesos CC0) con nombres VRM (D-I3-02);
 4. ojos, pestañas, cejas, pelo y ropa del paquete CC0; camiseta recoloreada en liso (contraste con la piel);
 5. limpieza: sin geometría auxiliar ni piel oculta por la ropa; texturas ≤ texture_max;
 6. exportación GLB (Y arriba, metros, mirando a +Z) + informe JSON (huesos, shape keys, triángulos, licencias).
"""
import argparse
import json
import math
import os
import sys

import bmesh
import bpy
import mathutils

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--avatar", required=True, choices=["female", "male"])
ap.add_argument("--config", default=os.path.join(os.path.dirname(__file__), "avatars.json"))
ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "out"))
A = ap.parse_args(argv)
CFG = json.load(open(A.config))
C = {**CFG["common"], **CFG[A.avatar]}
ASSETS = os.environ.get("SIGNSEAL_MH_ASSETS", os.path.expanduser("~/.local/blender/mh_assets"))
os.makedirs(A.out, exist_ok=True)
REPORT = {"avatar": A.avatar, "config": C, "steps": [], "licenses": []}


def step(msg):
    print(f"[avatars] {msg}", flush=True)
    REPORT["steps"].append(msg)


import addon_utils  # noqa: E402
mod = "bl_ext.user_default.mpfb"
addon_utils.enable(mod, default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService  # noqa: E402
from bl_ext.user_default.mpfb.services.targetservice import TargetService  # noqa: E402
MPFB_DATA = os.path.join(os.path.dirname(sys.modules[mod].__file__), "data")

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)

# ---------------------------------------------------------------- 1. humano
macro = C["macro"]
basemesh = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True,
                                     scale=0.1, macro_detail_dict=macro)
TargetService.bake_targets(basemesh)
basemesh.name = f"{A.avatar}_body"
step(f"humano MPFB creado y macros horneadas ({len(basemesh.data.vertices)} vértices con auxiliares)")
REPORT["licenses"].append({"asset": "MakeHuman base mesh (MPFB data/3dobjs/base.obj)", "license": "CC0-1.0",
                           "evidence": "cabecera de base.obj: 'explicitly released as CC0 in september 2020'"})

# ---------------------------------------------------------------- 2. shape keys ARKit
race = max(macro["race"], key=macro["race"].get) if C["expression_race"] == "auto" else C["expression_race"]
UNITS = os.path.join(MPFB_DATA, "targets", "expression", "units", race)
CHEEK = os.path.join(MPFB_DATA, "targets", "cheek")
if basemesh.data.shape_keys is None:
    basemesh.shape_key_add(name="Basis", from_mix=False)


def load(path, name):
    TargetService.load_target(basemesh, path, weight=0.0, name=name)
    return basemesh.data.shape_keys.key_blocks[name]


def combine(name, parts, side=None):
    """nueva shape key = suma de `parts` [(archivo, peso)], opcionalmente limitada a un lado (L: x > 0 en Blender)"""
    kb = basemesh.data.shape_keys.key_blocks
    tmp = [load(p, f"_tmp_{i}") for i, (p, _) in enumerate(parts)]
    for k in kb:
        k.value = 0.0
    for k, (_, w) in zip(tmp, parts):
        k.value = w
    new = basemesh.shape_key_add(name=name, from_mix=True)
    basis = kb["Basis"]
    if side:
        for i, v in enumerate(new.data):
            x = basis.data[i].co.x
            t = min(1.0, max(0.0, (x if side == "L" else -x) / 0.008 * 0.5 + 0.5))
            v.co = basis.data[i].co.lerp(v.co, t)
    for k in tmp:
        basemesh.shape_key_remove(k)
    new.value = 0.0
    return new


U = lambda n: os.path.join(UNITS, n + ".target.gz")  # noqa: E731
ARKIT = {
    "eyeBlink_L": ([(U("eye-left-closure"), 1)], None), "eyeBlink_R": ([(U("eye-right-closure"), 1)], None),
    "browDown_L": ([(U("eyebrows-left-down"), 1)], None), "browDown_R": ([(U("eyebrows-right-down"), 1)], None),
    "browOuterUp_L": ([(U("eyebrows-left-extern-up"), 1)], None), "browOuterUp_R": ([(U("eyebrows-right-extern-up"), 1)], None),
    "browInnerUp": ([(U("eyebrows-left-inner-up"), 1), (U("eyebrows-right-inner-up"), 1)], None),
    "jawOpen": ([(U("mouth-open"), 1)], None),
    "mouthClose": ([(U("mouth-compression"), 0.6)], None),
    "mouthFunnel": ([(U("mouth-protusion"), 1)], None),
    "mouthPucker": ([(U("mouth-pursing"), 1)], None),
    "mouthSmile_L": ([(U("mouth-corner-puller"), 1)], "L"), "mouthSmile_R": ([(U("mouth-corner-puller"), 1)], "R"),
    "mouthStretch_L": ([(U("mouth-retraction"), 1)], "L"), "mouthStretch_R": ([(U("mouth-retraction"), 1)], "R"),
    "mouthPress_L": ([(U("mouth-compression"), 1)], "L"), "mouthPress_R": ([(U("mouth-compression"), 1)], "R"),
    "cheekPuff": ([(os.path.join(CHEEK, "l-cheek-volume-incr.target.gz"), 1), (os.path.join(CHEEK, "r-cheek-volume-incr.target.gz"), 1)], None),
}
if C.get("extra_arkit"):   # I4: claves extra para el estilo cómic (no cambia I3)
    ARKIT.update({
        "eyeWide_L": ([(U("eye-left-opened-up"), 1)], None), "eyeWide_R": ([(U("eye-right-opened-up"), 1)], None),
        "eyeSquint_L": ([(U("eye-left-slit"), 1)], None), "eyeSquint_R": ([(U("eye-right-slit"), 1)], None),
        "mouthRollLower": ([(U("mouth-depression"), 0.5), (U("mouth-compression"), 0.5)], None),
        "mouthShrugUpper": ([(U("mouth-elevation"), 1)], None),
        "noseSneer_L": ([(U("nose-left-elevation"), 1)], None), "noseSneer_R": ([(U("nose-right-elevation"), 1)], None),
    })
GAIN = C.get("expr_gain", 1.0)
for name, (parts, side) in ARKIT.items():
    if name.startswith(("eyeBlink", "eyeSquint", "mouthClose")):
        combine(name, parts, side)        # cerrar el ojo/boca: amplitud exacta (no atravesar)
    else:
        combine(name, [(p, w * GAIN) for p, w in parts], side)
step(f"{len(ARKIT)} shape keys ARKit desde expression units ({race})")
REPORT["licenses"].append({"asset": f"MakeHuman expression unit targets ({race}) y cheek targets (MPFB data/targets)", "license": "CC0-1.0",
                           "evidence": "parte de los datos de MakeHuman relicenciados CC0 en 2020; confirmar (los .target no llevan cabecera)"})

# ---------------------------------------------------------------- 3. rig
rig = HumanService.add_builtin_rig(basemesh, C["rig"], import_weights=True)
rig = rig or next(o for o in bpy.data.objects if o.type == "ARMATURE")
rig.name = f"{A.avatar}_rig"
step(f"rig {C['rig']} con pesos ({len(rig.data.bones)} huesos)")
REPORT["licenses"].append({"asset": f"rig y pesos {C['rig']} (MPFB data/rigs/standard)", "license": "CC0-1.0", "evidence": "\"license\": \"CC0\" en weights.*.json"})

# ---------------------------------------------------------------- 4. assets del paquete CC0
pack = json.load(open(os.path.join(ASSETS, "packs", "makehuman_system_assets.json")))


def asset(rel, kind):
    path = os.path.join(ASSETS, rel)
    before = set(bpy.data.objects)
    HumanService.add_mhclo_asset(path, basemesh, asset_type=kind, subdiv_levels=0, material_type="GAMEENGINE")
    new = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    key = os.path.basename(os.path.dirname(path))
    REPORT["licenses"].append({"asset": rel, "license": "CC0-1.0" if pack.get(key, {}).get("license") == "CC0" else pack.get(key, {}).get("license", "?"),
                               "evidence": "packs/makehuman_system_assets.json"})
    return new[0] if new else None


eyes = asset(C["eyes"], "Eyes")
lashes = asset(C["eyelashes"], "Eyelashes")
brows = asset(C["eyebrows"], "Eyebrows")
hair = asset(C["hair"], "Hair")
clothes = asset(C["clothes"], "Clothes")
shoes = asset(C["shoes"], "Clothes") if C.get("shoes") else None
HumanService.set_character_skin(os.path.join(ASSETS, C["skin"]), basemesh, skin_type="GAMEENGINE", material_instances=False)
REPORT["licenses"].append({"asset": C["skin"], "license": "CC0-1.0", "evidence": "packs/makehuman_system_assets.json + cabecera .mhmat"})
step("ojos, pestañas, cejas, pelo, ropa y piel del paquete CC0")


def hex_rgba(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c] + [1.0]


def flat_material(name, hexcol, rough=0.8):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = hex_rgba(hexcol)
    b.inputs["Roughness"].default_value = rough
    return m


# camiseta lisa: caras de la ropa por encima de la cadera → material plano (las de abajo: pantalón liso oscuro)
hips_z = rig.data.bones["pelvis"].head_local.z + rig.location.z if "pelvis" in rig.data.bones else 0.95
if clothes:
    top, bottom = flat_material("shirt", C["shirt_color"]), flat_material("pants", C["pants_color"], 0.9)
    clothes.data.materials.clear()
    clothes.data.materials.append(top)
    clothes.data.materials.append(bottom)
    mw = clothes.matrix_world
    for p in clothes.data.polygons:
        z = (mw @ p.center).z
        p.material_index = 0 if z > hips_z + 0.06 else 1
    step(f"ropa recoloreada (camiseta {C['shirt_color']}, pantalón {C['pants_color']})")

# cejas y pestañas siguen a las shape keys de la cara (vértice más cercano del cuerpo)
def follow_shape_keys(obj):
    if obj is None:
        return
    kd = mathutils.kdtree.KDTree(len(basemesh.data.vertices))
    kb = basemesh.data.shape_keys.key_blocks
    mwb, mwo = basemesh.matrix_world, obj.matrix_world
    for i, v in enumerate(kb["Basis"].data):
        kd.insert(mwb @ v.co, i)
    kd.balance()
    if obj.data.shape_keys is None:
        obj.shape_key_add(name="Basis", from_mix=False)
    near = [kd.find(mwo @ v.co)[1] for v in obj.data.vertices]
    inv = mwo.inverted()
    for name in ARKIT:
        sk = obj.shape_key_add(name=name, from_mix=False)
        src = kb[name].data
        for j, v in enumerate(sk.data):
            d = (mwb.to_3x3() @ (src[near[j]].co - kb["Basis"].data[near[j]].co))
            v.co = v.co + inv.to_3x3() @ d
        sk.value = 0.0


for o in (brows, lashes):
    follow_shape_keys(o)
step("cejas y pestañas siguen las shape keys de la cara")

# ---------------------------------------------------------------- 5. limpieza
def delete_verts(obj, pred):
    bpy.context.view_layer.objects.active = obj
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    dl = obj.data.vertices
    kill = [bm.verts[i] for i in range(len(bm.verts)) if pred(i)]
    bmesh.ops.delete(bm, geom=kill, context="VERTS")
    bm.to_mesh(me)
    bm.free()
    me.update()


vg = {g.name: g.index for g in basemesh.vertex_groups}
def in_group(i, names):
    return any(g.group in names and g.weight > 0.5 for g in basemesh.data.vertices[i].groups)


body_idx = {vg["body"]} if "body" in vg else set()
del_idx = {i for n, i in vg.items() if n.lower().startswith("delete")}
knee_z = (rig.data.bones["calf_l"].head_local.z + rig.location.z) if C.get("delete_below_knee") and "calf_l" in rig.data.bones else -1
mwb = basemesh.matrix_world
keep_skin_under = set()
n0 = len(basemesh.data.vertices)
delete_verts(basemesh, lambda i: (not in_group(i, body_idx)) or in_group(i, del_idx) or (mwb @ basemesh.data.vertices[i].co).z < knee_z)
for m in list(basemesh.modifiers):
    if m.type == "MASK":
        basemesh.modifiers.remove(m)
for o in (clothes,):
    if o is not None and knee_z > 0:
        mw = o.matrix_world
        delete_verts(o, lambda i, o=o, mw=mw: (mw @ o.data.vertices[i].co).z < knee_z)
for o in list(bpy.data.objects):
    if o.type == "MESH":
        for m in list(o.modifiers):
            if m.type in ("MASK", "SUBSURF"):
                o.modifiers.remove(m)
step(f"limpieza: cuerpo {n0} → {len(basemesh.data.vertices)} vértices (sin auxiliares, piel oculta ni piernas bajo la rodilla)")

# nombres VRM (D-I3-02)
VRM = {"Root": "root", "pelvis": "hips", "spine_01": "spine", "spine_02": "chest", "spine_03": "upperChest", "neck_01": "neck", "head": "head"}
for s, S in (("l", "left"), ("r", "right")):
    VRM.update({f"clavicle_{s}": f"{S}Shoulder", f"upperarm_{s}": f"{S}UpperArm", f"lowerarm_{s}": f"{S}LowerArm", f"hand_{s}": f"{S}Hand",
                f"thumb_01_{s}": f"{S}ThumbMetacarpal", f"thumb_02_{s}": f"{S}ThumbProximal", f"thumb_03_{s}": f"{S}ThumbDistal",
                f"thigh_{s}": f"{S}UpperLeg", f"calf_{s}": f"{S}LowerLeg", f"foot_{s}": f"{S}Foot", f"ball_{s}": f"{S}Toes"})
    for f, F in (("index", "Index"), ("middle", "Middle"), ("ring", "Ring"), ("pinky", "Little")):
        for k, seg in ((1, "Proximal"), (2, "Intermediate"), (3, "Distal")):
            VRM[f"{f}_0{k}_{s}"] = f"{S}{F}{seg}"
for b in rig.data.bones:
    if b.name in VRM:
        new = VRM[b.name]
        for o in bpy.data.objects:
            if o.type == "MESH" and b.name in o.vertex_groups:
                o.vertex_groups[b.name].name = new
        b.name = new
REPORT["bone_map"] = VRM
step("huesos renombrados a VRM")

# texturas ≤ texture_max
for img in bpy.data.images:
    if img.size[0] > C["texture_max"] or img.size[1] > C["texture_max"]:
        f = C["texture_max"] / max(img.size)
        img.scale(max(1, int(img.size[0] * f)), max(1, int(img.size[1] * f)))

# ---------------------------------------------------------------- 6. exportación e informe
tris = 0
for o in bpy.data.objects:
    if o.type == "MESH":
        tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
out = os.path.join(A.out, f"{'woman' if A.avatar == 'female' else 'man'}.raw.glb")
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=False, export_morph=True,
                          export_skins=True, export_animations=False, export_image_format="JPEG", export_jpeg_quality=85,
                          export_morph_normal=False, export_extras=False)
REPORT.update({
    "triangles": tris, "bones": len(rig.data.bones), "bone_names": [b.name for b in rig.data.bones],
    "shape_keys": [k.name for k in basemesh.data.shape_keys.key_blocks if k.name != "Basis"],
    "height_m": max((o.matrix_world @ mathutils.Vector(c)).z for o in bpy.data.objects if o.type == "MESH" for c in o.bound_box),
    "file_raw": out, "bytes_raw": os.path.getsize(out), "blender": bpy.app.version_string,
    "mpfb": "2.0.18", "expression_race": race,
})
json.dump(REPORT, open(os.path.join(A.out, f"{A.avatar}.report.json"), "w"), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(A.out, f"{A.avatar}.blend"))
step(f"exportado {out} ({REPORT['bytes_raw'] / 1e6:.1f} MB, {tris} triángulos, {len(rig.data.bones)} huesos)")
