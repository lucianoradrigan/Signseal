import { describe, expect, it } from "vitest";
import { processSize } from "../src/camera";
import { framingHand, framingHolistic, roomIssue, seenCause } from "../src/framing";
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
  it("con `keep`, a un punto que falta en un cuadro vecino le vale el del más cercano; si están los dos, interpola igual (D-PN-14)", () => {
    const seis = (keep: boolean) => { const r = new TimeResampler(30, 250, keep); return [fr(0), fr(3), fr(NaN), fr(9)].flatMap((f, i) => r.push(i * 100, f)).map((f) => +f[0].toFixed(3)); };
    expect(seis(false)).toEqual([0, 1, 2, 3, NaN, NaN, NaN, NaN, NaN, NaN]);            // el 9 se vio, y se pierde aunque la rejilla caiga justo en él
    expect(seis(true)).toEqual([0, 1, 2, 3, 3, NaN, NaN, NaN, 9, 9]);
    const largo = new TimeResampler(30, 250, true); largo.push(0, fr(0)); expect(largo.push(400, fr(1)).every((f) => Number.isNaN(f[0]))).toBe(true);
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

describe("encuadre que pierde la mano (D-PN-14)", () => {
  const W = 960, H = 540, SW = 0.2;                      // hombros a 0,2 del ancho: 0,356 del alto
  /** hombros centrados en `x`, a la altura `y`; `mano`, dónde; `muneca`, la de la pose */
  const c = (x: number, y: number, mano: [number, number] | null, muneca: [number, number] = mano ?? [x, y]) => {
    const f = new Float32Array(132 * 4).fill(NaN), p = (k: number, a: number, b: number) => { f.set([a, b, 0, 1], k * 4); };
    p(53, x + SW / 2, y); p(54, x - SW / 2, y); p(57, 0.5, 2); p(58, ...muneca); for (let k = 67; k < 132; k++) p(k, x, y - 0.3);
    if (mano) for (let j = 0; j < 21; j++) p(21 + j, ...mano);
    return f;
  };
  const veces = (n: number, f: Float32Array) => Array.from({ length: n }, () => f), causa = (vista: Float32Array, n: number, sin: Float32Array, m: number, todo = false) => seenCause([...veces(n, vista), ...veces(m, sin)], W, H, todo);
  it("un hombro junto al borde o poco sitio debajo de los hombros", () => {
    expect([roomIssue(c(0.5, 0.65, null), W, H), roomIssue(c(0.88, 0.65, null), W, H), roomIssue(c(0.12, 0.65, null), W, H), roomIssue(c(0.5, 0.86, null), W, H)]).toEqual([null, "edge", "edge", "low"]);
    expect(roomIssue(c(1.02, 0.65, null), W, H)).toBe("edge");             // MediaPipe da el hombro aunque esté fuera
    expect(roomIssue(new Float32Array(528).fill(NaN), W, H)).toBeNull();
    const llena = c(0.52, 0.5, null); llena[53 * 4] = 0.92; llena[54 * 4] = 0.12; expect(roomIssue(llena, 540, 960)).toBeNull();   // cuadro vertical: no hay hacia dónde moverse
  });
  it("la causa solo se dice si la mano faltó: con la mano a la vista, el fallo es de la seña", () => {
    const cerca = c(0.88, 0.65, [0.8, 0.6]), sin = c(0.88, 0.65, null);
    expect(causa(cerca, 10, sin, 0)).toBeNull(); expect(causa(cerca, 6, sin, 4)).toBe("edge"); expect(causa(c(0.5, 0.86, [0.5, 0.9]), 6, c(0.5, 0.86, null), 4)).toBe("low");
  });
  it("bien encuadrada, separa la mano que salió de la que no se pudo seguir", () => {
    const bien = c(0.5, 0.65, [0.5, 0.6]);
    expect(causa(bien, 4, c(0.5, 0.65, null, [0.5, 1.1]), 6)).toBe("hand_out"); expect(causa(bien, 4, c(0.5, 0.65, null, [0.5, 0.7]), 6)).toBe("hand_lost");
    expect(causa(bien, 6, c(0.5, 0.65, null), 4)).toBeNull();              // faltó menos de la mitad: no se culpa a la cámara
  });
  it("sin ningún tramo solo se culpa al encuadre: puede que nadie firmara", () => {
    expect(causa(c(0.5, 0.65, null), 9, c(0.5, 0.65, null), 9, true)).toBeNull(); expect(causa(c(0.5, 0.86, null), 9, c(0.5, 0.86, null), 9, true)).toBe("low"); expect(seenCause([], W, H)).toBeNull();
  });
});
