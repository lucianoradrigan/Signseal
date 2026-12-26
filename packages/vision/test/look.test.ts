/** Mirar de cerca el recuadro (D-ML-15): qué parte se manda al detector y cómo vuelve la mano al cuadro entero. */
import { describe, expect, it } from "vitest";
import type { CameraHandle } from "../src/camera";
import { type LetterFrame, LettersEngine, lookAt } from "../src/letters";
import type { VisionOut } from "../src/protocol";
import type { Runtime } from "../src/runtime";
import { Meter } from "../src/telemetry";

const W = 960, H = 540, CAJA = { x: 0.12, y: 0.25, w: 0.28, h: 0.6 };
const dentro = (h: number[][]) => h[0][0] >= CAJA.x && h[0][0] <= CAJA.x + CAJA.w;
const nada = () => new Float32Array(63).fill(NaN);
function motor() {
  let recibir!: (o: VisionOut) => void, seq = 0; const vistos: LetterFrame[] = [];
  const rt = { manifest: { modos: { letras: {} } }, meter: new Meter(), vision: { onLandmarks: (f: typeof recibir) => { recibir = f; } },
    infer: { run: async () => ({ ms: 1, outputs: { probs: { data: new Float32Array(24).fill(1 / 24) } } }) } } as unknown as Runtime;
  const e = new LettersEngine(rt, { video: { videoWidth: W, videoHeight: H } } as CameraHandle, { dominant: "right" });
  e.on((f) => vistos.push(f)); e.setBox(dentro, CAJA);
  /** el detector ve la mano en `x` del cuadro entero (null: no hay), si cae en la parte que se le mandó. Devuelve si fue recortado */
  const cuadro = async (x: number | null, y = 0.5) => {
    const r = e.pump.region!(); let hand = nada();
    if (r) e.pump.sentRegion.set(seq, { r, w: W, h: H });
    const u = x === null ? NaN : r ? (x - r.x) / r.w : x, v = r ? (y - r.y) / r.h : y;
    if (u >= 0 && u <= 1) hand = Float32Array.from(Array.from({ length: 21 }, () => [u, v, 0.1 / (r?.w ?? 1)]).flat());
    recibir({ type: "landmarks", seq, ts: (seq * 1000) / 30, w: r ? 500 : W, h: r ? 500 : H, ms: 1, hand, handLabel: "Right" }); seq++;
    for (let i = 0; i < 50; i++) await Promise.resolve();
    return !!r;
  };
  return { e, vistos, cuadro };
}

describe("lookAt", () => {
  it("un cuadrado de 1,6 veces el lado mayor, con el recuadro dentro y sin salir del cuadro", () => {
    for (const b of [CAJA, { x: 0, y: 0, w: 0.2, h: 0.3 }, { x: 0.75, y: 0.7, w: 0.25, h: 0.3 }]) {
      const r = lookAt(b, W, H)!;
      expect(r.w * W).toBeCloseTo(Math.min(W, 1.6 * Math.max(b.w * W, b.h * H))); expect(r.h * H).toBeCloseTo(r.w * W);
      for (const [p, s] of [["x", "w"], ["y", "h"]] as const) { expect(r[p]).toBeGreaterThanOrEqual(0); expect(r[p] + r[s]).toBeLessThanOrEqual(1 + 1e-9); expect(r[p]).toBeLessThanOrEqual(b[p] + 1e-9); expect(r[p] + r[s]).toBeGreaterThanOrEqual(b[p] + b[s] - 1e-9); }
    }
  });
  it("con un recuadro que ya es casi todo el cuadro, null", () => expect(lookAt({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 }, W, H)).toBeNull());
});
describe("motor", () => {
  it("la mano vuelve a su sitio del cuadro entero, y se sigue mirando de cerca", async () => {
    const m = motor(); for (let i = 0; i < 12; i++) expect(await m.cuadro(0.25, 0.6)).toBe(true);
    const f = m.vistos.at(-1)!; expect(f.present).toBe(true);
    expect(f.hand![0][0]).toBeCloseTo((0.25 * W) / H, 4); expect(f.hand![0][1]).toBeCloseTo(0.6, 4); expect(f.hand![0][2]).toBeCloseTo((0.1 * W) / H, 4);
    expect(m.e.dims).toEqual([W, H]);
  });
  it("sin mano en el recuadro alterna 3 cuadros de cerca y 3 enteros", async () => {
    const m = motor(), v: boolean[] = []; for (let i = 0; i < 13; i++) v.push(await m.cuadro(null));
    expect(v.map((x) => (x ? "c" : "e")).join("")).toBe("cccceeeccceee"); expect(m.vistos.some((f) => f.outside)).toBe(false);
  });
  it("una mano lejos del recuadro se avisa sin parpadear, y al irse deja de avisarse", async () => {
    const m = motor(); for (let i = 0; i < 30; i++) await m.cuadro(0.9);
    expect(m.vistos.slice(6).every((f) => f.outside && !f.present)).toBe(true);
    for (let i = 0; i < 14; i++) await m.cuadro(null); expect(m.vistos.at(-1)!.outside).toBe(false);
    for (let i = 0; i < 8; i++) await m.cuadro(0.25); expect(m.vistos.at(-1)!.present).toBe(true);
  });
  it("sin recuadro, el cuadro entero", async () => { const m = motor(); m.e.setBox(null); expect(await m.cuadro(0.9)).toBe(false); expect(m.vistos.at(-1)?.present ?? true).toBe(true); });
});
