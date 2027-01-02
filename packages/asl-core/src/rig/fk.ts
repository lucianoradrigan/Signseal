/** Cinemática directa del rig de referencia (I3). */
import { add, type Q, qmul, qrot, scale, type V3, QI } from "./math";
import { BONES, IN_HAND, NB, RIG_CFG } from "./skeleton";

/** Pose del rig: rotaciones locales por hueso (respecto del reposo en T), posición de la cadera y pesos de la cara. */
/**
 * touch: el pulgar toca la yema de ese dedo en los datos (O, F, EAT): el avatar cierra el contacto con IK.
 * anchor (0–1): las manos cerca de la cara van al mentón, la boca o la frente del avatar, y no a la altura escalada por el cuello (I8, T11)
 * skin: qué yemas de cada mano tocan la cara y dónde; el avatar las lleva a ese punto de su propia piel (I8, T12)
 * shoulder (0–1): si con el codo al límite una yema no llega a la cara (`skin`), el hombro cede hasta unos centímetros (I8, T13)
 * hands: qué puntos de las dos manos se tocan; el avatar las junta ahí (I8, T12)
 */
export type ArmSeen = [ux: number, uy: number, fx: number, fy: number, w: number];
export interface RigPose { /** qué cuadro de la seña es (puede caer entre dos), para el plan de brazos de los `_r3`; `m`: visto en espejo. `front`: en el video, donde la mano izquierda cruza el brazo derecho y donde la derecha cruza el izquierdo, + el brazo izquierdo delante, − el derecho */ plan?: { k: number; m?: boolean }; front?: [number, number]; /** con qué avatares la seña va sin lo nuevo de los `_r4b`: manga firme y brazos como en los `_r3` (D-I8-87) */ plain?: readonly ("woman" | "man")[]; /** lo que se ve en el video de cada brazo: dirección del brazo y del antebrazo en la imagen, en largos de cada uno (X hacia la izquierda de quien seña, Y hacia arriba), y cuánto vale (0 a 1) */ seen?: { left?: ArmSeen; right?: ArmSeen }; rot: Q[]; root: V3; face: Record<string, number>; touch?: { left?: "index" | "middle"; right?: "index" | "middle" }; anchor?: number; skin?: { left?: FaceTouch; right?: FaceTouch }; shoulder?: number; hands?: HandTouch; high?: { left?: WristHeight; right?: WristHeight }; /** altura de cada mano sobre su media en la seña (`trunkTravel`, D-I8-72): solo la usan los avatares de realismo */ tall?: { left?: WristHeight; right?: WristHeight } }
/**
 * Contacto con la cara. `tips`: yemas (landmarks 4, 8, 12, 16, 20). `at`: su punto medio en la cara de quien seña, desde la nariz: X hacia su izquierda, 1 en el borde
 * de la cara; Y hacia arriba, 1 en el nacimiento del pelo y −1 en el mentón. `w`: de 0 (la mano va por donde iba) a 1 (toca)
 */
export interface FaceTouch { tips: number[]; at: [number, number]; w: number }
/**
 * Contacto entre las manos. `l` y `r`: el landmark de la izquierda y el de la derecha que en el video van más juntos. `d`: de `r` a `l` en la imagen, en palmas de
 * quien seña, con X hacia su izquierda e Y hacia arriba. `w`: de 0 (cada mano va por donde iba) a 1 (se tocan)
 */
export interface HandTouch { l: number; r: number; d: [number, number]; w: number }
/** Altura de la muñeca en el video (I8, T12): 0 en el vientre (`TRUNK_LOW` anchos de hombro bajo los hombros) y 1 en el mentón de quien seña. `w`: 0 junto a la cara, donde manda la cara; 1 sobre el tronco */
export interface WristHeight { u: number; w: number; /** solo en `tall`: recorrido del video a lo ancho y a lo alto, en anchos de hombro: el de esta mano o, si van juntas, el de la izquierda y el de la derecha */ v?: number[]; /** solo en `tall`: este cuadro cuenta para ese recorrido */ on?: boolean }
export const TRUNK_LOW = 0.7;
export const restPose = (): RigPose => ({ rot: Array.from({ length: NB }, () => [...QI] as Q), root: [...BONES[0].offset] as V3, face: {} });
export const clonePose = (p: RigPose): RigPose => ({ rot: p.rot.map((q) => [...q] as Q), root: [...p.root] as V3, face: { ...p.face }, ...(p.plan ? { plan: { ...p.plan } } : {}), ...(p.front ? { front: p.front } : {}), ...(p.plain ? { plain: p.plain } : {}), ...(p.seen ? { seen: { ...p.seen } } : {}), ...(p.touch ? { touch: { ...p.touch } } : {}), ...(p.anchor ? { anchor: p.anchor } : {}), ...(p.skin ? { skin: { ...p.skin } } : {}), ...(p.shoulder ? { shoulder: p.shoulder } : {}), ...(p.high ? { high: { ...p.high } } : {}), ...(p.tall ? { tall: { ...p.tall } } : {}), ...(p.hands ? { hands: p.hands } : {}) });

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
