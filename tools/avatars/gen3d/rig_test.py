"""prueba de deformación de un rig I5: pose de seña (brazo derecho al frente, codo doblado, mano a la cara) y renders."""
import math, sys, bpy
from mathutils import Euler, Vector
out = sys.argv[sys.argv.index("--") + 1]
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
pb = rig.pose.bones
sc = bpy.context.scene
for o in bpy.data.objects:
    if o.type == "MESH":
        o.hide_render = False
def rot(n, axis, deg):
    b = pb[n]; b.rotation_mode = "XYZ"; e = list(b.rotation_euler); e["XYZ".index(axis)] += math.radians(deg); b.rotation_euler = e
sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light = "STUDIO"; sc.display.shading.color_type = "TEXTURE"
sc.render.resolution_x, sc.render.resolution_y = 700, 900
sc.render.film_transparent = False
sc.world = sc.world or bpy.data.worlds.new("w")
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = "ORTHO"; cam.data.ortho_scale = 1.9
def shot(name, ang):
    a = math.radians(ang)
    cam.location = (4 * math.sin(a), -4 * math.cos(a), 0.88); cam.rotation_euler = (math.pi / 2, 0, a)
    sc.render.filepath = f"{out}_{name}.png"; bpy.ops.render.render(write_still=True)
shot("rest_front", 0)
for n, ax, d in [(sys.argv[-1] if False else "rightUpperArm", "X", 0)]: pass
# pose: hombro derecho al frente y arriba; codo 100°; izquierdo a un lado
import mathutils
def world_rot(n, axis, deg):
    b = pb[n]; b.rotation_mode = "QUATERNION"
    M = rig.matrix_world @ b.bone.matrix_local
    ax = (M.to_3x3().inverted() @ Vector(axis)).normalized()
    b.rotation_quaternion = mathutils.Quaternion(ax, math.radians(deg)) @ b.rotation_quaternion
world_rot("rightUpperArm", (1, 0, 0), 75)
world_rot("rightLowerArm", (1, 0, 0), 95)
world_rot("leftUpperArm", (0, 1, 0), -50)
world_rot("leftLowerArm", (1, 0, 0), 60)
world_rot("head", (0, 0, 1), 20)
bpy.context.view_layer.update()
shot("pose_front", 0); shot("pose_34", -40); shot("pose_side", -90)
