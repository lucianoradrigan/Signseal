/**
 * I7: mano base (no dominante) en señas que se hacen sobre la otra mano (CLEAN, READ, SHOP, NIGHT…).
 * Las plantillas de asl-signs traen bien solo la mano dominante; aquí, con la fonología de ASL-LEX (forma de la mano
 * base y lugar de contacto), se decide la forma y la orientación de la mano base, y con las poses del clip, dónde
 * ponerla: bajo el tramo más bajo del recorrido de la mano dominante levantada.
 */
import { BONE_INDEX as BI, fk, type RigPose } from "@signseal/asl-core";
import { HAND_SHAPES, type HandAngles } from "./spec";

export type Side = "left" | "right";
export type PalmDir = "up" | "down" | "in";
export interface Phonology { sign_type?: string | null; major_location?: string | null; minor_location?: string | null; handshape?: string | null; nondominant_handshape?: string | null }
export interface BaseHandSpec { shape: HandAngles; palm: PalmDir }

const CURL: [number, number, number, number] = [90, 100, 60, 0];
const SHAPES: Record<string, HandAngles> = {
  B: HAND_SHAPES.B_flat, flat_b: HAND_SHAPES.B_flat, open_b: HAND_SHAPES.B_flat,
  "5": HAND_SHAPES["5_open"], flatspread_5: HAND_SHAPES["5_open"],
  C: HAND_SHAPES.C_cup, c: HAND_SHAPES.C_cup,
  a: HAND_SHAPES.A_fist, A: HAND_SHAPES.A_fist,
  "1": { thumb: [10, 20, 10, 5], index: [0, 0, 0, 0], middle: CURL, ring: CURL, little: CURL },
  h: { thumb: [10, 20, 10, 5], index: [0, 0, 0, 0], middle: [0, 0, 0, 0], ring: CURL, little: CURL },
};

/** null si la seña no se apoya en la otra mano o no conocemos la forma de la mano base */
export function baseHandSpec(f: Phonology | null | undefined): BaseHandSpec | null {
  if (!f || f.major_location !== "Hand") return null;
  if (!/^Asymmetrical|^DominanceViolation/.test(f.sign_type ?? "")) return null;
  const hs = f.nondominant_handshape && SHAPES[f.nondominant_handshape] ? f.nondominant_handshape : f.handshape ?? "";
  const shape = SHAPES[hs] ?? HAND_SHAPES.B_flat;
  // contacto en la palma o el talón: palma arriba; en el dorso: palma abajo; en dedos o canto: palma hacia el centro
  const loc = f.minor_location ?? "";
  const palm: PalmDir = /^(Palm|Heel)$/.test(loc) ? "up" : /^(PalmBack|FingerBack|HandBack)$/.test(loc) ? "down" : "in";
  return { shape, palm };
}

/**
 * Punto del contrato donde va el centro de la palma base. Lateral: cerca del centro del cuerpo, un poco hacia el lado
 * de la mano base (las plantillas suelen dejar la mano dominante sobre su propio lado). Altura y profundidad: las del
 * 30 % más bajo del recorrido de la palma dominante mientras está levantada (≥ 10 cm sobre la cadera), 3 cm por debajo
 * si el contacto es en la palma o el dorso; sin ese recorrido, una posición neutra delante del pecho.
 */
export function baseAnchor(poses: RigPose[], dominant: Side, palm: PalmDir): { at: [number, number, number]; shift: [number, number, number] } | null {
  if (!poses.length) return null;
  const f0 = fk(poses[Math.floor(poses.length / 2)]).pos;
  const chest = f0[BI.chest], sx = dominant === "right" ? 1 : -1;       // +x = izquierda del personaje
  const pts: number[][] = [];
  for (const p of poses) {
    const { pos } = fk(p);
    const w = pos[BI[`${dominant}Hand`]], m = pos[BI[`${dominant}MiddleProximal`]], hips = pos[BI.hips];
    const c = [0, 1, 2].map((k) => w[k] + 0.6 * (m[k] - w[k]));
    if (c[1] - hips[1] >= 0.1) pts.push(c);
  }
  let y = chest[1] - 0.08, z = chest[2] + 0.25, low: number[] | null = null;
  if (pts.length >= 3) {
    pts.sort((a, b) => a[1] - b[1]);
    const lo = pts.slice(0, Math.max(2, Math.ceil(pts.length * 0.3)));
    low = [0, 1, 2].map((k) => lo.reduce((s, q) => s + q[k], 0) / lo.length);
    y = low[1] - (palm === "in" ? 0 : 0.03);
    z = low[2];
  }
  const at: [number, number, number] = [chest[0] + 0.04 * sx, Math.min(Math.max(y, chest[1] - 0.2), chest[1] + 0.12), Math.min(Math.max(z, chest[2] + 0.2), chest[2] + 0.35)];
  // desplazamiento del recorrido dominante: su tramo bajo queda sobre la palma base (3 cm por encima, o al lado si el
  // contacto es en el canto/dedos). Sin recorrido levantado, o si queda a la altura de la cabeza o a más de 40 cm, ninguno.
  const want = palm === "in" ? [at[0] - 0.035 * sx, at[1], at[2]] : [at[0], at[1] + 0.035, at[2]];
  let shift: [number, number, number] = low ? [want[0] - low[0], want[1] - low[1], want[2] - low[2]] : [0, 0, 0];
  // medido en las 21 señas: la plantilla deja la mano dominante 20–37 cm hacia su lado; si su tramo bajo queda a la
  // altura de la cabeza (SHOP, JUMP, BEFORE, IN: > 28 cm sobre el pecho) o haría falta más de 40 cm, no se arrastra
  if (Math.hypot(...shift) > 0.4 || (low && low[1] > chest[1] + 0.28)) shift = [0, 0, 0];
  return { at, shift };
}

/** "8 abierta": mano abierta con el dedo medio doblado hacia delante (TOUCH, FEEL…) */
export const OPEN_8: HandAngles = { thumb: [0, 50, 0, 0], index: [0, 0, 0, -12], middle: [60, 45, 20, 0], ring: [0, 0, 0, 10], little: [0, 0, 0, 18] };
export interface DomSpec { shape: HandAngles; finger: "thumb" | "index" | "middle" | "ring" | "little"; palm: "up" | "down"; taps: number }
/**
 * Señas armadas: las plantillas no las muestran bien y se construyen desde su descripción (forma de cada mano,
 * contacto, movimiento). Se reproducen así por defecto; la clave es la glosa.
 */
export const ARMADAS: Record<string, { base: BaseHandSpec; dom: DomSpec }> = {
  // TOUCH: base plana con la palma abajo; la yema del medio (8 abierta) toca el dorso (un toque); la base cruza delante del cuerpo
  touch: { base: { shape: HAND_SHAPES.B_flat, palm: "down" }, dom: { shape: OPEN_8, finger: "middle", palm: "down", taps: 1 } },
};
/** centro de la palma base de una seña armada: delante del pecho, un poco hacia el lado de la mano base */
export function armadaAnchor(poses: RigPose[], dominant: Side): [number, number, number] | null {
  if (!poses.length) return null;
  const c = fk(poses[Math.floor(poses.length / 2)]).pos[BI.chest], sx = dominant === "right" ? 1 : -1;
  return [c[0] + 0.03 * sx, c[1] + 0.03, c[2] + 0.27];
}
export type BaseHandPlan = BaseHandSpec & { at: [number, number, number]; shift: [number, number, number]; dom?: DomSpec };
/** plan de la mano base si la palabra es una seña armada; `poses`: las de esa seña */
export function armadaPlan(label: string, poses: RigPose[]): BaseHandPlan | null {
  const arm = ARMADAS[label.toLowerCase()], at = arm && armadaAnchor(poses, "right");
  return at ? { ...arm.base, at, shift: [0, 0, 0], dom: arm.dom } : null;
}
