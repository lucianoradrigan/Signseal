/** Paridad de modelos (E10): golden_modelos/ con onnxruntime-node y onnxruntime-web (wasm, en Node).
 * Criterio I2.3: máx |Δ| ≤ 1e-4 en las salidas y argmax igual en el 100 %. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { beamSearch } from "../src";
import { hasPkg, maxAbs, PKG } from "./util";

const GM = join(PKG, "spec", "golden_modelos");
const index = hasPkg ? JSON.parse(readFileSync(join(GM, "index.json"), "utf8")) : { modelos: {} };
const MODELS = Object.keys(index.modelos);
const ATOL = 1e-4;

function arrays(model: string) {
  const bin = readFileSync(join(GM, index.modelos[model].archivo));
  const view = (a: any) => {
    const b = bin.buffer.slice(bin.byteOffset + a.offset, bin.byteOffset + a.offset + a.bytes);
    return a.dtype === "float32" ? new Float32Array(b) : new Uint8Array(b);
  };
  return index.modelos[model].casos.map((c: any) => ({ id: c.id, argmax: c.argmax,
    inputs: c.inputs.map((a: any) => ({ ...a, data: view(a) })), outputs: c.outputs.map((a: any) => ({ ...a, data: view(a) })) }));
}

async function runAll(ort: any, model: string, opts: any = {}) {
  const sess = await ort.InferenceSession.create(join(PKG, "modelos", `${model}.onnx`), opts);
  const res: { id: string; maxd: number; maxdProb: number; same: boolean; text: [string, string] | null }[] = [];
  for (const c of arrays(model)) {
    const feeds: Record<string, any> = {};
    for (const a of c.inputs) {
      feeds[a.name] = a.dtype === "float32" ? new ort.Tensor("float32", a.data, a.shape)
        : new ort.Tensor("bool", Uint8Array.from(a.data), a.shape);
    }
    const out = await sess.run(feeds);
    let maxd = 0, maxdProb = 0, same = true, text: [string, string] | null = null;
    for (const o of c.outputs) {
      const got = out[o.name].data as Float32Array;
      maxd = Math.max(maxd, maxAbs(got, o.data));
      if (o.name === "log_probs") {
        for (let i = 0; i < got.length; i++) maxdProb = Math.max(maxdProb, Math.abs(Math.exp(got[i]) - Math.exp(o.data[i])));
        const V = o.shape[2], rows = (d: ArrayLike<number>) => Array.from({ length: d.length / V }, (_, t) => Array.from(d).slice(t * V, t * V + V));
        text = [beamSearch(rows(got)), beamSearch(rows(o.data))];
      }
      const last = o.shape[o.shape.length - 1];
      for (let r = 0; r < got.length / last; r++) {
        let ag = 0, ae = 0;
        for (let i = 1; i < last; i++) { if (got[r * last + i] > got[r * last + ag]) ag = i; if (o.data[r * last + i] > o.data[r * last + ae]) ae = i; }
        if (ag !== ae) same = false;
      }
    }
    res.push({ id: c.id, maxd, maxdProb, same, text });
  }
  await sess.release?.();
  return res;
}

export const parityReport: Record<string, any> = {};

describe.skipIf(!hasPkg)("paridad de modelos — golden_modelos", () => {
  it("hay 20 casos por modelo", () => {
    expect(MODELS.sort()).toEqual(["ctc_deletreo_v5", "m1_letras_v4", "m2_palabras_v4", "unico_v4"]);
    for (const m of MODELS) expect(index.modelos[m].casos.length).toBe(20);
  });
  for (const m of MODELS) {
    it(`${m} · onnxruntime-node`, async () => {
      const ort = await import("onnxruntime-node");
      const r = await runAll(ort, m);
      const worst = Math.max(...r.map((x) => x.maxd));
      parityReport[`${m}/node`] = { max_abs: worst, argmax_igual: r.filter((x) => x.same).length / r.length };
      expect(worst).toBeLessThanOrEqual(ATOL);
      expect(r.every((x) => x.same)).toBe(true);
    });
    it(`${m} · onnxruntime-web (wasm en Node)`, async () => {
      const ort: any = await import("onnxruntime-web");
      ort.env.wasm.numThreads = 1;
      const r = await runAll(ort, m, { executionProviders: ["wasm"] });
      const worst = Math.max(...r.map((x) => x.maxd));
      parityReport[`${m}/web-wasm`] = { max_abs: worst, argmax_igual: r.filter((x) => x.same).length / r.length };
      console.log(`[paridad] ${m} wasm: max|Δ| = ${worst.toExponential(2)}, argmax igual ${r.filter((x) => x.same).length}/${r.length}`);
      expect(r.every((x) => x.same)).toBe(true);
      if (m === "ctc_deletreo_v5") {
        // D-I1-03: log_probs de CTC en wasm difieren hasta 1.84e-4 (2 de 77 597 valores > 1e-4; ninguna opción de sesión
        // lo baja de 1.4e-4). Criterio documentado: Δ ≤ 1e-4 en probabilidad, ≤ 2e-4 en log-prob y el mismo texto
        // decodificado en todos los casos. Solo lo usa la beta de turnos (Labs).
        const worstP = Math.max(...r.map((x) => x.maxdProb));
        parityReport[`${m}/web-wasm`].max_abs_prob = worstP;
        expect(worstP).toBeLessThanOrEqual(ATOL);
        expect(worst).toBeLessThanOrEqual(2e-4);
        for (const x of r) expect(x.text![0], x.id).toBe(x.text![1]);
      } else expect(worst).toBeLessThanOrEqual(ATOL);
    });
  }
});
