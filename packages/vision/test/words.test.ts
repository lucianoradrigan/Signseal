/** Motor de palabras en una sesión (M09): cada resultado lleva su intento, uno cancelado no responde, y dónde están las manos. M2 es de mentira; el segmentador y la rejilla, no. */
import { describe, expect, it } from "vitest";
import type { CameraHandle } from "../src/camera";
import { handsUp } from "../src/framing";
import type { VisionOut } from "../src/protocol";
import type { Runtime } from "../src/runtime";
import { Meter } from "../src/telemetry";
import { type WordResultEv, WordsEngine, type WordsFrame } from "../src/words";

const W = 960, H = 540, L = 53, R = 54;
/** cara y hombros quietos; `mano`: dónde está la muñeca derecha, o null si no se ve */
function cuerpo(mano: [number, number] | null, cara = true): Float32Array {
  const f = new Float32Array(132 * 4).fill(NaN), p = (k: number, x: number, y: number) => { f.set([x, y, 0, 1], k * 4); };
  p(L, 0.6, 0.6); p(R, 0.4, 0.6); if (cara) for (let k = 67; k < 132; k++) p(k, 0.5, 0.3);
  if (mano) for (let j = 0; j < 21; j++) p(21 + j, mano[0] + (j % 5) * 0.01, mano[1] - j * 0.004);
  return f;
}
const ABAJO = cuerpo(null), veces = (n: number, f: Float32Array) => Array.from({ length: n }, () => f);
/** una mano que va y viene un segundo y baja */
const SENA = [...Array.from({ length: 30 }, (_, k) => cuerpo([0.4 + 0.1 * Math.sin(k / 3), 0.5])), ...veces(20, ABAJO)];

/** M2 siempre dice la clase 7; `lento`: responde al `soltar` */
function motor(lento = false) {
  let k = 0; const espera: (() => void)[] = [], res: WordResultEv[] = [], cuadros: WordsFrame[] = [], pedidos: number[] = [];
  const probs = Float32Array.from({ length: 206 }, (_, i) => (i === 7 ? 0.9 : 0.1 / 205));
  const rt = { mode: "words", manifest: { modos: { palabras: {} }, modelos: { m2_palabras_v4: { none_index: 205 } } }, meter: new Meter(), vision: { onLandmarks: () => {} },
    infer: { run: async () => { pedidos.push(k); if (lento) await new Promise<void>((r) => espera.push(r)); return { ms: 1, outputs: { probs: { data: probs, dims: [1, 206] } } }; } } } as unknown as Runtime;
  const e = new WordsEngine(rt, { width: W, height: H } as CameraHandle, { dominant: "right" }); e.onResult((r) => res.push(r)); e.onFrame((f) => cuadros.push(f));
  const reposo = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  return { e, res, cuadros, pedidos, soltar: async () => { espera.shift()!(); await reposo(); },
    dar: async (fs: Float32Array[]) => { for (const frame of fs) e.receive({ type: "landmarks", seq: k, ts: (k++ * 1000) / 30, w: W, h: H, ms: 1, frame } satisfies VisionOut); await reposo(); } };
}

describe("intentos", () => {
  it("la seña se cierra al bajar las manos, y su resultado lleva el intento y se mide contra su palabra", async () => {
    const m = motor(); m.e.begin(7, 3); await m.dar([...veces(10, ABAJO), ...SENA]);
    expect(m.res.map((r) => [r.attemptId, r.decision.resultado])).toEqual([[3, "correcto"]]);
    m.e.begin(8, 4); await m.dar([...veces(10, ABAJO), ...SENA]); expect(m.res.at(-1)).toMatchObject({ attemptId: 4, decision: { resultado: "se_parecio_a_otra", parecida: 7 } });
  });
  it("si se cancela mientras responde M2, ese resultado no sale, tampoco con otra palabra ya en marcha", async () => {
    const m = motor(true); m.e.begin(7, 1); await m.dar([...veces(10, ABAJO), ...SENA]); expect(m.pedidos).toHaveLength(1);
    m.e.cancel(); await m.soltar(); expect(m.res).toEqual([]);
    m.e.begin(7, 2); await m.dar([...veces(10, ABAJO), ...SENA]); m.e.cancel(); m.e.begin(9, 3); await m.soltar(); expect(m.res).toEqual([]);
    await m.dar([...veces(10, ABAJO), ...SENA]); await m.soltar(); expect(m.res.map((r) => r.attemptId)).toEqual([3]);
  });
  it("empezar otra palabra sin cancelar también descarta la anterior", async () => {
    const m = motor(true); m.e.begin(7, 1); await m.dar([...veces(10, ABAJO), ...SENA]); m.e.begin(9, 2); await m.soltar(); expect(m.res).toEqual([]);
  });
  it("una mano que ya estaba arriba al empezar cierra una seña que nadie hizo: por eso la sesión espera a que baje", async () => {
    const m = motor(); m.e.begin(7, 1); await m.dar([...veces(10, cuerpo([0.4, 0.5])), ...veces(20, ABAJO)]); expect(m.res).toHaveLength(1);
    const n = motor(); n.e.begin(7, 1); await n.dar([...veces(5, ABAJO), ...veces(10, cuerpo([0.4, 0.5])), ...veces(20, ABAJO)]); expect(n.res).toEqual([]);
  });
  it("sin la cara no llama a M2", async () => { const m = motor(); m.e.begin(7, 1); await m.dar([...veces(10, cuerpo(null, false)), ...SENA.map((f) => { const g = f.slice(); g.fill(NaN, 67 * 4); return g; })]); expect(m.pedidos).toEqual([]); expect(m.res[0].decision).toMatchObject({ resultado: "sin_evidencia", motivo: "Keep your face in view" }); });
});

describe("cuadros", () => {
  it("llevan la hora de la rejilla, la seña en marcha y las manos con la misma escala en los dos ejes", async () => {
    const m = motor(); m.e.begin(7, 1); await m.dar([...veces(10, ABAJO), ...SENA]);
    expect(m.cuadros.map((f) => Math.round((f.t * 30) / 1000))).toEqual(Array.from({ length: 60 }, (_, i) => i));
    expect(m.cuadros[5]).toMatchObject({ active: false, hands: [null, null], handsUp: false }); expect(m.cuadros[30].active).toBe(true); expect(m.cuadros[59].active).toBe(false);
    const [izq, der] = m.cuadros[30].hands; expect(izq).toBeNull(); expect((der![1][0] - der![0][0]) / (der![0][1] - der![1][1])).toBeCloseTo((0.01 * W) / (0.004 * H), 3);
  });
  it("con una cámara de 15 fps siguen saliendo cada 1/30 s", async () => {
    const m = motor(); for (let i = 0; i < 6; i++) m.e.receive({ type: "landmarks", seq: i, ts: (i * 1000) / 15, w: W, h: H, ms: 1, frame: ABAJO.slice() } satisfies VisionOut);
    expect(m.cuadros.map((f) => Math.round((f.t * 30) / 1000))).toEqual(Array.from({ length: 11 }, (_, i) => i));
  });
  it("las manos están arriba hasta un ancho de hombros por debajo de ellos", () => {
    const ancho = (0.2 * W) / H, en = (y: number) => handsUp(cuerpo([0.4, y]), W, H);
    expect([en(0.3), en(0.6 + ancho - 0.01), en(0.6 + ancho + 0.01), handsUp(ABAJO, W, H)]).toEqual([true, true, false, false]);
    const sin = cuerpo([0.4, 0.95]); sin.fill(NaN, L * 4, (R + 1) * 4); expect(handsUp(sin, W, H)).toBe(true);
  });
});
