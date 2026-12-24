/** lo que MediaPipe supone y el video no muestra (D-I8-44) */
import { describe, expect, it } from "vitest";
import { sinSupuestas } from "../../audit/ajuste_mano";

const K = 132, T = 40;
/** las dos muñecas del cuerpo con su confianza, y cada mano solo en los cuadros que se piden; `repetida`: la izquierda se detecta encima de la derecha */
function frames(confianza: number, izq: (t: number) => boolean, repetida = false) {
  const f = new Float32Array(T * K * 4).fill(NaN);
  for (let t = 0; t < T; t++) {
    const put = (k: number, x: number, y: number, c = 1) => f.set([x, y, 0, c], (t * K + k) * 4), mano = (h: number, x: number) => { for (let j = 0; j < 21; j++) { const d = j ? Math.ceil(j / 4) : 0; put(h + j, x + (j ? 0.02 * (d - 3) : 0), 0.6 - (j ? 0.05 + 0.02 * ((j - 1) % 4) : 0)); } };
    put(57, 0.7, 0.6, confianza); put(58, 0.3, 0.6); mano(21, 0.3); if (izq(t)) mano(0, repetida ? 0.31 : 0.7);
  }
  return f;
}
const ve = (F: Float32Array, k: number) => Array.from({ length: T }, (_, t) => !Number.isNaN(F[(t * K + k) * 4]));

describe("lo que MediaPipe supone", () => {
  it("una muñeca sin mano y con poca confianza se quita; con mucha, se queda", () => {
    const a = sinSupuestas(frames(0.6, () => false), 1); expect(a.quitados).toBe(T); expect(ve(a.F, 57).some(Boolean)).toBe(false); expect(ve(a.F, 58).every(Boolean)).toBe(true);
    const f = frames(0.95, () => false), b = sinSupuestas(f, 1); expect(b.quitados).toBe(0); expect(b.F).toEqual(f);
  });
  it("en un hueco corto entre dos tramos con mano se queda; en uno largo, no", () => {
    expect(sinSupuestas(frames(0.6, (t) => t < 10 || t >= 20), 1).quitados).toBe(0); expect(sinSupuestas(frames(0.6, (t) => t < 10 || t >= 30), 1).quitados).toBe(20);
  });
  it("una mano detectada dos veces cuenta una; dos manos en su sitio no se tocan", () => {
    const a = sinSupuestas(frames(0.95, () => true, true), 1); expect(a.quitados).toBe(T); expect(ve(a.F, 0).some(Boolean)).toBe(false); expect(ve(a.F, 21).every(Boolean)).toBe(true); expect(ve(a.F, 57).every(Boolean)).toBe(true);
    expect(sinSupuestas(frames(0.95, () => true), 1).quitados).toBe(0);
  });
  it("no cambia los datos de entrada", () => { const f = frames(0.6, () => false), c = new Float32Array(f); sinSupuestas(f, 1); expect(f).toEqual(c); });
});
