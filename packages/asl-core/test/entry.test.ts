/** entrada y salida de una mano (D-I8-44): el brazo no aparece de golpe, y lo que el video muestra no cambia */
import { describe, expect, it } from "vitest";
import { BONE_INDEX as BI, fk, VIDEO_STEPS, videoPoses } from "../src";

const K = 132, T = 60;
/** una persona de frente con la mano derecha quieta delante del pecho desde el cuadro `a` hasta `b`; antes y después, su brazo no se ve */
function frames(a = 20, b = 40): Float32Array {
  const f = new Float32Array(T * K * 4).fill(NaN);
  for (let t = 0; t < T; t++) {
    const put = (k: number, x: number, y: number) => f.set([x, y, 0, 1], (t * K + k) * 4);
    put(42, 0.5, 0.25); put(49, 0.55, 0.24); put(50, 0.45, 0.24); put(53, 0.65, 0.45); put(54, 0.35, 0.45); put(65, 0.6, 0.9); put(66, 0.4, 0.9);
    if (t < a || t >= b) continue;
    put(56, 0.3, 0.65); put(58, 0.42, 0.6);
    for (let j = 0; j < 21; j++) { const d = j ? Math.ceil(j / 4) : 0, s = j ? ((j - 1) % 4) + 1 : 0; put(21 + j, 0.42 + (j ? 0.012 * (d - 3) : 0), 0.6 - (j ? 0.05 + 0.02 * s : 0)); }
  }
  return f;
}
const pasos = { ...VIDEO_STEPS, entry: true }, manos = (ps: ReturnType<typeof videoPoses>, h: "left" | "right" = "right") => ps.map((p) => fk(p).pos[BI[`${h}Hand`]]);
const mayor = (m: number[][]) => Math.max(...m.slice(1).map((x, i) => Math.hypot(x[0] - m[i][0], x[1] - m[i][1], x[2] - m[i][2])));

describe("entrada y salida de una mano", () => {
  it("reparte el salto, y solo cerca de donde la mano aparece y desaparece", () => {
    const a = manos(videoPoses(frames(), 1)), ps = videoPoses(frames(), 1, pasos), b = manos(ps);
    expect(mayor(a)).toBeGreaterThan(0.2); expect(mayor(b)).toBeLessThan(0.15);
    for (const t of [0, 13, 22, 30, 39, 46, 59]) expect(b[t]).toEqual(a[t]);
    expect(manos(ps, "left")).toEqual(manos(videoPoses(frames(), 1), "left"));
  });
  it("si el clip empieza o termina casi sin mano, la mano ya está puesta", () => {
    const b = manos(videoPoses(frames(3, 57), 1, pasos)); expect(mayor(b)).toBeLessThan(0.01);
  });
  it("sin salto, o sin el paso, no cambia nada", () => {
    expect(videoPoses(frames(0, T), 1, pasos)).toEqual(videoPoses(frames(0, T), 1)); expect(VIDEO_STEPS.entry).toBe(false);
  });
});
