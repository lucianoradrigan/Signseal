"""I5 → web: rig de una variante generada (TripoSG) con el esqueleto de I4, para animarla con los mismos clips.

blender -b tools/avatars/out/comic/<female|male>.blend --python rig_i5.py -- --who woman --mesh <variante>.glb --out DIR

1. Se abre el .blend cómic de I4 (esqueleto humanoide de 53 huesos + manos MPFB con dedos).
2. Se escala el esqueleto a la altura de la malla nueva y se le ajustan brazos, piernas, cuello y cabeza con medidas
   tomadas de la propia malla (cortes horizontales); los huesos se mueven con rotaciones mínimas (sin torcer el roll).
3. Las manos-mitón de la malla nueva se borran y se reemplazan por las manos de I4 (con dedos y pesos), llevadas
   rígidamente a la muñeca nueva.
4. Pesos automáticos (calor) para la malla nueva; se quitan pesos de brazo a lo que no es brazo (pelo, torso).
5. Exporta GLB (esqueleto + cuerpo texturado + manos). Sin shape keys de cara.
"""
import argparse
import json
import math
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--who", required=True)
ap.add_argument("--mesh", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--headcut", type=float, default=0.22)
ap.add_argument("--dump-proxy", default=None, help="npz con la ropa/pelo/piel de I4 llevados a la malla nueva (para adapt_tex.py)")   # fracción de la altura (desde arriba) donde termina la cabeza
A = ap.parse_args(a)
REP = {"variante": A.mesh, "personaje": A.who}


def log(*m):
    print("[rig_i5]", *m, flush=True)


rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
body = next(o for o in bpy.data.objects if o.type == "MESH" and o.name.endswith("_body"))
# frente de la cara de I4 (para ubicar la cabeza nueva en profundidad)
_hb = rig.data.bones["head"]
_bv = np.array([(body.matrix_world @ v.co)[:] for v in body.data.vertices])
F4 = float(_bv[(_bv[:, 2] > _hb.head_local.z + 0.02) & (_bv[:, 2] < _hb.head_local.z + 0.08) & (np.abs(_bv[:, 0]) < 0.03)][:, 1].min())
H4 = max((o.matrix_world @ Vector(c)).z for o in bpy.data.objects if o.type == "MESH" for c in o.bound_box)

# --- manos de I4: vértices del cuerpo pesados a mano/dedos (más un poco de antebrazo, que queda bajo el puño) --------
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.duplicate()
hands = bpy.context.active_object
hands.name = "hands_i4"
if hands.data.shape_keys:
    bpy.ops.object.shape_key_remove(all=True)
gi = {g.index: g.name for g in hands.vertex_groups}
HB = lambda n: n.endswith("Hand") or any(k in n for k in ("Thumb", "Index", "Middle", "Ring", "Little"))
wrist_rest = {s: rig.data.bones[f"{s}Hand"].head_local.copy() for s in ("left", "right")}
keep = []
for v in hands.data.vertices:
    wh = sum(g.weight for g in v.groups if HB(gi[g.group]))
    near = min((v.co - wrist_rest[s]).length for s in wrist_rest)
    keep.append(wh > 0.3 or (wh > 0.02 and near < 0.05) or near < 0.035)
bm = bmesh.new()
bm.from_mesh(hands.data)
bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[bm.verts[i] for i, k in enumerate(keep) if not k], context="VERTS")
bm.to_mesh(hands.data)
bm.free()
log("manos I4", len(hands.data.vertices), "vértices")

# --- proxy de pesos: piel (sin manos), ropa, pelo y zapatos de I4, en reposo, con sus pesos por hueso -------------
BN = [b.name for b in rig.data.bones]
BI_ = {n: i for i, n in enumerate(BN)}
PXv, PXt, PXw = [], [], []
PXo, PXuv = [], []   # por objeto: (nombre, desde, hasta); UV por esquina de triángulo
for o in bpy.data.objects:
    if o.type != "MESH" or o is hands or not o.vertex_groups:
        continue
    if not any(k in o.name for k in ("_body", "casualsuit", "long", "short", "hair", "shoes", "suit", "shirt", "pants", "jeans")) or any(k in o.name for k in ("eyebrow", "eyelash", "high-poly")):
        continue
    me = o.data
    me.calc_loop_triangles()
    g2b = {g.index: BI_.get(g.name) for g in o.vertex_groups}
    w = np.zeros((len(me.vertices), len(BN)), np.float32)
    for v in me.vertices:
        for g in v.groups:
            b = g2b.get(g.group)
            if b is not None:
                w[v.index, b] += g.weight
    off = sum(len(x) for x in PXv)
    PXv.append(np.array([(o.matrix_world @ v.co)[:] for v in me.vertices]))
    PXt.append(np.array([t.vertices[:] for t in me.loop_triangles]) + off)
    uvd = me.uv_layers.active.data if me.uv_layers.active else None
    PXuv.append(np.array([[uvd[l].uv[:] for l in t.loops] for t in me.loop_triangles], np.float32) if uvd else np.zeros((len(me.loop_triangles), 3, 2), np.float32))
    PXo.append((o.name, off, off + len(me.vertices), len(np.concatenate(PXuv[:-1])) if len(PXuv) > 1 else 0, len(np.concatenate(PXuv))))
    PXw.append(w)
PXv, PXt, PXw = np.concatenate(PXv), np.concatenate(PXt), np.concatenate(PXw)
PXw /= np.maximum(PXw.sum(1, keepdims=True), 1e-6)
log("proxy I4", len(PXv), "vértices,", len(PXt), "triángulos")

# --- fuera todo lo demás de I4 ------------------------------------------------------------------------------------------
for o in list(bpy.data.objects):
    if o.type == "MESH" and o is not hands:
        bpy.data.objects.remove(o, do_unlink=True)

# --- malla nueva ----------------------------------------------------------------------------------------------------------
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=A.mesh)
new = [o for o in bpy.data.objects if o not in before]
M = next(o for o in new if o.type == "MESH")
for o in new:
    if o is not M:
        bpy.data.objects.remove(o, do_unlink=True)
M.parent = None
M.data.transform(M.matrix_world)
M.matrix_world = Matrix.Identity(4)
M.name = f"{A.who}_3d_body"
for mt in M.data.materials:
    mt.name = "i5_body"
P = np.array([v.co[:] for v in M.data.vertices])
H = P[:, 2].max()
s = H / H4
REP.update({"altura_i4": round(H4, 4), "altura_nueva": round(float(H), 4), "escala": round(s, 4)})
log(f"altura I4 {H4:.3f} → nueva {H:.3f} (×{s:.3f})")


def slice_cluster(z, sgn, dz=0.012, outer=True):
    """corte horizontal en z del lado sgn; devuelve el centroide (x, y) del grupo más exterior (o el único)"""
    m = (np.abs(P[:, 2] - z) < dz) & (sgn * P[:, 0] > 0)
    q = P[m]
    if len(q) < 4:
        return None
    o = np.argsort(-sgn * q[:, 0])
    xs = sgn * q[o, 0]
    cut = len(xs)
    if outer:
        gaps = np.where(-np.diff(xs) > 0.012)[0]
        if len(gaps):
            cut = gaps[0] + 1
    g = q[o[:cut]]
    return np.array([g[:, 0].mean(), g[:, 1].mean(), z])


RS = 0.045 * H / 1.65   # radio de manga


YWIN = [None]   # ventana de profundidad del brazo (centro y, semiancho): excluye el pelo de la espalda


def arm_ellipse(Q, z, sg, dz=0.008):
    """sección del brazo en z: la mitad exterior (más allá del borde exterior − RS) no toca el torso; de su extensión
    en y salen el centro en y y el radio; el centro en x = borde exterior − radio"""
    q = Q[(np.abs(Q[:, 2] - z) < dz) & (sg * Q[:, 0] > 0)]
    if YWIN[0] is not None:
        q = q[np.abs(q[:, 1] - YWIN[0][0]) < YWIN[0][1]]
    if len(q) < 4:
        return None
    xo = (sg * q[:, 0]).max()
    d = 0.5 * RS                      # cuerda a d del borde exterior: r = (h² + d²) / 2d (círculo)
    reg = q[sg * q[:, 0] > xo - d]
    if len(reg) < 3:
        return None
    h = (reg[:, 1].max() - reg[:, 1].min()) / 2
    r = float(np.clip((h * h + d * d) / (2 * d), 0.03 * H / 1.65, 0.065 * H / 1.65))
    return np.array([sg * (xo - r), (reg[:, 1].max() + reg[:, 1].min()) / 2, z, r])


def arm_axis(z, sg):
    e = arm_ellipse(P, z, sg)
    return None if e is None else e[:3]


# --- esqueleto: escala + ajuste -----------------------------------------------------------------------------------------
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
EB = rig.data.edit_bones
for b in EB:
    b.use_connect = False
for b in EB:
    b.head *= s
    b.tail *= s
hv = hands.data.vertices
for v in hv:
    v.co *= s
PXv *= s
# profundidad: el cuerpo generado se centró con el pelo incluido y queda corrido en y respecto del esqueleto; se mide
# en la cadera (sin pelo): punto medio entre lo más adelante y lo más atrás, malla nueva vs proxy de I4
def mid_y(Q, z):
    q = Q[(np.abs(Q[:, 2] - z) < 0.015) & (np.abs(Q[:, 0]) < 0.12)]
    return (q[:, 1].min() + q[:, 1].max()) / 2
dy = float(np.median([mid_y(P, f * H) - mid_y(PXv, f * H) for f in (0.47, 0.5, 0.53)]))
for b in EB:
    b.head.y += dy
    b.tail.y += dy
for v in hv:
    v.co.y += dy
PXv[:, 1] += dy
REP["desfase_y_m"] = round(dy, 4)
YWIN[0] = (float(EB["leftUpperArm"].head.y), 0.11 * H / 1.65)
log("desfase y del esqueleto", round(dy, 4))
OLD = {b.name: b.matrix.copy() for b in EB}
side_x = {sd: (1 if EB[f"{sd}UpperArm"].head.x > 0 else -1) for sd in ("left", "right")}


def descendants(b):
    out = [b]
    for c in b.children:
        out += descendants(c)
    return out


def move_rigid(bones, R, pivot, to):
    """aplica a los huesos (y nada más) la transformación rígida: rotar R alrededor de pivot y llevar pivot a to"""
    T = Matrix.Translation(to) @ R.to_4x4() @ Matrix.Translation(-pivot)
    for b in bones:
        b.matrix = T @ b.matrix
    return T


def set_seg(b, h, t):
    """lleva el hueso a head h / tail t con la rotación mínima desde su dirección actual (conserva el roll relativo)"""
    d0 = (b.tail - b.head).normalized()
    d1 = (t - h).normalized()
    R = d0.rotation_difference(d1).to_matrix().to_4x4()
    m = b.matrix.copy()
    m = R @ Matrix.Translation(-m.translation) @ m
    m.translation = h
    b.matrix = m
    b.length = (t - h).length


fits = {}
for sd, sg in side_x.items():
    ua, la, hd = EB[f"{sd}UpperArm"], EB[f"{sd}LowerArm"], EB[f"{sd}Hand"]
    S = ua.head.copy()
    L1, L2 = (la.head - ua.head).length, (hd.head - la.head).length
    # mano de la malla: punto más bajo del brazo (franja lateral)
    band = P[(sg * P[:, 0] > 0) & (P[:, 2] > 0.33 * H) & (P[:, 2] < 0.75 * H)]
    arm = band[sg * band[:, 0] > 0.75 * (sg * band[:, 0]).max()]
    tip = arm[np.argmin(arm[:, 2])]
    hl = 0.108 * H
    W = arm_axis(tip[2] + hl, sg)
    # hombro: dentro de la malla (a 4,5 % de la altura del borde exterior a esa altura)
    S.z = min(S.z, H * (1 - A.headcut) - 0.045 * H / 1.65)   # hombro bajo el mentón (cuello corto del dibujo)
    xo = (sg * P[(np.abs(P[:, 2] - S.z) < 0.02) & (sg * P[:, 0] > 0)][:, 0]).max()
    S.x = sg * min(abs(S.x), xo - 0.045 * H / 1.65)
    r = L2 / (L1 + L2)
    E = arm_axis(W[2] + (S.z - W[2]) * r, sg)
    W, E = Vector(W), Vector(E)
    oldW, oldE = hd.head.copy(), la.head.copy()
    R = (oldW - oldE).normalized().rotation_difference((W - E).normalized()).to_matrix()
    hand_bones = descendants(hd)
    T = move_rigid(hand_bones, R, oldW, W)
    for v in hv:
        if sg * v.co.x > 0.02:
            v.co = T @ v.co
    set_seg(ua, S, E)
    set_seg(la, E, W)
    sh = EB[f"{sd}Shoulder"]
    sh.tail = S
    fits[sd] = {"hombro": [round(x, 3) for x in S], "codo": [round(x, 3) for x in E], "muñeca": [round(x, 3) for x in W],
                "dedo_mas_bajo_z": round(float(tip[2]), 3)}
    # piernas: tobillo y rodilla por cortes de la malla
    ul, ll, ft = EB[f"{sd}UpperLeg"], EB[f"{sd}LowerLeg"], EB[f"{sd}Foot"]
    K0, A0 = ll.head.copy(), ft.head.copy()
    An = slice_cluster(A0.z, sg, outer=False)
    Kn = slice_cluster(K0.z, sg, outer=False)
    if An is not None and Kn is not None:
        An, Kn = Vector(An), Vector(Kn)
        An.y = A0.y if abs(An.y - A0.y) > 0.06 else An.y
        Rf = (A0 - K0).normalized().rotation_difference((An - Kn).normalized()).to_matrix()
        move_rigid(descendants(ft), Rf, A0, An)
        set_seg(ul, ul.head.copy(), Kn)
        set_seg(ll, Kn, An)
        fits[sd].update({"rodilla": [round(x, 3) for x in Kn], "tobillo": [round(x, 3) for x in An]})

# cuello y cabeza: mentón a A.headcut de la altura desde arriba; centro del cuello por corte
zc = H * (1 - A.headcut)
neck, head = EB["neck"], EB["head"]
# profundidad: la del hueso de I4 corrida lo que se corre el frente de la cara (el centro del corte lo sesga el pelo)
fm = P[(P[:, 2] > zc + 0.03) & (P[:, 2] < zc + 0.09) & (np.abs(P[:, 0]) < 0.03)][:, 1].min()
ny = float(head.head.y + (fm - F4 * s))
hh = Vector((0, ny, zc + 0.01))
nh = neck.head.copy()
nh.z = min(nh.z, zc - 0.06 * H / 1.65)
nh.y = EB["upperChest"].tail.y if EB["upperChest"].tail.z < nh.z + 0.1 else nh.y
set_seg(neck, nh, hh)
EB["upperChest"].tail = nh
headtop = Vector((0, ny, H - 0.02))
set_seg(head, hh, headtop)
fits["cabeza"] = {"menton_z": round(zc, 3), "cabeza_y": round(ny, 3), "frente_cara_y": round(float(fm), 3)}
REP["ajuste"] = fits
NEW = {b.name: b.matrix.copy() for b in EB}
bpy.ops.object.mode_set(mode="OBJECT")
log("ajuste", json.dumps(fits))
# proxy de I4 llevado a la pose nueva (skinning lineal con new·old⁻¹ por hueso)
Tb = np.array([np.array(NEW[n] @ OLD[n].inverted()) for n in BN])          # (B, 4, 4)
Ph = np.c_[PXv, np.ones(len(PXv))]
PXd = np.einsum("vb,bij,vj->vi", PXw, Tb, Ph)[:, :3]
if A.dump_proxy:
    np.savez_compressed(A.dump_proxy, pos=PXd, rest=PXv / s, tris=PXt, uv=np.concatenate(PXuv), objs=np.array(json.dumps(PXo)))
    log("proxy guardado en", A.dump_proxy)

# --- borrar las manos-mitón de la malla nueva ----------------------------------------------------------------------------
bones = rig.data.bones
dele = np.zeros(len(P), bool)
for sd, sg in side_x.items():
    W = np.array(bones[f"{sd}Hand"].head_local)
    E = np.array(bones[f"{sd}LowerArm"].head_local)
    u = (W - E) / np.linalg.norm(W - E)
    t = (P - W) @ u
    rad = np.linalg.norm((P - W) - np.outer(t, u), axis=1)
    dele |= (t > -0.004) & (t < 0.25 * H / 1.65) & (rad < 0.085) & (sg * P[:, 0] > sg * W[0] - 0.035)
# color de piel de las manos del dibujo: textura de los mitones (proyectada de la hoja) antes de borrarlos
img = next((n.image for mt in M.data.materials if mt and mt.use_nodes for n in mt.node_tree.nodes if n.type == "TEX_IMAGE" and n.image), None)
skin = None
if img is not None:
    iw, ih = img.size
    px = np.array(img.pixels[:], np.float32).reshape(ih, iw, -1)
    uvl = M.data.uv_layers.active.data
    cs = []
    for poly in M.data.polygons:
        for li in poly.loop_indices:
            if dele[M.data.loops[li].vertex_index]:
                u, v = uvl[li].uv
                cs.append(px[min(ih - 1, max(0, int(v * ih))), min(iw - 1, max(0, int(u * iw))), :3])
    if cs:
        cs = np.array(cs)
        lum = cs.mean(1)
        cs = cs[(lum > np.percentile(lum, 40)) & (lum < np.percentile(lum, 95))]   # sin contornos ni brillos
        r_, g_, b_ = cs[:, 0], cs[:, 1], cs[:, 2]
        sk = (r_ > g_) & (g_ > b_) & (r_ - g_ > 0.08) & (r_ - g_ < 0.35) & (g_ - b_ > 0.03) & (r_ > 0.55)   # tono piel
        if sk.sum() > 20:
            cs = cs[sk]
        skin = np.median(cs, 0)
REP["piel_manos_srgb"] = None if skin is None else [round(float(x), 3) for x in skin]
bm = bmesh.new()
bm.from_mesh(M.data)
bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.where(dele)[0]], context="VERTS")
bm.to_mesh(M.data)
bm.free()
REP["vertices_mano_borrados"] = int(dele.sum())
log("mitones borrados:", int(dele.sum()), "vértices")

# --- pesos: transferidos del proxy de I4 deformado (punto más cercano de su superficie, baricéntrico) ----------------
# los brazos de la malla nueva están pegados al torso y el pelo es una sola pieza: el calor o la distancia a los huesos
# confunden manga y costado; la piel/ropa/pelo de I4 ya separan bien brazo, torso y pelo.
from mathutils.bvhtree import BVHTree
bm = bmesh.new()
bm.from_mesh(M.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
bm.to_mesh(M.data)
bm.free()
tree = BVHTree.FromPolygons([Vector(p) for p in PXd], [tuple(map(int, t)) for t in PXt])
Pn = np.array([v.co[:] for v in M.data.vertices])
WM = np.zeros((len(Pn), len(BN)), np.float32)
dist = np.zeros(len(Pn))
for i, p in enumerate(Pn):
    loc, nrm, fi, d = tree.find_nearest(Vector(p))
    t = PXt[fi]
    A_, B_, C_ = PXd[t[0]], PXd[t[1]], PXd[t[2]]
    v0, v1, v2 = B_ - A_, C_ - A_, np.array(loc) - A_
    d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
    den = d00 * d11 - d01 * d01
    if abs(den) < 1e-12:
        bc = np.array([1 / 3, 1 / 3, 1 / 3])
    else:
        bv = (d11 * d20 - d01 * d21) / den
        bw = (d00 * d21 - d01 * d20) / den
        bc = np.clip(np.array([1 - bv - bw, bv, bw]), 0, 1)
        bc /= bc.sum()
    WM[i] = bc @ PXw[t]
    dist[i] = d
# brazo = cilindro alrededor del eje hombro-codo-muñeca con el radio medido en la malla (borde exterior − eje). La manga
# de la malla generada está fundida con el costado: lo de dentro del cilindro es solo brazo, lo de fuera solo tronco, y
# bajo la axila se cortan las aristas entre ambos (más abajo) para que el brazo pueda separarse sin estirar el costado.
WM0 = WM.copy()
armv = np.zeros(len(Pn), bool)
side_of = np.zeros(len(Pn), int)
WA = np.zeros_like(WM)
WB = np.zeros_like(WM)
LOW = np.zeros(len(Pn), bool)
for sd, sg in side_x.items():
    S_, E_, W_ = (np.array(rig.data.bones[n].head_local) for n in (f"{sd}UpperArm", f"{sd}LowerArm", f"{sd}Hand"))
    dd = np.full(len(Pn), np.inf)
    cx = np.zeros(len(Pn))
    for p0, p1 in ((S_, E_), (E_, W_)):
        u = p1 - p0
        tt = np.clip(((Pn - p0) @ u) / (u @ u), 0, 1)
        c = p0 + np.outer(tt, u)
        dn = np.linalg.norm(Pn - c, axis=1)
        better = dn < dd
        dd = np.where(better, dn, dd)
        cx = np.where(better, c[:, 0], cx)
    # elipse del brazo por corte (cada 1 cm) sobre la malla actual, interpolada a cada vértice
    zs = np.arange(W_[2] - 0.02, S_[2] - 0.02, 0.01)
    tab = [arm_ellipse(Pn, z, sg) for z in zs]
    ok = np.array([t is not None for t in tab])
    zs = zs[ok]
    tab = np.array([t for t in tab if t is not None])
    cxz = np.interp(Pn[:, 2], zs, tab[:, 0])
    cyz = np.interp(Pn[:, 2], zs, tab[:, 1])
    rr = np.interp(Pn[:, 2], zs, tab[:, 3])
    rz = tab[:, 3]
    e2 = ((Pn[:, 0] - cxz) / rr) ** 2 + ((Pn[:, 1] - cyz) / (rr * 1.1)) ** 2
    m = (e2 < 1.2 ** 2) & (Pn[:, 2] < S_[2] - 0.03) & (Pn[:, 2] > W_[2] - 0.09 * H / 1.65) & (sg * Pn[:, 0] > 0)
    chain0 = [BI_[f"{sd}{k}"] for k in ("UpperArm", "LowerArm", "Hand")]
    m |= (WM0[:, chain0].sum(1) > 0.6) & (Pn[:, 2] < E_[2]) & (Pn[:, 2] > W_[2] - 0.09 * H / 1.65) & (sg * Pn[:, 0] > 0)
    armv |= m
    side_of[m] = sg
    chain = [BI_[f"{sd}{k}"] for k in ("UpperArm", "LowerArm", "Hand")]
    allarm = chain + [BI_[f"{sd}Shoulder"]] + [BI_[n] for n in BN if n.startswith(sd) and HB(n)]
    # versión "brazo" (solo cadena; la del proxy si la hay, si no por tramo) y versión "tronco" (sin brazo) para todo el
    # lado bajo el hombro; cada vértice toma una u otra según la clase de sus caras tras el corte
    low = (Pn[:, 2] < S_[2] - 0.03) & (sg * Pn[:, 0] > 0)
    rows = np.where(low)[0]
    sub = WM[np.ix_(rows, chain)]
    tot = sub.sum(1)
    seg = np.where(Pn[rows, 2] > E_[2], chain[0], chain[1])
    wa = np.zeros((len(rows), len(BN)), np.float32)
    for k in range(len(rows)):
        if tot[k] > 0.05:
            wa[k, chain] = sub[k] / tot[k]
        else:
            wa[k, seg[k]] = 1
    WA[rows] = wa
    wb = WM[rows].copy()
    wb[:, allarm] = 0
    WB[rows] = wb
    LOW[rows] = True
    REP[f"radio_brazo_{sd}_m"] = [round(float(x), 3) for x in rz[::3]]
WM[:, [BI_[n] for n in BN if any(k in n for k in ("Thumb", "Index", "Middle", "Ring", "Little"))]] = 0
# zona del hombro (por encima del corte): nada de brazo lejos del eje (pelo que cae sobre los hombros)
for sd in side_x:
    S_, E_ = (np.array(rig.data.bones[n].head_local) for n in (f"{sd}UpperArm", f"{sd}LowerArm"))
    u = E_ - S_
    tt = np.clip(((Pn - S_) @ u) / (u @ u), 0, 1)
    dd = np.linalg.norm(Pn - (S_ + np.outer(tt, u)), axis=1)
    hi = (Pn[:, 2] >= S_[2] - 0.03) & (dd > 0.085 * H / 1.65)
    cols = [BI_[f"{sd}{k}"] for k in ("UpperArm", "LowerArm", "Hand")]
    WM[np.ix_(hi, cols)] = 0

# corte manga/costado por caras: cara "brazo" si la mayoría de sus vértices lo son; se abren las aristas entre caras de
# distinta clase bajo la axila (el hombro sigue unido)
zsh = min(rig.data.bones[f"{sd}UpperArm"].head_local.z for sd in side_x) - 0.07 * H / 1.65
bm = bmesh.new()
bm.from_mesh(M.data)
bm.verts.ensure_lookup_table()
orig = bm.verts.layers.int.new("orig")
for v in bm.verts:
    v[orig] = v.index
fcls = {}
for f in bm.faces:
    fcls[f] = sum(armv[v.index] for v in f.verts) * 2 > len(f.verts)
cut = [e for e in bm.edges if len(e.link_faces) == 2 and fcls[e.link_faces[0]] != fcls[e.link_faces[1]]
       and max(v.co.z for v in e.verts) < zsh]
bmesh.ops.split_edges(bm, edges=cut)
bm.verts.ensure_lookup_table()
vo, vc = [], []
for v in bm.verts:
    fs = [fcls.get(f) for f in v.link_faces]
    vo.append(v[orig])
    vc.append(1 if fs and all(fs) else (0 if fs and not any(fs) else -1))
bm.to_mesh(M.data)
bm.free()
REP["aristas_cortadas_manga"] = len(cut)
log("aristas cortadas manga/costado:", len(cut))

# 4 huesos por vértice, normalizado; sin peso → upperChest
for gname in BN:
    M.vertex_groups.new(name=gname)
fixed = 0
for i, (o, c) in enumerate(zip(vo, vc)):
    if LOW[o] and c == 1:
        row = WA[o]
    elif LOW[o] and c == 0:
        row = WB[o]
    elif LOW[o]:
        row = WA[o] if armv[o] else WB[o]
    else:
        row = WM[o]
    tp = np.argsort(-row)[:4]
    ws = row[tp]
    if ws.sum() < 1e-4:
        M.vertex_groups["upperChest"].add([i], 1.0, "REPLACE")
        fixed += 1
        continue
    ws = ws / ws.sum()
    for b_, w in zip(tp, ws):
        if w > 1e-3:
            M.vertex_groups[BN[b_]].add([i], float(w), "REPLACE")
# restos de las manos-mitón: vértices sin peso propio por debajo de las muñecas → fuera
zw = max(rig.data.bones[f"{sd}Hand"].head_local.z for sd in side_x)
gi_uc = M.vertex_groups["upperChest"].index
junk = [v.index for v in M.data.vertices if v.co.z < zw + 0.02 and len(v.groups) == 1 and v.groups[0].group == gi_uc]
bm = bmesh.new()
bm.from_mesh(M.data)
bm.verts.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[bm.verts[i] for i in junk], context="VERTS")
# piezas sueltas chicas (hilos que quedan al cortar)
bm.verts.ensure_lookup_table()
seen = set()
small = []
for v in bm.verts:
    if v.index in seen:
        continue
    comp, st = [], [v]
    seen.add(v.index)
    while st:
        x = st.pop()
        comp.append(x)
        for e in x.link_edges:
            o = e.other_vert(x)
            if o.index not in seen:
                seen.add(o.index)
                st.append(o)
    if len(comp) < 200:
        small += comp
bmesh.ops.delete(bm, geom=small, context="VERTS")
bm.to_mesh(M.data)
bm.free()
REP["restos_borrados"] = len(junk) + len(small)
log("restos borrados:", len(junk), "+ piezas sueltas", len(small))
M.parent = rig
M.matrix_parent_inverse = Matrix.Identity(4)
mo = M.modifiers.new("Armature", "ARMATURE")
mo.object = rig
REP["sin_peso"] = fixed
REP["distancia_proxy_mediana_m"] = round(float(np.median(dist)), 4)
REP["distancia_proxy_p95_m"] = round(float(np.percentile(dist, 95)), 4)
REP["vertices_brazo"] = int(armv.sum())
log("pesos transferidos; cerca del brazo", int(armv.sum()), "; sin peso", fixed, "; distancia al proxy mediana/p95", REP["distancia_proxy_mediana_m"], REP["distancia_proxy_p95_m"])

# color de vértice blanco (el material toon de la web multiplica textura × color de vértice)
ca = M.data.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
ca.data.foreach_set("color", np.ones(len(ca.data) * 4, np.float32))
M.data.color_attributes.active_color = ca
M.data.color_attributes.render_color_index = M.data.color_attributes.find("Col")
for o in (M, hands):
    o.parent = rig
    if not any(m.type == "ARMATURE" for m in o.modifiers):
        mo = o.modifiers.new("Armature", "ARMATURE")
        mo.object = rig
    o.modifiers[[m.type for m in o.modifiers].index("ARMATURE")].object = rig
# manos de I4 teñidas con la piel del dibujo (se conserva el relieve de luminancia de I4: uñas, nudillos)
if skin is not None and hands.data.color_attributes:
    ca_h = hands.data.color_attributes.active_color or hands.data.color_attributes[0]
    hc = np.array([c.color_srgb[:] for c in ca_h.data], np.float32)
    l = hc[:, :3].mean(1)
    k = np.clip(l / max(np.median(l), 1e-3), 0.75, 1.15)
    for c, kk in zip(ca_h.data, k):
        c.color_srgb = (*np.clip(skin * kk, 0, 1), 1.0)
REP["triangulos"] = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (M, hands))

# --- prueba de deformación (render) y exportación -------------------------------------------------------------------------
import os
os.makedirs(A.out, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(A.out, f"{A.who}_3d.blend"))
out = os.path.join(A.out, f"{A.who}_3d.raw.glb")
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=False, export_morph=False,
                          export_skins=True, export_animations=False, export_extras=False, export_vertex_color="ACTIVE")
REP["glb_raw"] = out
REP["bytes_raw"] = os.path.getsize(out)
json.dump(REP, open(os.path.join(A.out, f"{A.who}_3d.json"), "w"), indent=1, ensure_ascii=False)
log("exportado", out, REP["bytes_raw"], "bytes,", REP["triangulos"], "triángulos")
