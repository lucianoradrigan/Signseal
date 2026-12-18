import { describe, expect, it } from "vitest";
import { processSize } from "../src/camera";
import { framingHand, framingHolistic } from "../src/framing";
import { Ladder } from "../src/ladder";
import { TimeResampler } from "../src/resample";
import { Meter } from "../src/telemetry";

const fr = (v: number, n = 4) => new Float32Array(n).fill(v);

describe("TimeResampler (E14)", () => {
  it("30 fps estable → identidad", () => {
    const r = new TimeResampler(30);
    const out = [0, 1, 2, 3].flatMap((i) => r.push((i * 1000) / 30, fr(i)));
    expect(out.map((f) => f[0])).toEqual([0, 1, 2, 3]);
  });
  it("15 fps → interpola el punto intermedio", () => {
    const r = new TimeResampler(30);
    const out = [0, 1, 2].flatMap((i) => r.push((i * 1000) / 15, fr(i * 2)));
    expect(out.map((f) => +f[0].toFixed(5))).toEqual([0, 1, 2, 3, 4]);
  });
  it("NaN se propaga y un hueco largo da frames vacíos", () => {
    const r = new TimeResampler(30, 250);
    r.push(0, fr(0));
    const o = r.push(400, fr(1));
    expect(o.length).toBe(12);
    expect(o.every((f) => Number.isNaN(f[0]))).toBe(true);
    const r2 = new TimeResampler(30);
    r2.push(0, fr(0));
    expect(Number.isNaN(r2.push(66.67, fr(NaN))[0][0])).toBe(true);
  });
  it("marcas no crecientes se ignoran", () => {
    const r = new TimeResampler(30);
    r.push(100, fr(0));
    expect(r.push(100, fr(1))).toEqual([]);
    expect(r.push(50, fr(1))).toEqual([]);
  });
});

describe("Ladder (I3, D1)", () => {
  const run = (l: Ladder, fps: number, ms: number) => { let n = 0; for (let t = 0; t < ms; t += 100) if (l.update(fps, 100)) n++; return n; };
  it("letras: 0 → 1 → 2 → 3 con < 15 fps sostenido 3 s", () => {
    const l = new Ladder("letters");
    run(l, 10, 3000); expect(l.step).toBe(1); expect(l.maxSide).toBe(640);
    run(l, 10, 3000); expect(l.step).toBe(2); expect(l.skipOdd).toBe(true);
    run(l, 10, 3000); expect(l.step).toBe(3); expect(l.struggling).toBe(true);
    run(l, 10, 9000); expect(l.step).toBe(3);
  });
  it("palabras: sin escalón de saltar frames (0 → 1 → 3)", () => {
    const l = new Ladder("words");
    run(l, 10, 3000); expect(l.step).toBe(1);
    run(l, 10, 3000); expect(l.step).toBe(3); expect(l.skipOdd).toBe(false);
  });
  it("≥ 15 fps o caídas breves no suben", () => {
    const l = new Ladder("letters");
    run(l, 20, 10000); run(l, 10, 2900); run(l, 20, 100); run(l, 10, 2900);
    expect(l.step).toBe(0);
  });
});

describe("processSize / framing / Meter", () => {
  it("reduce al lado mayor y conserva la proporción", () => {
    expect(processSize(1280, 720)).toEqual([960, 540]);
    expect(processSize(640, 480)).toEqual([640, 480]);
    expect(processSize(1280, 960, 640)).toEqual([640, 480]);
  });
  it("encuadre: cara → torso → mano", () => {
    const f = new Float32Array(132 * 4).fill(NaN);
    expect(framingHolistic(f)).toBe("face");
    for (let k = 67; k < 132; k++) f[k * 4] = 0.5;
    expect(framingHolistic(f)).toBe("torso");
    expect(framingHand(new Float32Array(63).fill(NaN))).toBe("hand");
    expect(framingHand(new Float32Array(63).fill(0.5))).toBe("ok");
  });
  it("Meter: fps de la ventana y percentiles del informe", () => {
    const m = new Meter();
    for (let i = 0; i <= 90; i++) m.frame(i * 50);       // 20 fps durante 4,5 s
    for (let i = 1; i <= 100; i++) m.sample("modelMs", i);
    expect(m.t.fps).toBeCloseTo(20, 5);
    const r = m.report() as any;
    expect(r.modelMs.p50).toBe(51);
    expect(r.modelMs.p95).toBe(96);
    expect(r.fps.p50).toBeCloseTo(20, 5);
    m.reset();
    expect((m.report() as any).modelMs.n).toBe(0);
  });
});
