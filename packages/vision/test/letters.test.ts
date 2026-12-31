/** Recuadro de la mano en el motor de letras (M04): fuera de él el cuadro vale como "sin mano", con su motivo, y el registro conserva la mano. */
import { describe, expect, it } from "vitest";
import { type LetterFrame, LettersEngine, MOTIVO_FUERA } from "../src/letters";
import type { CameraHandle } from "../src/camera";
import type { VisionOut } from "../src/protocol";
import type { Runtime } from "../src/runtime";
import { Meter } from "../src/telemetry";

const B = 1, W = 960, H = 540;
/** una mano cualquiera, quieta, con la muñeca en (x, y) */
const mano = (x: number, y = 0.5) => Float32Array.from(Array.from({ length: 21 }, (_, k) => [x + (k % 5) * 0.01, y - k * 0.008, 0]).flat());
const nada = () => new Float32Array(63).fill(NaN);
/** cuenta la mitad izquierda del cuadro */
const izquierda = (h: number[][]) => h[0][0] < 0.5;

/** motor con un M1 que siempre dice B; `lento`: cada respuesta espera a `soltar` */
function motor(lento = false) {
  let recibir!: (o: VisionOut) => void, seq = 0, inferencias = 0;
  const espera: (() => void)[] = [], vistos: LetterFrame[] = [];
  const probs = Float32Array.from({ length: 24 }, (_, i) => (i === B ? 0.9 : 0.1 / 23));
  const rt = { mode: "letters", manifest: { modos: { letras: {} } }, meter: new Meter(), vision: { onLandmarks: (f: typeof recibir) => { recibir = f; } },
    infer: { run: async () => { inferencias++; if (lento) await new Promise<void>((r) => espera.push(r)); return { ms: 1, outputs: { probs: { data: probs, dims: [1, 24] } } }; } } } as unknown as Runtime;
  const e = new LettersEngine(rt, {} as CameraHandle, { dominant: "right" });
  e.on((f) => vistos.push(f));
  const reposo = async () => { for (let i = 0; i < 200; i++) await Promise.resolve(); };
  return { e, vistos, reposo, saltar: (n: number) => { seq += n; }, /** hora de captura del próximo cuadro */ capturado: (t: number) => { e.pump.sentAt.set(seq, t); }, soltar: async () => { while (espera.length) { espera.shift()!(); await reposo(); } }, inferencias: () => inferencias,
    /** un cuadro cada 1/30 s */
    dar: async (...hs: Float32Array[]) => { for (const hand of hs) { recibir({ type: "landmarks", seq, ts: (seq * 1000) / 30, w: W, h: H, ms: 1, hand, handLabel: "Right" }); seq++; } await reposo(); } };
}
const veces = (n: number, h: Float32Array) => Array.from({ length: n }, () => h);
const ultima = (v: LetterFrame[]) => v.at(-1)!.decision;

describe("recuadro", () => {
  it("dentro cuenta; fuera no, y dice por qué, sin llamar al modelo", async () => {
    const m = motor(); m.e.setBox(izquierda); m.e.attempt(B);
    await m.dar(...veces(5, mano(0.7)));
    expect(m.vistos.map((f) => [f.present, f.outside, f.framing, f.hand, f.probs])).toEqual(veces(5, nada()).map(() => [false, true, "hand", null, null]));
    expect(ultima(m.vistos)).toEqual({ resultado: "sin_evidencia", motivo: MOTIVO_FUERA });
    expect(m.inferencias()).toBe(0);
    await m.dar(...veces(5, mano(0.2)));
    expect(m.vistos.at(-1)).toMatchObject({ present: true, outside: false, framing: "ok", decision: { resultado: "correcto" } });
  });
  it("sin recuadro, o al quitarlo, cuenta en todo el cuadro", async () => {
    const m = motor(); m.e.attempt(B);
    await m.dar(...veces(5, mano(0.7)));
    expect(ultima(m.vistos)?.resultado).toBe("correcto");
    m.e.setBox(() => false); m.e.setBox(null); m.e.attempt(B);
    await m.dar(...veces(5, mano(0.7)));
    expect(ultima(m.vistos)?.resultado).toBe("correcto");
  });
  it("el motivo es el del cuadro perdido más reciente", async () => {
    const m = motor(); m.e.setBox(izquierda); m.e.attempt(B);
    await m.dar(...veces(4, mano(0.7)), nada());
    expect(ultima(m.vistos)?.motivo).toBe("muestra la mano");
    await m.dar(...veces(2, mano(0.7)));                                       // el primero tras un hueco también falta: la rejilla interpola con él
    expect(ultima(m.vistos)?.motivo).toBe(MOTIVO_FUERA);
    await m.dar(...veces(3, mano(0.2)));                                       // sigue en la ventana el cuadro de fuera
    expect(ultima(m.vistos)?.motivo).toBe(MOTIVO_FUERA);
  });
  it("un solo cuadro fuera impide el acierto de esa ventana", async () => {
    const m = motor(); m.e.setBox(izquierda); m.e.attempt(B);
    await m.dar(...veces(2, mano(0.2)), mano(0.7), ...veces(4, mano(0.2)));
    expect(m.vistos.map((f) => f.decision?.resultado)).not.toContain("correcto");
    await m.dar(mano(0.2));
    expect(ultima(m.vistos)?.resultado).toBe("correcto");
  });
  it("un cuadro sin mano falta él solo, sin llevarse al siguiente (D-ML-19)", async () => {
    const m = motor(); m.e.attempt(B);
    await m.dar(...veces(4, mano(0.2)), nada(), ...veces(5, mano(0.2)));
    expect(m.vistos.map((f) => f.present)).toEqual([true, true, true, true, false, true, true, true, true, true]);
    expect(ultima(m.vistos)?.resultado).toBe("correcto");
  });
  it("el registro del intento conserva la mano original", async () => {
    const m = motor(); m.e.setBox(izquierda); m.e.attempt(B);
    await m.dar(...veces(3, mano(0.7)));
    expect(m.e.attemptRaw).toHaveLength(3);
    for (const g of m.e.attemptRaw) expect([...g]).toEqual([...mano(0.7)]);
  });
  it("recibe los puntos del cuadro tal como llegan, no la mano isótropa", async () => {
    const m = motor(), recibidas: number[][][] = [];
    m.e.setBox((h) => { recibidas.push(h); return true; });
    await m.dar(mano(0.7));
    expect(recibidas[0].flat()).toEqual([...mano(0.7)]);
  });
  it("en una palabra, una letra bien hecha fuera del recuadro llega sin mano ni probabilidades", async () => {
    const m = motor(); m.e.setBox(izquierda); m.e.follow(1);
    await m.dar(...veces(20, mano(0.7)));
    expect(m.vistos.every((f) => f.outside && !f.hand && !f.probs)).toBe(true);
    await m.dar(...veces(5, mano(0.2)));
    expect(m.vistos.slice(-4).every((f) => f.hand && f.probs![B] > 0.8)).toBe(true);
  });
  it("la alerta de mano dominante sigue contando la mano de fuera", async () => {
    const m = motor(); m.e.setBox(izquierda);
    await m.dar(...veces(3, mano(0.7)));
    expect(m.e.handSeen).toEqual({ declared: 3, other: 0 });
  });
});

describe("restart, al terminar de ajustar", () => {
  it("vacía la ventana y la rejilla: hacen falta 5 cuadros nuevos", async () => {
    const m = motor(); m.e.attempt(B);
    await m.dar(...veces(4, mano(0.2)));
    m.e.restart(); m.vistos.length = 0;
    await m.dar(...veces(4, mano(0.2)));
    expect(m.vistos.map((f) => f.decision)).toEqual([null, null, null, null]);
    expect(m.e.attemptRaw).toHaveLength(4);
    await m.dar(mano(0.2));
    expect(ultima(m.vistos)?.resultado).toBe("correcto");
    expect(m.e.elapsed).toBeCloseTo(5 / 30, 9);
  });
  it("lo que esperaba al modelo se descarta", async () => {
    const m = motor(true); m.e.attempt(B);
    await m.dar(...veces(5, mano(0.2)));                                       // el primero espera la respuesta y los otros, su turno
    m.e.restart();
    await m.soltar(); await m.reposo();
    expect(m.vistos).toEqual([]);
    expect(m.e.elapsed).toBe(0);
    await m.dar(mano(0.2)); await m.soltar();
    expect(m.vistos).toHaveLength(1);
  });
});

describe("a qué intento pertenece cada cuadro (H11)", () => {
  it("el que esperaba al modelo cuando cambió la letra es del intento anterior: ni decide ni entra en la ventana nueva", async () => {
    const m = motor(true); m.e.attempt(B, 1);
    await m.dar(...veces(4, mano(0.2)));                                       // uno espera la respuesta, y tres, su turno
    m.e.attempt(B, 2);
    await m.soltar(); await m.reposo();
    expect(m.vistos.map((f) => [f.attemptId, f.decision, f.present])).toEqual(veces(4, nada()).map(() => [1, null, true]));
    expect(m.e.elapsed).toBe(0); expect(m.e.attemptRaw).toHaveLength(0);
    await m.dar(...veces(5, mano(0.2))); await m.soltar(); await m.reposo();
    expect(m.vistos.slice(4).map((f) => [f.attemptId, f.frameIndex, f.decision?.resultado])).toEqual([[2, 1, undefined], [2, 2, undefined], [2, 3, undefined], [2, 4, undefined], [2, 5, "correcto"]]);
  });
  it("el que ya estaba capturado y llega después, también", async () => {
    const m = motor(); m.e.attempt(B, 1);
    const antes = performance.now() - 1;
    m.e.attempt(B, 2);
    await m.dar(mano(0.2)); expect(m.vistos.at(-1)).toMatchObject({ attemptId: 2, frameIndex: 1 });      // sin hora de captura, cuenta la de llegada
    m.capturado(antes); await m.dar(mano(0.2)); expect(m.vistos.at(-1)).toMatchObject({ attemptId: 1, frameIndex: 1, decision: null });
    m.capturado(performance.now() + 1); await m.dar(mano(0.2)); expect(m.vistos.at(-1)).toMatchObject({ attemptId: 2, frameIndex: 2 });
  });
  it("a pocos cuadros por segundo, los puntos de la rejilla anteriores a la letra son de la anterior: ni entran en su ventana ni cuentan en su tiempo (M11)", async () => {
    const m = motor(), t0 = performance.now() - 2000; m.e.attempt(B, 1);
    m.capturado(t0); await m.dar(mano(0.2));
    m.e.attempt(B, 2); const desde = performance.now(); m.vistos.length = 0;                             // la letra 2 aparece aquí
    // el cuadro siguiente se capturó 40 ms después y llega 200 ms después del anterior: la rejilla rellena 6 puntos, y solo 2 son posteriores
    m.saltar(5); m.capturado(desde + 40); await m.dar(mano(0.2));
    expect(m.vistos.map((f) => [f.attemptId, f.at >= desde])).toEqual([...veces(4, nada()).map(() => [1, false]), [2, true], [2, true]]);
    expect(m.e.elapsed).toBeCloseTo(2 / 30, 9); expect(m.e.attemptRaw).toHaveLength(2); expect(ultima(m.vistos)).toBeNull();
  });
  it("en el deletreo, un cuadro de la palabra anterior lleva el número de esa palabra", async () => {
    const m = motor(true); m.e.follow(1);
    await m.dar(...veces(4, mano(0.2)));
    m.e.follow(2);
    await m.soltar(); await m.reposo(); await m.dar(mano(0.2)); await m.soltar(); await m.reposo();
    expect(m.vistos.map((f) => f.attemptId)).toEqual([1, 1, 1, 1, 2]);
  });
  it("`restart` conserva el número del intento y descarta lo capturado antes", async () => {
    const m = motor(); m.e.attempt(B, 7);
    const antes = performance.now() - 1;
    m.e.restart(); m.capturado(antes); await m.dar(mano(0.2));
    expect(m.e.elapsed).toBe(0);
    m.capturado(performance.now() + 1); await m.dar(mano(0.2));
    expect(m.vistos.at(-1)).toMatchObject({ attemptId: 7, frameIndex: 1 });
  });
});

it("cada cuadro trae su hora en la rejilla de 30 fps, también los de un hueco", async () => {
  const m = motor();
  await m.dar(...veces(3, mano(0.2))); m.saltar(9); await m.dar(mano(0.2));    // 0,33 s sin cuadros
  expect(m.vistos).toHaveLength(13);
  m.vistos.forEach((f, i) => expect(f.t).toBeCloseTo((i * 1000) / 30, 6));
  expect(m.vistos.slice(3, 12).every((f) => !f.present)).toBe(true);
});

describe("`follow`: en una palabra decide la sesión", () => {
  it("el motor da la mano y las probabilidades, guarda el registro y no decide; `restart` lo conserva", async () => {
    const m = motor(); m.e.follow(3);
    await m.dar(...veces(6, mano(0.2)));
    expect(m.vistos.map((f) => [f.attemptId, f.decision, !!f.hand, !!f.probs])).toEqual(veces(6, nada()).map(() => [3, null, true, true]));
    expect(m.e.attemptRaw).toHaveLength(6);
    m.e.restart(); await m.dar(mano(0.2)); expect(m.e.attemptRaw).toHaveLength(1); expect(m.vistos.at(-1)!.attemptId).toBe(3);
    m.e.attempt(-1); await m.dar(mano(0.2)); expect(m.e.attemptRaw).toHaveLength(1);                     // en pausa se conserva, y no crece
  });
  it("`at` es la hora de captura de cada cuadro de la rejilla, no la de llegada: el que falta entre dos va en su sitio", async () => {
    const m = motor(), t0 = performance.now() - 500;
    m.capturado(t0); await m.dar(mano(0.2)); m.saltar(1); m.capturado(t0 + 1000 / 15); await m.dar(mano(0.2));       // a 15 fps
    expect(m.vistos).toHaveLength(3); m.vistos.forEach((f, i) => expect(f.at).toBeCloseTo(t0 + (i * 1000) / 30, 6));
  });
  it("sin hora de captura, vale la de llegada", async () => {
    const m = motor(), a = performance.now(); await m.dar(mano(0.2)); expect(m.vistos[0].at).toBeGreaterThanOrEqual(a); expect(m.vistos[0].at).toBeLessThanOrEqual(performance.now());
  });
});
