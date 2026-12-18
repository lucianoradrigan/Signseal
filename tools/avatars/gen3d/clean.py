"""I5 F3 etapa 1 (Blender): limpieza + alineación con la hoja + datos para proyectar colores.

blender -b --factory-startup --python clean.py -- --mesh raw.glb --who woman --kind body|head --out DIR/NAME
  [--tris 40000] [--voxel 0.003] [--keep-color]

Convenciones: Z arriba (glTF Y arriba al importar), la persona mira a −Y. Cámara de frente en −Y (derecha = +X),
de perfil en −X (derecha = −Y: la cara queda a la derecha, como en la hoja). Las cámaras se construyen para que cada
píxel del render coincida con un píxel de la mitad correspondiente de la hoja (misma escala que la hoja).
Escala real: altura supuesta por personaje (ALTURA), la hoja fija los px por metro.
Salida: NAME.blend, NAME.json (métricas), NAME_{pos,nrm}.npy (horneado 2K), NAME_depth_{front,side,sideR}.npy,
NAME_sil_{front,side}.png
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import mathutils
import mathutils.kdtree
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
argv = sys.argv[sys.argv.index("--") + 1:]
ap = argparse.ArgumentParser()
ap.add_argument("--mesh", required=True)
ap.add_argument("--who", required=True)
ap.add_argument("--kind", default="body")
ap.add_argument("--out", required=True)
ap.add_argument("--tris", type=int, default=0)
ap.add_argument("--voxel", type=float, default=0.0)
ap.add_argument("--tex", type=int, default=2048)
ap.add_argument("--keep-color", action="store_true")
ap.add_argument("--rot", help="rotación fija (JSON 3×3); la convención de ejes es fija por herramienta: las cabezas usan la del cuerpo")
ap.add_argument("--no-remesh", action="store_true")   # solo para probar con mallas abiertas
A = ap.parse_args(argv)
OUT = Path(A.out)
OUT.parent.mkdir(parents=True, exist_ok=True)
ALTURA = {"woman": 1.65, "man": 1.76}          # D-I5: altura supuesta (la hoja no da medidas absolutas)
INP = json.loads((ROOT / "tools/avatars/gen/input/inputs.json").read_text())[A.who]
SHEET = ROOT / "docs/referencia" / INP["hoja"]
CUTS = {"woman": (0.22, 0.17, 0.51), "man": (0.23, 0.20, 0.55)}
TRIS = A.tris or (40000 if A.kind == "body" else 20000)
VOX = A.voxel or (0.003 if A.kind == "body" else 0.0012)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ------------------------------------------------------------------ hoja: máscaras por vista en píxeles de la hoja
img = bpy.data.images.load(str(SHEET))
W, H = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)[::-1]      # fila 0 = arriba
cut = INP["corte_x"]
SH = {"front": px[:, :cut], "side": px[:, cut:]}
FLIP = INP.get("perfil_mira", "derecha") == "izquierda"
if FLIP:   # todo el pipeline trabaja con la cara a la derecha en el perfil: se espeja la mitad de perfil de la hoja
    SH["side"] = SH["side"][:, ::-1]
MASK = {k: v[..., 3] > 0.5 for k, v in SH.items()}


def bbox(m):
    ys, xs = np.where(m)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


fb = bbox(MASK["front"])
fig_h = fb[3] - fb[1]
PPM = fig_h / ALTURA[A.who]                      # píxeles de hoja por metro

# ------------------------------------------------------------------ importar y unir
bpy.ops.import_scene.gltf(filepath=A.mesh)
meshes = [o for o in sc.objects if o.type == "MESH"]
for o in meshes:
    if o.data.shape_keys:
        o.shape_key_clear()
    o.modifiers.clear()
    o.parent = None
for o in sc.objects:
    o.select_set(o in meshes)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
for o in list(sc.objects):
    if o != ob:
        bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
tri_raw = sum(len(p.vertices) - 2 for p in ob.data.polygons)

# piezas sueltas: se quitan las de < 0,5 % de los vértices (ruido); se conservan aros, gafas…
bm = bmesh.new()
bm.from_mesh(ob.data)
seen, parts = set(), []
for v in bm.verts:
    if v.index in seen:
        continue
    stack, comp = [v], []
    seen.add(v.index)
    while stack:
        a = stack.pop()
        comp.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b.index not in seen:
                seen.add(b.index)
                stack.append(b)
    parts.append(comp)
nv = len(bm.verts)
kill = [] if A.no_remesh else [v for c in parts if len(c) < 0.005 * nv for v in c]
bmesh.ops.delete(bm, geom=kill, context="VERTS")
bm.to_mesh(ob.data)
bm.free()
n_parts, n_kill = len(parts), sum(1 for c in parts if len(c) < 0.005 * nv)

# ------------------------------------------------------------------ cámaras alineadas con la hoja


def cam_for(view, x0w, ztop, y0w=0.0, w_px=None):
    """Cámara ortográfica cuyo píxel (i, j) = píxel (i, j) de la mitad `view` de la hoja."""
    wpx = SH["front" if view == "front" else "side"].shape[1]
    cam = bpy.data.cameras.new(view)
    cam.type = "ORTHO"
    cam.ortho_scale = max(wpx, H) / PPM
    co = bpy.data.objects.new("cam_" + view, cam)
    sc.collection.objects.link(co)
    cx, cz = wpx / 2 / PPM, ztop - H / 2 / PPM
    if view == "front":
        co.location = (x0w + cx, -20, cz)
        co.rotation_euler = (math.pi / 2, 0, 0)
    elif view == "side":                          # en −X, derecha = −Y
        co.location = (-20, y0w - cx, cz)
        co.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    else:                                         # sideR: en +X, derecha = +Y (se guarda espejado)
        co.location = (20, y0w - cx, cz)
        co.rotation_euler = (math.pi / 2, 0, math.pi / 2)
    cam.clip_end = 100
    sc.render.resolution_x, sc.render.resolution_y = wpx, H
    sc.render.resolution_percentage = 100
    return co


def setup_render():
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 1
    sc.cycles.use_denoising = False
    sc.cycles.pixel_filter_type = "BOX"
    sc.cycles.filter_width = 0.01
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "OPEN_EXR"
    sc.render.image_settings.color_depth = "32"
    sc.render.image_settings.color_mode = "RGBA"


def emit_material(kind):
    m = bpy.data.materials.new("emit_" + kind)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    e = nt.nodes.new("ShaderNodeEmission")
    g = nt.nodes.new("ShaderNodeNewGeometry")
    nt.links.new(g.outputs["Position" if kind == "pos" else "Normal"], e.inputs["Color"])
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def render_pos(cam, tag):
    """Render de la posición del mundo (EXR) → (H, W, 4): xyz + cobertura."""
    sc.camera = cam
    sc.render.resolution_x = SH["front" if cam.name == "cam_front" else "side"].shape[1]
    sc.render.resolution_y = H
    f = str(OUT) + f"_r_{tag}.exr"
    sc.render.filepath = f
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f)
    a = np.array(im.pixels[:], dtype=np.float32).reshape(im.size[1], im.size[0], 4)[::-1].copy()
    bpy.data.images.remove(im)
    Path(f).unlink()
    return a


def iou(a, b):
    return float((a & b).sum() / max(1, (a | b).sum()))


setup_render()
ob.data.materials.clear()
ob.data.materials.append(emit_material("pos"))

# ------------------------------------------------------------------ orientación: 24 rotaciones alineadas a los ejes
# (cada herramienta exporta con su propia convención de "arriba" y "frente"); se elige por IoU frente + perfil.
# Poda: primero se elige el eje "arriba" por el IoU del frente con el giro de la figura más alta; luego los 4 giros.
import itertools
ROTS = []
for perm in itertools.permutations(range(3)):
    for sg in itertools.product((1, -1), repeat=3):
        M = np.zeros((3, 3))
        for i, j in enumerate(perm):
            M[i, j] = sg[i]
        if np.linalg.det(M) > 0:
            ROTS.append(M)
v = np.array([p.co[:] for p in ob.data.vertices])
# 1) eje arriba: el que da la figura con proporción más parecida a la hoja (alto/ancho del frente)
sheet_ratio = fig_h / (fb[2] - fb[0])
ups = {}
for k, M in enumerate(ROTS):
    vv = v @ M.T
    up = tuple(M[2])
    r = np.ptp(vv[:, 2]) / max(np.ptp(vv[:, 0]), 1e-6)
    ups.setdefault(up, (abs(np.log(r / sheet_ratio)), k))
cands = sorted(ups.values())[:2]          # los 2 ejes "arriba" más plausibles
cand_ks = [k for k, M in enumerate(ROTS) if tuple(M[2]) in {tuple(ROTS[c[1]][2]) for c in cands}]
if A.rot:
    RF = np.array(json.loads(A.rot), dtype=float)
    cand_ks = [k for k, M in enumerate(ROTS) if np.allclose(M, RF)]
best = None
for k in cand_ks:
    R = mathutils.Matrix(ROTS[k].tolist()).to_4x4()
    vv = v @ ROTS[k].T
    s = ALTURA[A.who] / np.ptp(vv[:, 2]) if A.kind == "body" else None
    if A.kind == "head":   # la cabeza se ajusta al alto de su recorte en la hoja
        hb = bbox(MASK["front"][: fb[1] + int(CUTS[A.who][0] * fig_h)])
        s = (hb[3] - hb[1]) / PPM / np.ptp(vv[:, 2])
    vv = vv * s
    best_k = {}
    for view in ("front", "side"):
        m = MASK[view]
        b = bbox(m if A.kind == "body" else m[: fb[1] + int(CUTS[A.who][0] * fig_h)])
        ax = 0 if view == "front" else 1
        lo, hi = vv[:, ax].min(), vv[:, ax].max()
        ztop = vv[:, 2].max() + b[1] / PPM
        if view == "front":
            x0 = (lo + hi) / 2 - (b[0] + b[2]) / 2 / PPM
            cam = cam_for("front", x0, ztop)
        else:   # píxel = (y0 − y)·PPM → centro: y0 = centro_y + centro_px/PPM
            y0 = (lo + hi) / 2 + (b[0] + b[2]) / 2 / PPM
            cam = cam_for("side", 0, ztop, y0w=y0)
        ob.matrix_world = mathutils.Matrix.Diagonal((s, s, s, 1)) @ R
        r = render_pos(cam, f"o{k}{view}")
        best_k[view] = iou(r[..., 3] > 0.5, m)
        bpy.data.objects.remove(cam, do_unlink=True)
    score = best_k["front"] + best_k["side"]
    print(f"[gen3d] rotación {k} (arriba = {tuple(int(x) for x in ROTS[k][2])}): IoU frente {best_k['front']:.3f} perfil {best_k['side']:.3f}", flush=True)
    if best is None or score > best[0]:
        best = (score, k, s, best_k)
_, K, S, _ = best
ob.matrix_world = mathutils.Matrix.Diagonal((S, S, S, 1)) @ mathutils.Matrix(ROTS[K].tolist()).to_4x4()
bpy.ops.object.select_all(action="DESELECT")
ob.select_set(True)
bpy.context.view_layer.objects.active = ob
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# pies en z = 0 (cuerpo); la cabeza se ubica en su altura dentro de la figura
v = np.array([p.co[:] for p in ob.data.vertices])
if A.kind == "body":
    ob.data.transform(mathutils.Matrix.Translation((-(v[:, 0].min() + v[:, 0].max()) / 2, -(v[:, 1].min() + v[:, 1].max()) / 2, -v[:, 2].min())))
else:
    hb = bbox(MASK["front"][: fb[1] + int(CUTS[A.who][0] * fig_h)])
    ztop_head = ALTURA[A.who] - (hb[1] - fb[1]) / PPM
    # en el sistema del cuerpo: x = 0 en el centro de la figura de frente, y = 0 en el centro de la figura de perfil
    sb_ = bbox(MASK["side"])
    hs_ = bbox(MASK["side"][: fb[1] + int(CUTS[A.who][0] * fig_h)])
    hx = ((hb[0] + hb[2]) / 2 - (fb[0] + fb[2]) / 2) / PPM
    # perfil (píxel = (y0 − y)·PPM, cara a la derecha): el punto más adelantado de la malla (y mínima) va al borde
    # derecho de la cabeza en la hoja; con relieves finos (TripoSR) el centro de la caja no es el centro de la cabeza
    y_face = ((sb_[0] + sb_[2]) / 2 - hs_[2]) / PPM
    ob.data.transform(mathutils.Matrix.Translation((hx - (v[:, 0].min() + v[:, 0].max()) / 2, y_face - v[:, 1].min(), ztop_head - v[:, 2].max())))

# ------------------------------------------------------------------ remallado limpio: voxel (cierra agujeros) + decimado
if A.keep_color and ob.data.color_attributes:
    ob.data.color_attributes[0].name = "Col"
    src = ob.copy()
    src.data = ob.data.copy()
    sc.collection.objects.link(src)
    src.hide_render = True
else:
    src = None
if not A.no_remesh:
    md = ob.modifiers.new("remesh", "REMESH")
    md.mode = "VOXEL"
    md.voxel_size = VOX
    md.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier="remesh")
nt_ = sum(len(p.vertices) - 2 for p in ob.data.polygons)
if nt_ > TRIS:
    md = ob.modifiers.new("dec", "DECIMATE")
    md.ratio = TRIS / nt_ * 0.995
    md.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier="dec")
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.normals_make_consistent(inside=False)   # normales hacia afuera (la proyección depende de ellas)
bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.object.shade_smooth()
if src:   # TripoSR: el color de vértice original pasa al remallado (para la variante "color propio")
    # color propio → vértice más cercano de la malla original (kd-tree); el modificador DataTransfer no dejaba nada
    ca = src.data.color_attributes["Col"]
    sc_ = np.zeros(len(ca.data) * 4, np.float32)
    ca.data.foreach_get("color", sc_)
    sc_ = sc_.reshape(-1, 4)
    if ca.domain == "CORNER":   # promedio por vértice de las esquinas
        vi = np.zeros(len(src.data.loops), np.int64)
        src.data.loops.foreach_get("vertex_index", vi)
        acc = np.zeros((len(src.data.vertices), 4))
        np.add.at(acc, vi, sc_)
        cnt = np.bincount(vi, minlength=len(src.data.vertices))[:, None]
        sc_ = acc / np.maximum(cnt, 1)
    kd = mathutils.kdtree.KDTree(len(src.data.vertices))
    for i, v_ in enumerate(src.data.vertices):
        kd.insert(src.matrix_world @ v_.co, i)
    kd.balance()
    dst = np.array([sc_[kd.find(ob.matrix_world @ v_.co)[1]] for v_ in ob.data.vertices], np.float32)
    na = ob.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    na.data.foreach_set("color", dst.ravel())
    bpy.data.objects.remove(src, do_unlink=True)
tri = sum(len(p.vertices) - 2 for p in ob.data.polygons)

# ------------------------------------------------------------------ silueta final y métrica (frente y perfil)
v = np.array([p.co[:] for p in ob.data.vertices])
ztop_fig = ALTURA[A.who] + fb[1] / PPM                      # z del borde superior de la hoja
xc_px = (fb[0] + fb[2]) / 2
x0 = 0 - xc_px / PPM                                          # el cuerpo está centrado en x = 0
sb = bbox(MASK["side"])
y0 = 0 + (sb[0] + sb[2]) / 2 / PPM
# perfil derecho (+X): mismo centro que el izquierdo; su render se espeja al guardarlo para que la columna i
# corresponda a y = y0 − i/PPM en las dos vistas de perfil (la hoja de perfil vale para los dos lados por simetría)
cams = {"front": cam_for("front", x0, ztop_fig), "side": cam_for("side", 0, ztop_fig, y0w=y0),
        "sideR": cam_for("sideR", 0, ztop_fig, y0w=y0)}
metric = {}
for view in ("front", "side", "sideR"):
    r = render_pos(cams[view], view)
    if view == "sideR":
        r = r[:, ::-1].copy()
    np.save(str(OUT) + f"_depth_{view}.npy", r)
    if view == "sideR":
        continue
    sil = r[..., 3] > 0.5
    m = MASK[view].copy()
    if A.kind == "head":   # solo la zona de la cabeza de la hoja
        lim = fb[1] + int(CUTS[A.who][0] * fig_h)
        m[lim:] = False
        sil = sil.copy()
        sil[lim:] = False
    metric[view] = {"iou": round(iou(sil, m), 4), "dif_area_pct": round(100 * (sil ^ m).sum() / max(1, m.sum()), 1)}
    vis = np.zeros(sil.shape + (3,), np.uint8)
    vis[m & sil] = (200, 200, 200)
    vis[m & ~sil] = (230, 80, 60)
    vis[~m & sil] = (60, 110, 230)
    rgba = np.concatenate([vis / 255.0, np.ones(sil.shape + (1,))], -1)[::-1].astype(np.float32)
    im = bpy.data.images.new("sil", sil.shape[1], sil.shape[0], alpha=True)
    im.pixels[:] = rgba.ravel()
    im.filepath_raw = str(OUT) + f"_sil_{view}.png"
    im.file_format = "PNG"
    im.save()
    bpy.data.images.remove(im)

# ------------------------------------------------------------------ UV + horneado de posición y normal (2K)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, scale_to_bounds=True)
bpy.ops.object.mode_set(mode="OBJECT")
sc.cycles.samples = 1
for kind in ("pos", "nrm"):
    ob.data.materials.clear()
    mat = emit_material(kind)
    ob.data.materials.append(mat)
    imb = bpy.data.images.new(f"bake_{kind}", A.tex, A.tex, float_buffer=True, alpha=True)
    imb.generated_color = (0, 0, 0, 0)
    n = mat.node_tree.nodes.new("ShaderNodeTexImage")
    n.image = imb
    mat.node_tree.nodes.active = n
    sc.render.bake.margin = 0
    sc.render.bake.use_clear = True
    bpy.ops.object.bake(type="EMIT")
    arr = np.array(imb.pixels[:], dtype=np.float32).reshape(A.tex, A.tex, 4)
    np.save(str(OUT) + f"_{kind}.npy", arr)
# cobertura: un horneado de emisión blanca marca los téxeles usados
ob.data.materials.clear()
mat = bpy.data.materials.new("white")
mat.use_nodes = True
nt = mat.node_tree
nt.nodes.clear()
o_ = nt.nodes.new("ShaderNodeOutputMaterial")
e_ = nt.nodes.new("ShaderNodeEmission")
e_.inputs["Color"].default_value = (1, 1, 1, 1)
nt.links.new(e_.outputs[0], o_.inputs[0])
ob.data.materials.append(mat)
imb = bpy.data.images.new("bake_cov", A.tex, A.tex, alpha=True)
imb.generated_color = (0, 0, 0, 1)
n = nt.nodes.new("ShaderNodeTexImage")
n.image = imb
nt.nodes.active = n
bpy.ops.object.bake(type="EMIT")
cov = np.array(imb.pixels[:], dtype=np.float32).reshape(A.tex, A.tex, 4)[..., 0] > 0.5
np.save(str(OUT) + "_cov.npy", cov)

ob.data.materials.clear()
ob.name = OUT.name
for o in list(sc.objects):
    if o.type == "CAMERA":
        bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT) + ".blend")
info = {"variante": OUT.name, "personaje": A.who, "tipo": A.kind, "malla_origen": A.mesh, "rotacion": ROTS[K].astype(int).tolist(),
        "escala": round(S, 5), "altura_m": ALTURA[A.who], "px_por_metro": round(PPM, 2),
        "piezas": n_parts, "piezas_quitadas": n_kill, "triangulos_crudo": tri_raw, "voxel_m": VOX, "triangulos": tri,
        "silueta": metric, "textura": A.tex,
        "cam": {"x0": x0, "y0": y0, "ztop": ztop_fig, "ppm": PPM, "corte_x": cut, "alto_px": H, "perfil_espejado": bool(FLIP)}, "color_propio": bool(A.keep_color)}
Path(str(OUT) + ".json").write_text(json.dumps(info, indent=1))
print("[gen3d]", json.dumps(info), flush=True)
