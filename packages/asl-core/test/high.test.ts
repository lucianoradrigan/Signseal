/** altura de la mano sobre el tronco (D-I8-45): entre el vientre y el mentón, como en el video; junto a la cara y por encima del mentón no cambia nada */
import { describe, expect, it } from "vitest";
import { clonePose, mirrorPose, slerpPose, TRUNK_LOW, VIDEO_STEPS, videoPoses, wristHeights } from "../src";

const K = 132, T = 50, S = 0.3, HOMBROS = 0.45, MENTON = 0.27;
/** una persona de frente, con el mentón a 0,27 anchos de hombro, y la muñeca derecha quieta a `y` anchos de hombro sobre los hombros y a `x` de la línea media */
function frames(y: number, x = 0.3, menton = true): Float32Array {
  const f = new Float32Array(T * K * 4).fill(NaN);
  for (let t = 0; t < T; t++) {
    const put = (k: number, u: number, v: number) => f.set([0.5 + u * S, HOMBROS - v * S, 0, 1], (t * K + k) * 4);
    put(42, 0, 0.57); put(49, 0.2, 0.62); put(50, -0.2, 0.62); put(53, 0.5, 0); put(54, -0.5, 0); if (menton) put(128, 0, MENTON);
    put(56, -0.7, -0.7); put(58, -x, y); for (let j = 0; j < 21; j++) { const d = j ? Math.ceil(j / 4) : 0, s = j ? ((j - 1) % 4) + 1 : 0; put(21 + j, -x + (j ? 0.03 * (d - 3) : 0), y - (j ? 0.1 + 0.05 * s : 0)); }
  }
  return f;
}
const pasos = { ...VIDEO_STEPS, high: true }, en = (y: number, x?: number) => videoPoses(frames(y, x), 1, pasos)[25].high?.right;

describe("altura de la mano sobre el tronco", () => {
  it("0 en el vientre y 1 en el mentón, en proporción", () => {
    expect(en(-TRUNK_LOW)?.u).toBeCloseTo(0, 4); expect(en(-0.2)?.u).toBeCloseTo(0.5 / (MENTON + TRUNK_LOW), 4); expect(en(-0.2)?.w).toBeCloseTo(1, 3);
  });
  it("no manda junto a la cara ni por encima del mentón", () => {
    expect(en(0.5, 0.1)).toBeUndefined(); expect(en(MENTON + 0.02, 0.9)).toBeUndefined();
  });
  it("sin el mentón, sin la mano o sin el paso, no hay altura", () => {
    const ps = videoPoses(frames(-0.2), 1); wristHeights(ps, frames(-0.2, 0.3, false), 1); expect(ps.some((p) => p.high)).toBe(false);
    expect(videoPoses(frames(-0.2), 1, pasos)[25].high?.left).toBeUndefined(); expect(videoPoses(frames(-0.2), 1)[25].high).toBeUndefined(); expect(VIDEO_STEPS.high).toBe(false);
  });
  it("se copia, se refleja y se apaga al mezclar con una pose que no la tiene", () => {
    const p = videoPoses(frames(-0.2), 1, pasos)[25], h = p.high!.right!; expect(clonePose(p).high).toEqual(p.high); expect(mirrorPose(p).high?.left).toEqual(h);
    const q = videoPoses(frames(-0.2), 1)[25], m = slerpPose(p, q, 0.75).high!.right!; expect(m.u).toBeCloseTo(h.u, 6); expect(m.w).toBeCloseTo(h.w * 0.25, 6);
  });
});
