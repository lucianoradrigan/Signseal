/** Punta a punta sin cámara (E6, E7): landmarks crudos → asl-core → ONNX → decisión, igual a Python. */
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  handIso, heldLetterSequence, letterPracticeDecision, localOf, practiceDecisionV4, speedDrillTime, wordAttemptFeatures, wristsItem,
} from "../src";
import { close, hasPkg, load, maxAbs, nan, PKG } from "./util";

async function session(model: string) {
  const ort = await import("onnxruntime-node");
  return { ort, s: await ort.InferenceSession.create(join(PKG, "modelos", `${model}.onnx`)) };
}

describe.skipIf(!hasPkg)("palabras de punta a punta (E6)", () => {
  const g = hasPkg ? load("golden_v101/palabras_e2e.json") : { cases: [] };
  for (const c of g.cases) {
    it(c.name, async () => {
      const w = wordAttemptFeatures(nan(c.input), c.meta);
      const e = c.expected;
      expect(w.pre.info.fps_out).toBe(e.fps_out);
      expect(w.pre.features.length).toBe(e.T_features);
      expect(w.segment[0]).toBe(e.segment[0]);
      expect(w.segment[1]).toBe(e.segment[1]);
      expect(Math.abs(w.segment[2] - e.segment[2])).toBeLessThan(1e-4);
      expect(w.sample.positions).toEqual(e.sample_positions);
      close(w.pre.features[w.crop[0]], e.features_segment_first, 1e-4, "primer frame");
      close(w.pre.features[w.crop[1] - 1], e.features_segment_last, 1e-4, "último frame");
      const { ort, s } = await session("m2_palabras_v4");
      const out = await s.run({ features: new ort.Tensor("float32", w.sample.features, [1, 96, 174, 3]),
        valid: new ort.Tensor("bool", w.sample.valid, [1, 96]) });
      const p = out.probs.data as Float32Array;
      expect(maxAbs(p, e.probs)).toBeLessThanOrEqual(1e-4);
      const d = practiceDecisionV4(1.0, p, e.target, g.none_index, 0, 0, g.th);
      expect(d.resultado).toBe(e.decision.resultado);
    });
  }
});

describe.skipIf(!hasPkg)("letras de punta a punta (E7)", () => {
  const g = hasPkg ? load("golden_v101/letras_e2e.json") : { cases: [] };
  for (const c of g.cases) {
    it(c.name, async () => {
      const raw = nan(c.input_hand_raw) as number[][][];
      const H = raw.map((h) => handIso(h, c.width, c.height));
      close(H, c.expected.hand_iso, 1e-5, "hand_iso");
      const loc = H.map(localOf);
      close(loc, c.expected.local, 1e-5, "local");
      const present = H.map((h) => (h[0][0] === h[0][0] ? h : null));
      const { wrists, size } = wristsItem(present);
      expect(Math.abs(size - c.expected.hand_size_median)).toBeLessThan(1e-6);
      close(wrists, c.expected.wrists, 1e-5, "wrists");
      const { ort, s } = await session("m1_letras_v4");
      const n = H.length;
      const hand = new Float32Array(n * 63);
      H.forEach((h, t) => h.forEach((p, j) => p.forEach((v, k) => (hand[t * 63 + j * 3 + k] = v === v ? v : 0))));
      const mirror = new Float32Array(n).fill(c.dominant_hand === "left" ? 1 : 0);
      const out = await s.run({ hand: new ort.Tensor("float32", hand, [n, 21, 3]), mirror: new ort.Tensor("float32", mirror, [n]) });
      const pd = out.probs.data as Float32Array;
      const P = Array.from({ length: n }, (_, t) => (present[t] ? Array.from(pd.subarray(t * 24, t * 24 + 24)) : new Array(24).fill(NaN)));
      close(P, c.expected.probs, 1e-4, "probs");
      const N = g.th.n_frames;
      const dec = [];
      for (let e = N; e <= n; e++) {
        if (P.slice(e - N, e).some((r) => r[0] !== r[0])) { dec.push({ fin: e, resultado: "sin_evidencia", motivo: "muestra la mano" }); continue; }
        const d = letterPracticeDecision(loc.slice(e - N, e), wrists.slice(e - N, e), P.slice(e - N, e), c.target, g.th);
        dec.push({ fin: e, resultado: d.resultado, motivo: d.motivo, parecida: d.parecida ?? null });
      }
      expect(dec.map((d) => [d.fin, d.resultado])).toEqual(c.expected.decisions.map((d: any) => [d.fin, d.resultado]));
      const speed = dec.find((d) => d.resultado === "correcto");
      expect(speed ? speed.fin / 30 : null).toBe(c.expected.speed_drill_time_s);
      const Pf = P.map((r) => r.map((v) => (v === v ? v : 1 / 24)));
      const seq = heldLetterSequence(loc, wrists, Pf, c.expected.held_targets, g.th, null);
      expect(seq.map((x) => [x.resultado, x.inicio, x.fin])).toEqual(c.expected.held_letter_sequence.map((x: any) => [x.resultado, x.inicio, x.fin]));
      void speedDrillTime;
    });
  }
});
