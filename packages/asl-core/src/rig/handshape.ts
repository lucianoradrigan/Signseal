/**
 * Biblioteca de configuraciones de mano (I4, F2). Una configuración son ÁNGULOS por articulación (grados), no puntos:
 *  - dedos (Index, Middle, Ring, Little): [flexión MCP, abducción MCP, flexión PIP, flexión DIP]
 *  - pulgar: [flexión CMC, abducción CMC, giro (oposición) del metacarpiano, flexión MCP, flexión IP]
 * La convención de ejes es la del solver de I3 (`solveFinger`): flexión hacia la palma, abducción alrededor de la normal
 * de la palma; se espeja sola entre manos (el eje lateral cambia de signo con el lado).
 * La muñeca de cada letra va aparte (`HandOrient`: hacia dónde apuntan los dedos y hacia dónde mira la palma).
 */
import { BONE_INDEX as BI, BONES, type Side } from "./skeleton";
import { fk, type RigPose } from "./fk";
import { basis, cross, DEG, dot, norm, type Q, qaxis, qfromBasis, qinv, qmul, qrot, type V3 } from "./math";

export const HS_FINGERS = ["Index", "Middle", "Ring", "Little"] as const;
export type FingerAngles = [number, number, number, number];
export type ThumbAngles = [number, number, number, number, number];
export interface Handshape { fingers: Record<(typeof HS_FINGERS)[number], FingerAngles>; thumb: ThumbAngles }
/** orientación de la mano en el espacio del avatar (+Z hacia la cámara, +Y arriba, +X a la izquierda del avatar) */
export interface HandOrient { fingers: V3; palm: V3 }

/** límites anatómicos (grados) por parámetro, usados por el ajuste y por la validación */
export const HS_LIMITS = {
  finger: [[-20, 95], [-25, 25], [-5, 110], [-5, 90]] as [number, number][],
  thumb: [[-40, 75], [-45, 60], [-60, 60], [-20, 80], [-25, 90]] as [number, number][],
};

const sx = (side: Side) => (side === "left" ? 1 : -1);
function frame(side: Side, f: string, bone: number) {
  const r = norm(BONES[bone + 1].offset);
  const n0: V3 = f === "Thumb" ? norm([-0.35 * sx(side), -1, -0.6]) : [0, -1, 0];
  const sd = norm(cross(r, n0));
  return { r, sd, n: cross(sd, r) };
}

/** escribe en `pose` las rotaciones locales de los dedos de `side` según `hs` (no toca la muñeca) */
export function applyHandshape(pose: RigPose, side: Side, hs: Handshape) {
  for (const f of [...HS_FINGERS, "Thumb"] as const) {
    const segs = f === "Thumb" ? ["Metacarpal", "Proximal", "Distal"] : ["Proximal", "Intermediate", "Distal"];
    const a = f === "Thumb" ? hs.thumb : hs.fingers[f];
    const [flex, abd, twist, h1, h2] = f === "Thumb" ? (a as ThumbAngles) : [a[0], a[1], 0, a[2], a[3]];
    const bi0 = BI[`${side}${f}${segs[0]}`];
    const { r, sd, n } = frame(side, f, bi0);
    // abducción y giro son rotaciones alrededor de ejes que no cambian de signo al espejar: el ángulo sí (sx)
    pose.rot[bi0] = qmul(qmul(qaxis(n, abd * DEG * sx(side)), qaxis(sd, flex * DEG)), qaxis(r, twist * DEG * sx(side)));
    const mc = BI[`${side}${f}Metacarpal`];
    if (f !== "Thumb" && mc !== undefined) pose.rot[mc] = [0, 0, 0, 1];
    for (const [k, ang] of [[1, h1], [2, h2]] as const) {
      const bi = BI[`${side}${f}${segs[k]}`];
      const rk = norm(BONES[bi + 1].offset);
      pose.rot[bi] = qaxis(norm(cross(rk, n)), ang * DEG);
    }
  }
}

/** ángulos aproximados a partir de una pose (para inicializar la biblioteca desde el solver) */
export function extractHandshape(pose: RigPose, side: Side): Handshape {
  const out = { fingers: {} as Handshape["fingers"], thumb: [0, 0, 0, 0, 0] as ThumbAngles };
  const hinge = (q: Q, axis: V3) => 2 * Math.atan2(dot([q[0], q[1], q[2]], axis), q[3]) / DEG;
  for (const f of [...HS_FINGERS, "Thumb"] as const) {
    const segs = f === "Thumb" ? ["Metacarpal", "Proximal", "Distal"] : ["Proximal", "Intermediate", "Distal"];
    const bi0 = BI[`${side}${f}${segs[0]}`];
    const { r, sd, n } = frame(side, f, bi0);
    const d = qrot(pose.rot[bi0], r);
    const flex = Math.atan2(dot(d, n), Math.hypot(dot(d, r), dot(d, sd))) / DEG;
    const abd = Math.atan2(dot(d, sd), Math.abs(dot(d, r))) / DEG;
    const hs = [1, 2].map((k) => { const bi = BI[`${side}${f}${segs[k]}`]; return hinge(pose.rot[bi], norm(cross(norm(BONES[bi + 1].offset), n))); });
    const R = (x: number) => Math.round(x);
    if (f === "Thumb") out.thumb = [R(flex), R(abd), 0, R(hs[0]), R(hs[1])];
    else out.fingers[f] = [R(flex), R(abd), R(hs[0]), R(hs[1])];
  }
  return out;
}

/** dirección de los dedos y normal de la palma de la mano en reposo (T), en el marco del hueso */
function restOrient(side: Side): HandOrient {
  return { fingers: norm(BONES[BI[`${side}MiddleProximal`]].offset), palm: [0, -1, 0] };
}
const qOf = (o: HandOrient): Q => { const [x, y, z] = basis(norm(o.fingers), norm(o.palm)); return qfromBasis(x, y, z); };

/** rotación de MUNDO de la mano para una orientación dada */
export const handWorldFromOrient = (side: Side, o: HandOrient): Q => qmul(qOf(o), qinv(qOf(restOrient(side))));

/** orientación actual de la mano de `side` en `pose` */
export function orientOf(pose: RigPose, side: Side): HandOrient {
  const w = fk(pose).wq[BI[`${side}Hand`]], r = restOrient(side);
  return { fingers: qrot(w, r.fingers), palm: qrot(w, r.palm) };
}

/** pone la muñeca de `side` con la orientación `o` (local respecto del antebrazo) */
export function setHandOrient(pose: RigPose, side: Side, o: HandOrient) {
  const fw = fk(pose).wq[BI[`${side}LowerArm`]];
  pose.rot[BI[`${side}Hand`]] = qmul(qinv(fw), handWorldFromOrient(side, o));
}

/** espejo de una orientación (mano izquierda ↔ derecha): refleja X */
export const mirrorOrient = (o: HandOrient): HandOrient => ({ fingers: [-o.fingers[0], o.fingers[1], o.fingers[2]], palm: [-o.palm[0], o.palm[1], o.palm[2]] });

/**
 * Interpenetración: distancia mínima entre segmentos de dedos distintos (cápsulas de radio `rad`, en metros a escala
 * del avatar). Devuelve las parejas que se atraviesan (distancia < 2·rad − tolerancia).
 */
export function fingerCollisions(pts: V3[], rad = 0.0075, tol = 0.002): { a: string; b: string; d: number }[] {
  const segs: { name: string; f: number; k: number; p: V3; q: V3 }[] = [];
  const names = ["Thumb", "Index", "Middle", "Ring", "Little"];
  for (let f = 0; f < 5; f++) for (let k = 1; k < 4; k++) segs.push({ name: `${names[f]}${k}`, f, k, p: pts[f * 4 + k], q: pts[f * 4 + k + 1] });
  const out: { a: string; b: string; d: number }[] = [];
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const A = segs[i], B = segs[j];
    if (A.f === B.f) continue;
    if (A.f > 0 && B.f > 0 && Math.abs(A.f - B.f) === 1 && A.k === 1 && B.k === 1) continue;   // falanges proximales vecinas: se tocan en el nudillo
    const d = segDist(segs[i].p, segs[i].q, segs[j].p, segs[j].q);
    if (d < 2 * rad - tol) out.push({ a: segs[i].name, b: segs[j].name, d });
  }
  return out;
}
function segDist(p1: V3, q1: V3, p2: V3, q2: V3) {
  const d1: V3 = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]], d2: V3 = [q2[0] - p2[0], q2[1] - p2[1], q2[2] - p2[2]];
  const r: V3 = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b;
  let s = den > 1e-12 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
  let t = (b * s + f) / e;
  if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
  const x: V3 = [p1[0] + d1[0] * s - p2[0] - d2[0] * t, p1[1] + d1[1] * s - p2[1] - d2[1] * t, p1[2] + d1[2] * s - p2[2] - d2[2] * t];
  return Math.hypot(x[0], x[1], x[2]);
}
