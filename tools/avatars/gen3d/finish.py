"""I5 F3 etapa 3 + F4 renders (Blender): toon + contorno, GLB y renders para las láminas.

blender -b --factory-startup --python finish.py -- --name VARIANTE --out DIR --who woman|man
    --part BASE[:tex.png|own] [--part BASE2[:...]] [--neck]
  --part   salida de clean.py (BASE.blend/.json) con su textura (por defecto BASE_tex.png; "own" = color de vértice
           propio de la herramienta).
  --neck   variante combinada: el primer --part es el cuerpo, el segundo la cabeza. La cabeza se corta 2 cm bajo el
           cuello; del cuerpo se quita lo que está sobre el cuello dentro de la huella de la cabeza (sin soldar: eso
           queda para la fase de rig).
Salida: DIR/VARIANTE.glb (PBR con la textura, para visores), DIR/VARIANTE.blend (toon), DIR/VARIANTE.json (métricas),
DIR/r/VARIANTE_*.png (renders con fondo blanco).
Toon (misma fórmula que I4, comic.json): color × rampa 3 tonos(half-Lambert con luz fija en la cámara) + rim.
Contorno: casco invertido (solidify con normales volteadas) con material negro solo en caras traseras.
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
import mathutils
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
argv = sys.argv[sys.argv.index("--") + 1:]
ap = argparse.ArgumentParser()
ap.add_argument("--name", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--who", required=True)
ap.add_argument("--part", action="append", required=True)
ap.add_argument("--neck", action="store_true")
ap.add_argument("--samples", type=int, default=16)
A = ap.parse_args(argv)
OUT = Path(A.out)
(OUT / "r").mkdir(parents=True, exist_ok=True)
TOON = json.loads((ROOT / "tools/avatars/comic.json").read_text())["toon"]
NECK = {"woman": 0.185, "man": 0.215}      # cuello en fracción de la altura desde la coronilla (regla sobre la hoja)
INP = json.loads((ROOT / "tools/avatars/gen/input/inputs.json").read_text())[A.who]

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

parts, infos = [], []
for spec in A.part:
    base, _, tex = spec.partition(":")
    info = json.loads(Path(base + ".json").read_text())
    with bpy.data.libraries.load(base + ".blend") as (src, dst):
        dst.objects = [n for n in src.objects]
    ob = [o for o in dst.objects if o.type == "MESH"][0]
    sc.collection.objects.link(ob)
    ob.name = Path(base).name
    parts.append((ob, tex or base + "_tex.png"))
    infos.append(info)
cam = infos[0]["cam"]
ALT = infos[0]["altura_m"]


def cut_plane(ob, z, keep_above):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_inner=keep_above, clear_outer=not keep_above)
    bm.to_mesh(ob.data)
    bm.free()


if A.neck:
    import bmesh
    zn = ALT * (1 - NECK[A.who])
    cut_plane(parts[1][0], zn - 0.02, keep_above=True)  # cabeza: hasta 2 cm por dentro del cuerpo
    # cuerpo: se quita lo que está sobre el cuello Y dentro de la huella x–y de la cabeza (+1 cm); el pelo largo que la
    # cabeza aislada no cubre se conserva (un corte plano dejaba un "bloque" de pelo con el borde recto)
    hv = np.array([parts[1][0].matrix_world @ v.co for v in parts[1][0].data.vertices])
    lo, hi = hv.min(0) - 0.01, hv.max(0) + 0.01
    bm = bmesh.new()
    bm.from_mesh(parts[0][0].data)
    kill = [v for v in bm.verts if v.co.z > zn and lo[0] < v.co.x < hi[0] and lo[1] < v.co.y < hi[1]]
    bmesh.ops.delete(bm, geom=kill, context="VERTS")
    bm.to_mesh(parts[0][0].data)
    bm.free()


def srgb_img(path):
    im = bpy.data.images.load(str(path))
    im.colorspace_settings.name = "sRGB"
    return im


def toon_material(name, img):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    vt = nt.nodes.new("ShaderNodeVectorTransform")      # normal en espacio de cámara: la luz sigue a la cámara
    vt.vector_type = "NORMAL"
    vt.convert_from, vt.convert_to = "WORLD", "CAMERA"
    nt.links.new(geo.outputs["Normal"], vt.inputs[0])
    L = mathutils.Vector(TOON["light_dir"]).normalized()
    dot = nt.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = (L.x, L.y, -L.z)       # cámara de Blender mira a −Z: "hacia la cámara" = −Z en ese espacio
    nt.links.new(vt.outputs[0], dot.inputs[0])
    half = nt.nodes.new("ShaderNodeMath")
    half.operation = "MULTIPLY_ADD"
    half.inputs[1].default_value = 0.5
    half.inputs[2].default_value = 0.5
    nt.links.new(dot.outputs["Value"], half.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    r = TOON["ramp"]
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, (r[0], r[0], r[0], 1)
    els[1].position, els[1].color = 1 / 3, (r[1], r[1], r[1], 1)
    e = els.new(2 / 3)
    e.color = (r[2], r[2], r[2], 1)
    nt.links.new(half.outputs["Value"], ramp.inputs["Fac"])
    if img == "own":
        col = nt.nodes.new("ShaderNodeVertexColor")
        col.layer_name = "Col"
        cout = col.outputs["Color"]
    else:
        col = nt.nodes.new("ShaderNodeTexImage")
        col.image = srgb_img(img)
        col.interpolation = "Linear"
        cout = col.outputs["Color"]
    mul = nt.nodes.new("ShaderNodeVectorMath")
    mul.operation = "MULTIPLY"
    nt.links.new(cout, mul.inputs[0])
    nt.links.new(ramp.outputs["Color"], mul.inputs[1])
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.5
    pw = nt.nodes.new("ShaderNodeMath")
    pw.operation = "POWER"
    pw.inputs[1].default_value = TOON["rim"][1]
    nt.links.new(lw.outputs["Facing"], pw.inputs[0])
    k = nt.nodes.new("ShaderNodeMath")
    k.operation = "MULTIPLY"
    k.inputs[1].default_value = TOON["rim"][0]
    nt.links.new(pw.outputs["Value"], k.inputs[0])
    add = nt.nodes.new("ShaderNodeVectorMath")
    add.operation = "ADD"
    nt.links.new(mul.outputs["Vector"], add.inputs[0])
    nt.links.new(k.outputs["Value"], add.inputs[1])
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(add.outputs["Vector"], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


def pbr_material(name, img):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.8
    if img == "own":
        c = nt.nodes.new("ShaderNodeVertexColor")
        c.layer_name = "Col"
    else:
        c = nt.nodes.new("ShaderNodeTexImage")
        c.image = srgb_img(img)
    nt.links.new(c.outputs["Color"], bsdf.inputs["Base Color"])
    return m


outline = bpy.data.materials.new("outline")
outline.use_nodes = True
outline.use_backface_culling = True
nt = outline.node_tree
nt.nodes.clear()
o_ = nt.nodes.new("ShaderNodeOutputMaterial")
em = nt.nodes.new("ShaderNodeEmission")
em.inputs["Color"].default_value = (0.02, 0.015, 0.02, 1)
tr = nt.nodes.new("ShaderNodeBsdfTransparent")
geo = nt.nodes.new("ShaderNodeNewGeometry")
mx = nt.nodes.new("ShaderNodeMixShader")
nt.links.new(geo.outputs["Backfacing"], mx.inputs[0])      # Cycles: caras traseras del casco = transparentes
nt.links.new(em.outputs[0], mx.inputs[1])
nt.links.new(tr.outputs[0], mx.inputs[2])
nt.links.new(mx.outputs[0], o_.inputs["Surface"])

# ------------------------------------------------------------------ GLB (PBR + textura, sin contorno)
for i, (ob, tex) in enumerate(parts):
    ob.data.materials.clear()
    ob.data.materials.append(pbr_material(f"{A.name}_{i}", tex))
for o in sc.objects:
    o.select_set(o.type == "MESH")
bpy.ops.export_scene.gltf(filepath=str(OUT / f"{A.name}.glb"), use_selection=True, export_format="GLB",
                          export_image_format="AUTO", export_apply=True, export_materials="EXPORT")
tri = sum(sum(len(p.vertices) - 2 for p in ob.data.polygons) for ob, _ in parts)

# ------------------------------------------------------------------ toon + contorno
for i, (ob, tex) in enumerate(parts):
    ob.data.materials.clear()
    ob.data.materials.append(toon_material(f"toon_{i}", tex))
    ob.data.materials.append(outline)
    s = ob.modifiers.new("outline", "SOLIDIFY")
    s.thickness = -(0.0022 if infos[i]["tipo"] == "body" else 0.0012)
    s.offset = 1.0
    s.use_flip_normals = True
    s.use_rim = False
    s.material_offset = 1

sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = A.samples
sc.cycles.use_denoising = False
sc.cycles.max_bounces = 0
sc.cycles.transparent_max_bounces = 8
sc.view_settings.view_transform = "Standard"
sc.render.film_transparent = True
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
sc.world = bpy.data.worlds.new("w")


def ortho_cam(name, loc, rot, scale, rx, ry):
    c = bpy.data.cameras.new(name)
    c.type = "ORTHO"
    c.ortho_scale = scale
    c.clip_end = 100
    co = bpy.data.objects.new(name, c)
    sc.collection.objects.link(co)
    co.location, co.rotation_euler = loc, rot
    sc.camera = co
    sc.render.resolution_x, sc.render.resolution_y = rx, ry
    return co


def shot(tag):
    f = OUT / "r" / f"{A.name}_{tag}.png"
    sc.render.filepath = str(f)
    bpy.ops.render.render(write_still=True)
    return f


ppm, H = cam["ppm"], cam["alto_px"]
wf, ws = cam["corte_x"], None
sheet_w = None
im = bpy.data.images.load(str(ROOT / "docs/referencia" / INP["hoja"]))
sheet_w = im.size[0]
ws = sheet_w - wf
x0, y0, zt = cam["x0"], cam["y0"], cam["ztop"]
if infos[0]["tipo"] == "head" and not A.neck:
    pass
# vistas alineadas con la hoja (mismo píxel = mismo píxel de la hoja)
renders = {}
c = ortho_cam("front", (x0 + wf / 2 / ppm, -20, zt - H / 2 / ppm), (math.pi / 2, 0, 0), max(wf, H) / ppm, wf, H)
renders["front"] = shot("front")
FLIP = bool(cam.get("perfil_espejado"))
if FLIP:   # el perfil de la hoja mira a la izquierda: cámara en +X (cara a la izquierda), mismo centro
    c = ortho_cam("side", (20, y0 - ws / 2 / ppm, zt - H / 2 / ppm), (math.pi / 2, 0, math.pi / 2), max(ws, H) / ppm, ws, H)
else:
    c = ortho_cam("side", (-20, y0 - ws / 2 / ppm, zt - H / 2 / ppm), (math.pi / 2, 0, -math.pi / 2), max(ws, H) / ppm, ws, H)
renders["side"] = shot("side")

# encuadres: cabeza, espalda, manos
V = np.concatenate([np.array([ob.matrix_world @ v.co for v in ob.data.vertices]) for ob, _ in parts])
zmax, zmin = V[:, 2].max(), V[:, 2].min()
is_body = any(i["tipo"] == "body" for i in infos)
zn = ALT * (1 - NECK[A.who]) if is_body else zmin
hv = V[V[:, 2] > zn - 0.03]
hc = (hv.min(0) + hv.max(0)) / 2
hs = max(np.ptp(hv[:, 0]), np.ptp(hv[:, 1]), np.ptp(hv[:, 2])) * 1.25


def orbit(tag, ang_deg, center, size, rx=800, ry=800, elev=0.0):
    a = math.radians(ang_deg)       # 0 = frente (−Y); 90 = perfil (−X); 180 = espalda
    d = mathutils.Vector((-math.sin(a), -math.cos(a), 0))
    loc = mathutils.Vector(center) + d * 20 + mathutils.Vector((0, 0, elev))
    rot = (-d).to_track_quat("-Z", "Y").to_euler()
    ortho_cam(tag, loc, rot, size, rx, ry)
    return shot(tag)


SG = -1 if FLIP else 1   # ¾ y perfil del lado que muestra la hoja
for tag, ang in (("head_front", 0), ("head_34", 45 * SG), ("head_side", 90 * SG), ("head_back", 180)):
    renders[tag] = orbit(tag, ang, hc, hs)
if is_body:
    bc = ((V[:, 0].min() + V[:, 0].max()) / 2, (V[:, 1].min() + V[:, 1].max()) / 2, (zmax + zmin) / 2)
    for tag, ang in (("back", 180), ("back_34", 135 * SG), ("front_34", 45 * SG)):
        renders[tag] = orbit(tag, ang, bc, (zmax - zmin) * 1.08, 640, 1000)
    # manos: punta = punto más bajo del brazo (vértices en el 25 % más externo de cada lado, entre el 33 y el 75 % de la altura); el centro
    # del encuadre sube 6 cm desde la punta (el punto "más externo" caía en el puño de la manga)
    for side, sgn in (("hand_R", -1), ("hand_L", 1)):
        band = V[(sgn * V[:, 0] > 0) & (V[:, 2] > 0.33 * ALT) & (V[:, 2] < 0.75 * ALT)]
        if len(band) < 20:
            continue
        arm = band[sgn * band[:, 0] > 0.75 * (sgn * band[:, 0]).max()]   # brazo = el 25 % más externo del lado
        if len(arm) < 20:
            continue
        tip = arm[np.argmin(arm[:, 2])]
        hand = V[np.linalg.norm(V - tip, axis=1) < 0.12]
        ctr = (hand[:, 0].mean(), hand[:, 1].mean(), tip[2] + 0.06)
        renders[side] = orbit(side, 0, ctr, 0.26, 600, 600)
        renders[side + "_lado"] = orbit(side + "_lado", 90 if sgn < 0 else -90, ctr, 0.26, 600, 600)

# silueta final de la variante (alfa del render alineado) frente a la hoja
sil = {}
sh = np.array(im.pixels[:], dtype=np.float32).reshape(im.size[1], im.size[0], 4)[::-1]
for view, x_a, x_b in (("front", 0, wf), ("side", wf, sheet_w)):
    r = bpy.data.images.load(str(renders[view]))
    a = np.array(r.pixels[:], dtype=np.float32).reshape(r.size[1], r.size[0], 4)[::-1][..., 3] > 0.5
    m = sh[:, x_a:x_b, 3] > 0.5
    if not is_body:
        fb = np.where(sh[:, :wf, 3].max(1) > 0.5)[0]
        lim = fb.min() + int(json.loads((ROOT / "tools/avatars/gen/input/inputs.json").read_text())[A.who]["front"]["corte_cabeza"] * (fb.max() - fb.min()))
        m[lim:] = False
        a[lim:] = False
    sil[view] = {"iou": round(float((a & m).sum() / max(1, (a | m).sum())), 4), "dif_area_pct": round(100 * float((a ^ m).sum()) / max(1, m.sum()), 1)}

bpy.ops.wm.save_as_mainfile(filepath=str(OUT / f"{A.name}.blend"))
res = {"variante": A.name, "personaje": A.who, "partes": [i["variante"] for i in infos], "combinada": A.neck,
       "triangulos": tri, "silueta": sil, "color": "propio" if any(t == "own" for _, t in parts) else "proyectado",
       "renders": {k: str(v) for k, v in renders.items()}, "glb_bytes": (OUT / f"{A.name}.glb").stat().st_size}
(OUT / f"{A.name}.json").write_text(json.dumps(res, indent=1))
print("[finish]", json.dumps({k: res[k] for k in ("variante", "triangulos", "silueta", "glb_bytes")}), flush=True)
