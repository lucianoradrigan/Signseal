/** Cinemática directa del rig de referencia (I3). */
import { add, type Q, qmul, qrot, scale, type V3, QI } from "./math";
import { BONES, IN_HAND, NB, RIG_CFG } from "./skeleton";

/** Pose del rig: rotaciones locales por hueso (respecto del reposo en T), posición de la cadera y pesos de la cara. */
/**
 * touch: el pulgar toca la yema de ese dedo en los datos (O, F, EAT): el avatar cierra el contacto con IK.
 * anchor (0–1): las manos cerca de la cara van al mentón, la boca o la frente del avatar, y no a la altura escalada por el cuello (I8, T11)
 */
export interface RigPose { rot: Q[]; root: V3; face: Record<string, number>; touch?: { left?: "index" | "middle"; right?: "index" | "middle" }; anchor?: number }
export const restPose = (): RigPose => ({ rot: Array.from({ length: NB }, () => [...QI] as Q), root: [...BONES[0].offset] as V3, face: {} });
export const clonePose = (p: RigPose): RigPose => ({ rot: p.rot.map((q) => [...q] as Q), root: [...p.root] as V3, face: { ...p.face }, ...(p.touch ? { touch: { ...p.touch } } : {}), ...(p.anchor ? { anchor: p.anchor } : {}) });

/** posiciones y rotaciones de mundo de cada articulación */
export function fk(p: RigPose): { pos: V3[]; wq: Q[] } {
  const pos: V3[] = new Array(NB), wq: Q[] = new Array(NB);
  BONES.forEach((b, i) => {
    if (b.parent < 0) { pos[i] = p.root; wq[i] = p.rot[i]; return; }
    const pq = wq[b.parent];
    pos[i] = add(pos[b.parent], qrot(pq, IN_HAND[i] && RIG_CFG.handScale !== 1 ? scale(b.offset, RIG_CFG.handScale) : b.offset));
    wq[i] = qmul(pq, p.rot[i]);
  });
  return { pos, wq };
}
