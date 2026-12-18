/**
 * Rig humanoide de referencia (I3, D-I3-02): nombres VRM Humanoid 1.0, metros, Y arriba, avatar mirando a +Z (hacia la
 * cámara), su izquierda en +X. Pose de reposo en T con orientaciones locales identidad: el offset de cada hueso es la
 * posición de su articulación respecto de la del padre, en ejes del mundo. Proporciones propias (no de una persona de
 * los datasets): antropometría adulta media redondeada.
 */
import type { V3 } from "./math";

export type Side = "left" | "right";
export interface BoneDef { name: string; parent: number; offset: V3; landmark?: number }
export const FINGERS = ["Thumb", "Index", "Middle", "Ring", "Little"] as const;
export const SEGS = { Thumb: ["Metacarpal", "Proximal", "Distal"], other: ["Proximal", "Intermediate", "Distal"] } as const;
/** landmark de MediaPipe (0–20) en la base de cada segmento, por dedo; la punta es el último + 1 */
export const FINGER_LM: Record<(typeof FINGERS)[number], number> = { Thumb: 1, Index: 5, Middle: 9, Ring: 13, Little: 17 };

/** Mano izquierda canónica en reposo (palma hacia −Y, dedos hacia +X, pulgar hacia +Z), metros desde la muñeca. */
export const HAND_REST_LEFT: V3[] = (() => {
  const p: V3[] = Array.from({ length: 21 }, () => [0, 0, 0] as V3);
  const chain = (base: number, start: V3, dir: V3, lens: number[]) => {
    p[base] = start; let cur = start;
    const l = Math.hypot(...dir), d: V3 = [dir[0] / l, dir[1] / l, dir[2] / l];
    lens.forEach((L, i) => { cur = [cur[0] + d[0] * L, cur[1] + d[1] * L, cur[2] + d[2] * L]; p[base + i + 1] = cur; });
  };
  chain(1, [0.024, -0.008, 0.022], [0.75, -0.25, 0.62], [0.040, 0.032, 0.028]);   // pulgar 1→4
  chain(5, [0.093, 0, 0.026], [1, 0, 0.06], [0.042, 0.025, 0.022]);              // índice
  chain(9, [0.095, 0, 0.004], [1, 0, 0], [0.046, 0.028, 0.023]);                 // medio
  chain(13, [0.089, 0, -0.016], [1, 0, -0.05], [0.043, 0.027, 0.023]);           // anular
  chain(17, [0.080, -0.002, -0.034], [1, 0, -0.12], [0.034, 0.019, 0.020]);      // meñique
  return p;
})();
export const handRest = (side: Side): V3[] => HAND_REST_LEFT.map((q) => (side === "left" ? q : [-q[0], q[1], q[2]]) as V3);

export const BODY = {
  hips: [0, 0.95, 0] as V3, spine: [0, 0.1, 0] as V3, chest: [0, 0.17, 0] as V3, neck: [0, 0.24, 0] as V3, head: [0, 0.1, 0] as V3,
  shoulder: [0.025, 0.2, 0] as V3,     // clavícula desde chest
  upperArm: [0.165, 0.02, -0.01] as V3,      // articulación del hombro desde la clavícula
  upperLen: 0.28, lowerLen: 0.25,
};
/** ancho entre articulaciones de hombro (≈ biacromial) */
export const SHOULDER_WIDTH = 2 * (BODY.shoulder[0] + BODY.upperArm[0]);

function build(): BoneDef[] {
  const B: BoneDef[] = [];
  const add = (name: string, parent: string | null, offset: V3, landmark?: number) => {
    B.push({ name, parent: parent === null ? -1 : B.findIndex((b) => b.name === parent), offset, landmark }); };
  add("hips", null, BODY.hips); add("spine", "hips", BODY.spine); add("chest", "spine", BODY.chest);
  add("neck", "chest", BODY.neck); add("head", "neck", BODY.head);
  for (const side of ["left", "right"] as const) {
    const sx = side === "left" ? 1 : -1, hr = handRest(side);
    add(`${side}Shoulder`, "chest", [BODY.shoulder[0] * sx, BODY.shoulder[1], BODY.shoulder[2]]);
    add(`${side}UpperArm`, `${side}Shoulder`, [BODY.upperArm[0] * sx, BODY.upperArm[1], BODY.upperArm[2]]);
    add(`${side}LowerArm`, `${side}UpperArm`, [BODY.upperLen * sx, 0, 0]);
    add(`${side}Hand`, `${side}LowerArm`, [BODY.lowerLen * sx, 0, 0], 0);
    for (const f of FINGERS) {
      const segs = f === "Thumb" ? SEGS.Thumb : SEGS.other, b0 = FINGER_LM[f];
      segs.forEach((s, i) => {
        const lm = b0 + i, prev = i === 0 ? `${side}Hand` : `${side}${f}${segs[i - 1]}`;
        const off: V3 = i === 0 ? hr[lm] : [hr[lm][0] - hr[lm - 1][0], hr[lm][1] - hr[lm - 1][1], hr[lm][2] - hr[lm - 1][2]];
        add(`${side}${f}${s}`, prev, off, lm);
      });
      // punta (sin hueso VRM; nodo final para la cinemática directa)
      const tip = b0 + 3;
      add(`${side}${f}Tip`, `${side}${f}${segs[2]}`, [hr[tip][0] - hr[tip - 1][0], hr[tip][1] - hr[tip - 1][1], hr[tip][2] - hr[tip - 1][2]], tip);
    }
  }
  return B;
}
export const BONES: BoneDef[] = build();
export const BONE_INDEX: Record<string, number> = Object.fromEntries(BONES.map((b, i) => [b.name, i]));
export const NB = BONES.length;
/** huesos animables (los "Tip" son nodos finales sin rotación propia) */
export const VRM_BONES = BONES.map((b) => b.name).filter((n) => !n.endsWith("Tip"));
