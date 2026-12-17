/** Decisiones de letras, palabras, turnos, CTC y deletreo guiado: golden_v3–v6. */
import { describe, expect, it } from "vitest";
import {
  CtcDictionary, beamSearch, derotateByShoulders, freeTurnDecisionV5, freeTurnDecisionV6, guidedSpelling,
  heldLetterSequence, HeldLetterTracker, letterPracticeDecision, practiceDecisionV4, restGate, speedDrillTime,
} from "../src";
import { close, hasPkg, load, nan } from "./util";

describe.skipIf(!hasPkg)("golden_v3", () => {
  it("letter_practice_decision", () => {
    for (const c of load("golden_v3/letter_practice_decision.json").cases) {
      const out = letterPracticeDecision(nan(c.hands), c.wrists === null ? null : nan(c.wrists), c.probs, c.target, c.th);
      expect(out, c.name).toEqual(c.expected);
    }
  });
  it("derotate_by_shoulders", () => {
    for (const c of load("golden_v3/derotate_by_shoulders.json").cases) {
      const [out, ang] = derotateByShoulders(nan(c.input));
      close(out, c.expected, 1e-4, c.name);
      if (c.rotation_deg !== null) expect(Math.abs(ang - (c.rotation_deg * Math.PI) / 180)).toBeLessThan(1e-4);
    }
  });
});

describe.skipIf(!hasPkg)("golden_v4", () => {
  it("practice_decision_v4", () => {
    for (const c of load("golden_v4/practice_decision_v4.json").cases) {
      const out = practiceDecisionV4(1.0, c.probs_normal, c.target, c.none_idx, 0, 0, c.th, c.reading, c.probs_alt ?? c.probs_normal);
      expect({ resultado: out.resultado, lectura: out.lectura }, c.name).toEqual({ resultado: c.expected.resultado, lectura: c.expected.lectura });
    }
  });
  it("lectura especial sin probs_alt falla", () => {
    expect(() => practiceDecisionV4(1, [0.5, 0.5], 0, 1, 0, 0, undefined, { alpha: 0.5, targets: [0] }, null)).toThrow();
  });
  it("letter_practice_decision v4", () => {
    for (const c of load("golden_v4/letter_practice_decision_v4.json").cases) {
      const out = letterPracticeDecision(nan(c.hands), c.wrists === null ? null : c.wrists, c.probs, c.target, c.th);
      expect(out, c.name).toEqual(c.expected);
    }
  });
});

describe.skipIf(!hasPkg)("golden_v5", () => {
  const d = hasPkg ? load("golden_v5/modo_guiado.json") : null;
  it("guided_spelling (experimental)", () => {
    for (const c of d.guided_spelling) {
      const out = guidedSpelling(nan(c.hands), nan(c.probs), c.word);
      expect(out.map((o) => o.estado), c.name).toEqual(c.expected.map((o: any) => o.estado));
      expect(out.map((o) => [o.inicio, o.fin, o.letra_detectada]), c.name).toEqual(c.expected.map((o: any) => [o.inicio, o.fin, o.letra_detectada]));
    }
  });
  it("speed_drill_time", () => {
    for (const c of d.speed_drill_time) {
      expect(speedDrillTime(nan(c.hands), nan(c.wrists), c.probs, c.target, c.th), c.name).toBe(c.expected_s);
    }
  });
  it("free_turn_decision v5", () => {
    for (const c of load("golden_v5/free_turn_decision.json").cases) {
      const o = freeTurnDecisionV5(c.type_probs, c.word_probs, c.word_classes, c.ctc_text, c.ctc_conf, c.th);
      expect({ tipo: o.tipo, contenido: o.contenido }, c.name).toEqual({ tipo: c.expected.tipo, contenido: c.expected.contenido });
    }
  });
  it("CTC: haz y diccionario", () => {
    const g = load("golden_v5/ctc_decoding.json");
    for (const c of g.beam) expect(beamSearch(c.log_probs), c.name).toBe(c.expected);
    const dic = new CtcDictionary(g.dict_words);
    for (const c of g.dict_apply) expect(dic.apply(c.input), c.input).toBe(c.expected);
  });
});

describe.skipIf(!hasPkg)("golden_v6", () => {
  it("rest_gate (x_lim null = sin límite)", () => {
    for (const c of load("golden_v6/rest_gate.json").cases) {
      const [blk, frac] = restGate(nan(c.features), c.gate);
      expect(blk, c.name).toBe(c.expected.bloquear);
      expect(Math.abs(frac - c.expected.fraccion_reposo)).toBeLessThan(1e-6);
    }
  });
  it("free_turn_decision_v6", () => {
    for (const c of load("golden_v6/free_turn_decision_v6.json").cases) {
      const o = freeTurnDecisionV6(c.type_probs, c.word_probs, c.word_classes, c.ctc_text, c.ctc_conf, c.mode, c.gate_block, c.th);
      const pick = (x: any) => ({ tipo: x.tipo, contenido: x.contenido, requiere_confirmacion: x.requiere_confirmacion });
      expect(pick(o), c.name).toEqual(pick(c.expected));
    }
  });
  it("held_letter_sequence (batch e incremental)", () => {
    for (const c of load("golden_v6/held_letter_sequence.json").cases) {
      const H = nan(c.hands), W = nan(c.wrists);
      const r = heldLetterSequence(H, W, c.probs, c.targets, c.th, c.max_frames);
      const pick = (x: any) => [x.resultado, x.inicio, x.fin];
      expect(r.map(pick), c.name).toEqual(c.expected.map(pick));
      const tr = new HeldLetterTracker(c.targets, c.th, c.max_frames);
      H.forEach((h: number[][], t: number) => tr.push(h, W[t], c.probs[t]));
      // el seguimiento incremental cierra las mismas letras que la batch antes del fin del flujo
      const closedBatch = r.filter((x) => x.fin < H.length || x.resultado === "aceptada");
      expect(tr.out.map(pick)).toEqual(closedBatch.slice(0, tr.out.length).map(pick));
    }
  });
});
