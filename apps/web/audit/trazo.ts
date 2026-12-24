/**
 * La J y la Z de los avatares activos (I8, T07 y T08): una forma quieta (la de I o la de Z) que gira la mano mientras el meñique o el
 * índice dibuja la letra. Los fotogramas clave se ajustan mirando el video, así que viven en `private/i8/letras/trazo_{J,Z}.json` y no
 * en git (D-I8-15, punto 8); aquí solo está cómo se interpolan. El ajuste está en ajuste_trazo.ts.
 */
import { applyHandshape, type HandOrient, letterPose, rigMath, type RigPose } from "@signseal/asl-core";
import type { Forma } from "./ajuste";

export type ConTrazo = "J" | "Z";
/** `t` 0–1 del trazo; `muneca`: desplazamiento en metros; `menique` (J): cuánto se dobla de más en el nudillo (°); `indice` (Z): doblez y abducción de más (°) */
export interface Clave { t: number; fingers: [number, number, number]; palm: [number, number, number]; muneca: [number, number, number]; menique?: number; indice?: [number, number] }
export interface Trazo { cuadros: number; pausa: [number, number]; claves: Clave[] }

/** interpolación cúbica monótona: pasa por las claves sin rebasarlas */
function pchip(t: number[], y: number[], x: number): number {
  const n = t.length, d = Array.from({ length: n - 1 }, (_, i) => (y[i + 1] - y[i]) / (t[i + 1] - t[i]));
  const m = t.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  let i = 0; while (i < n - 2 && x > t[i + 1]) i++;
  const h = t[i + 1] - t[i], s = Math.max(0, Math.min(1, (x - t[i]) / h)), s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * y[i + 1] + (s3 - s2) * h * m[i + 1];
}
/** `forma`: la de I para la J y la de Z para la Z */
export function clipTrazo(letra: ConTrazo, forma: Forma, z: Trazo): RigPose[] {
  const T = z.claves.map((k) => k.t), en = (f: (k: Clave) => number, t: number) => pchip(T, z.claves.map(f), t);
  const poses = Array.from({ length: z.cuadros }, (_, n) => {
    const t = n / (z.cuadros - 1), v = (f: (k: Clave) => number[]) => [0, 1, 2].map((c) => en((k) => f(k)[c], t)) as [number, number, number];
    const o: HandOrient = { fingers: rigMath.norm(v((k) => k.fingers)), palm: rigMath.norm(v((k) => k.palm)) }, { Little: L, Index: I } = forma.shape.fingers;
    const shape = { ...forma.shape, fingers: { ...forma.shape.fingers, Little: [L[0] + en((k) => k.menique ?? 0, t), L[1], L[2], L[3]] as typeof L, Index: [I[0] + en((k) => k.indice?.[0] ?? 0, t), I[1] + en((k) => k.indice?.[1] ?? 0, t), I[2], I[3]] as typeof I } };
    const p = letterPose({ letters: { [letra]: { shape, orient: o } }, shapes: {} }, letra, "right", v((k) => k.muneca));
    applyHandshape(p, "right", shape);
    return p;
  });
  return [...Array<RigPose>(z.pausa[0]).fill(poses[0]), ...poses, ...Array<RigPose>(z.pausa[1]).fill(poses[poses.length - 1])];
}
