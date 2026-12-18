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

/**
 * Mano izquierda canónica en reposo (palma hacia −Y, dedos hacia +X, pulgar hacia +Z), metros desde la muñeca. Bases de
 * los dedos y longitudes de las falanges = mediana agregada de las 205 manos de las plantillas (una por persona, en el
 * marco de la palma y relativas a muñeca→nudillo medio; D-I3-07), escalada a 9,5 cm. Dedos rectos en reposo.
 */
export const HAND_REST_LEFT: V3[] = (() => {
  const p: V3[] = Array.from({ length: 21 }, () => [0, 0, 0] as V3);
  const S = 0.095;
  const chain = (base: number, start: V3, dir: V3, lens: number[]) => {
    p[base] = [start[0] * S, start[1] * S, start[2] * S]; let cur = p[base];
    const l = Math.hypot(...dir), d: V3 = [dir[0] / l, dir[1] / l, dir[2] / l];
    lens.forEach((L, i) => { cur = [cur[0] + d[0] * L * S, cur[1] + d[1] * L * S, cur[2] + d[2] * L * S]; p[base + i + 1] = cur; });
  };
  chain(1, [0.334, -0.126, 0.207], [0.94, -0.21, 0.27], [0.391, 0.295, 0.225]);   // pulgar 1→4
  chain(5, [1.045, -0.023, 0.19], [1, 0, 0.05], [0.443, 0.256, 0.195]);           // índice
  chain(9, [1, 0, 0], [1, 0, 0], [0.481, 0.267, 0.196]);                          // medio
  chain(13, [0.875, -0.003, -0.197], [1, 0, -0.05], [0.45, 0.249, 0.194]);        // anular
  chain(17, [0.71, -0.023, -0.384], [1, 0, -0.12], [0.351, 0.191, 0.164]);        // meñique
  return p;
})();
export const handRest = (side: Side): V3[] => HAND_REST_LEFT.map((q) => (side === "left" ? q : [-q[0], q[1], q[2]]) as V3);

export const BODY = {
  hips: [0, 0.95, 0] as V3, spine: [0, 0.1, 0] as V3, chest: [0, 0.17, 0] as V3, neck: [0, 0.24, 0] as V3, head: [0, 0.1, 0] as V3,
  shoulder: [0.025, 0.2, 0] as V3,     // clavícula desde chest
  upperArm: [0.165, 0.02, -0.01] as V3,      // articulación del hombro desde la clavícula
  upperLen: 0.28, lowerLen: 0.25,
};
/** punta de la nariz y ancho entre orejas del avatar, en el marco de la cabeza (anclas para contactos con la cara) */
export const HEAD_NOSE: V3 = [0, 0.03, 0.1];
export const EAR_WIDTH = 0.17;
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
      // metacarpianos (extra, no VRM): índice, anular y meñique pivotan en la muñeca para el arco palmar
      const mc = f === "Index" || f === "Ring" || f === "Little";
      if (mc) add(`${side}${f}Metacarpal`, `${side}Hand`, [0, 0, 0]);
      segs.forEach((s, i) => {
        const lm = b0 + i, prev = i === 0 ? (mc ? `${side}${f}Metacarpal` : `${side}Hand`) : `${side}${f}${segs[i - 1]}`;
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
export const VRM_BONES = BONES.map((b) => b.name).filter((n) => !n.endsWith("Tip") && !/(Index|Ring|Little)Metacarpal$/.test(n));
/** huesos extra (no VRM) que el contrato también anima: metacarpianos del arco palmar */
export const EXTRA_BONES = BONES.map((b) => b.name).filter((n) => /(Index|Ring|Little)Metacarpal$/.test(n));

/**
 * I3.1 Fase 4 (D-I3.1-07): factor de tamaño de la mano respecto del anatómico (1 = proporciones MakeHuman/mediana).
 * Escala los desplazamientos de dedos y puntas en la FK (no la muñeca). Configurable; el valor por defecto NO cambia.
 */
export const RIG_CFG = { handScale: 1 };
/** huesos dentro de una mano (descendientes de leftHand/rightHand, sin incluirlos) */
export const IN_HAND: boolean[] = (() => {
  const hands = new Set([BONE_INDEX.leftHand, BONE_INDEX.rightHand]);
  return BONES.map((b) => { for (let p = b.parent; p >= 0; p = BONES[p].parent) if (hands.has(p)) return true; return false; });
})();
