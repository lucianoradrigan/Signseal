/** Errores conocidos que el banco tiene que detectar (T05). Se introducen en las poses o en los landmarks; nunca en un archivo. */
import { BONE_INDEX, rigMath, type RigPose } from "@signseal/asl-core";
import type { Lado } from "./geom";

type Q = RigPose["rot"][number];
const girar = (p: RigPose, giros: Record<string, (q: Q) => Q>): RigPose => {
  const rot = p.rot.slice();
  for (const [h, f] of Object.entries(giros)) { const i = BONE_INDEX[h]; if (i === undefined) throw new Error(`hueso ${h}`); rot[i] = f(rot[i]); }
  return { ...p, rot };
};
/** los dedos quedan como están y la mano muestra el dorso: lo que se ve cuando se confunde una mano con la otra */
export const manoEspejada = (ps: RigPose[], lado: Lado = "right") => ps.map((p) => girar(p, { [`${lado}Hand`]: (q) => rigMath.qmul(q, rigMath.qaxis([lado === "right" ? -1 : 1, 0, 0], Math.PI)) }));
/** landmarks de cada mano reflejados en X alrededor de su muñeca, antes del solver */
export function landmarksEspejados(f: Float32Array): Float32Array {
  const o = new Float32Array(f);
  for (let t = 0; t < f.length; t += 528) for (const h of [0, 21]) for (let j = 1; j < 21; j++) { const i = t + (h + j) * 4; o[i] = 2 * f[t + h * 4] - f[i]; }
  return o;
}
/** el avatar va `n` cuadros tarde */
export const desfasar = (ps: RigPose[], n = 5) => ps.map((_, i) => ps[Math.max(0, i - n)]);
/** índice y medio se cruzan: cada uno gira `g` grados hacia el otro en el nudillo (eje de la palma: Y del hueso de la mano) */
export const dedosCruzados = (ps: RigPose[], g = 14, lado: Lado = "right") => {
  const s = (lado === "right" ? 1 : -1) * g * rigMath.DEG, gira = (a: number) => (q: Q) => rigMath.qmul(rigMath.qaxis([0, 1, 0], a), q);
  return ps.map((p) => girar(p, { [`${lado}IndexProximal`]: gira(-s), [`${lado}MiddleProximal`]: gira(s) }));
};
/** F abierta: sin el contacto pulgar–índice y con el índice estirado `g` grados en cada articulación */
export const pinzaAbierta = (ps: RigPose[], g = 0.5, lado: Lado = "right") => ps.map((p) => ({ ...girar(p, Object.fromEntries(["Proximal", "Intermediate", "Distal"].map((s) => [`${lado}Index${s}`, (q: Q) => rigMath.slerp(q, [0, 0, 0, 1] as unknown as Q, g)]))), touch: undefined }));
/** el brazo baja hacia atrás y la mano queda dentro del tronco, como en BASIC (T06) */
export const manoEnElCuerpo = (ps: RigPose[], lado: Lado = "right") => ps.map((p) => girar(p, { [`${lado}UpperArm`]: (q) => rigMath.qmul(q, rigMath.qaxis([1, 0, 0], Math.PI / 2)) }));
