"""
Poses de prueba (I3, validación visual). Uso:
  blender -b tools/avatars/out/<female|male>.blend --python tools/avatars/render_poses.py -- --avatar female
Renderiza con Cycles en CPU (4 hilos, sin GPU, para no competir con otros procesos): puño, mano abierta, pulgar en
oposición, muñeca ±80°, codo cerrado, brazos sobre la cabeza; de frente y de lado. PNG en tools/avatars/out/poses/
(no se commitean; una hoja de contacto va al paquete para Claude).
"""
import math
import os
import sys

import bpy
import mathutils

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
avatar = argv[argv.index("--avatar") + 1] if "--avatar" in argv else "female"
OUT = os.path.join(os.path.dirname(__file__), "out", "poses")
os.makedirs(OUT, exist_ok=True)
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
pb = rig.pose.bones
FING = [f"{s}{f}{g}" for s in ("left", "right") for f in ("Index", "Middle", "Ring", "Little") for g in ("Proximal", "Intermediate", "Distal")]
THUMB = [f"{s}Thumb{g}" for s in ("left", "right") for g in ("Metacarpal", "Proximal", "Distal")]


def reset():
    for b in pb:
        b.rotation_mode = "XYZ"
        b.rotation_euler = (0, 0, 0)
        b.location = (0, 0, 0)


def rot(name, x=0.0, y=0.0, z=0.0):
    if name in pb:
        pb[name].rotation_euler = (math.radians(x), math.radians(y), math.radians(z))


def aim(name, direction):
    """orienta un hueso hacia una dirección del espacio de la armadura (conserva su cabeza)"""
    if name not in pb:
        return
    bpy.context.view_layer.update()
    b = pb[name]
    cur = (b.tail - b.head).normalized()
    q = cur.rotation_difference(mathutils.Vector(direction).normalized())
    m = b.matrix.copy()
    loc = m.to_translation()
    b.matrix = mathutils.Matrix.Translation(loc) @ q.to_matrix().to_4x4() @ mathutils.Matrix.Translation(-loc) @ m


def arms_forward():
    # brazos delante del pecho (desde la A de reposo), para ver las manos
    for s, sg in (("left", 1), ("right", -1)):
        rot(f"{s}UpperArm", 0, 0, 0)
        rot(f"{s}LowerArm", 70, 0, 0)


POSES = {
    "open_hand": lambda: arms_forward(),
    "fist": lambda: (arms_forward(), [rot(n, 85 if "Proximal" in n else 95) for n in FING], [rot(n, 30) for n in THUMB]),
    "thumb_opposition": lambda: (arms_forward(), [rot(n, 40, 0, 35) for n in THUMB]),
    "wrist_+80": lambda: (arms_forward(), rot("leftHand", 80), rot("rightHand", 80)),
    "wrist_-80": lambda: (arms_forward(), rot("leftHand", -80), rot("rightHand", -80)),
    "elbow_closed": lambda: (rot("leftLowerArm", 140), rot("rightLowerArm", 140)),
    "arms_up": lambda: (aim("leftUpperArm", (0.25, 0.05, 1)), aim("rightUpperArm", (-0.25, 0.05, 1))),
}

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 24
scene.render.threads_mode = "FIXED"
scene.render.threads = 4
scene.render.resolution_x = 480
scene.render.resolution_y = 600
scene.render.film_transparent = False
world = bpy.data.worlds.new("w") if not scene.world else scene.world
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.96, 0.95, 0.98, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
scene.view_settings.view_transform = "AgX"
for name, loc, energy in (("key", (1.5, -2.5, 2.6), 160), ("fill", (-2.0, -2.0, 1.8), 70), ("rim", (0, 2.5, 2.4), 110)):
    L = bpy.data.lights.new(name, "AREA")
    L.energy = energy
    L.size = 1.5
    o = bpy.data.objects.new(name, L)
    o.location = loc
    o.rotation_euler = (mathutils.Vector((0, 0, 1.3)) - mathutils.Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.lens = 50
views = {"front": ((0, -2.6, 1.35), (0, 0, 1.3)), "side": ((-2.6, 0, 1.35), (0, 0, 1.3))}
for pose, fn in POSES.items():
    reset()
    fn()
    bpy.context.view_layer.update()
    hand = rig.matrix_world @ pb["rightHand"].head
    vs = dict(views)
    if pose in ("open_hand", "fist", "thumb_opposition", "wrist_+80", "wrist_-80"):
        vs["hand"] = ((hand.x - 0.05, hand.y - 0.5, hand.z + 0.06), (hand.x - 0.05, hand.y, hand.z + 0.02))
    for vname, (loc, tgt) in vs.items():
        if vname == "side" and pose not in ("fist", "wrist_+80", "elbow_closed", "arms_up"):
            continue
        if vname == "front" and pose in ("fist", "thumb_opposition", "wrist_-80"):
            continue
        cam.location = loc
        cam.rotation_euler = (mathutils.Vector(tgt) - mathutils.Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(OUT, f"{avatar}_{pose}_{vname}.png")
        bpy.ops.render.render(write_still=True)
        print(f"[poses] {scene.render.filepath}", flush=True)

# caras: neutra, cejas arriba, cejas abajo, boca abierta (shape keys ARKit), primer plano frontal
reset()
bpy.context.view_layer.update()
head = rig.matrix_world @ pb["head"].head
FACES = {"neutral": {}, "brows_up": {"browInnerUp": 1, "browOuterUp_L": 1, "browOuterUp_R": 1},
         "brows_down": {"browDown_L": 1, "browDown_R": 1}, "mouth_open": {"jawOpen": 1}}
keyed = [o for o in bpy.data.objects if o.type == "MESH" and o.data.shape_keys]
scene.render.resolution_x = scene.render.resolution_y = 400
cam.data.lens = 85
for fname, w in FACES.items():
    for o in keyed:
        for kb in o.data.shape_keys.key_blocks[1:]:
            kb.value = w.get(kb.name, 0.0)
    loc = (head.x, head.y - 0.75, head.z + 0.1)
    cam.location = loc
    cam.rotation_euler = (mathutils.Vector((head.x, head.y, head.z + 0.09)) - mathutils.Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = os.path.join(OUT, f"{avatar}_face_{fname}.png")
    bpy.ops.render.render(write_still=True)
    print(f"[poses] {scene.render.filepath}", flush=True)
