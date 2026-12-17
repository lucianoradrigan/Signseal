/** OnlinePreprocessor (streaming) ≡ preprocess(..., ONLINE_CONFIG) en lote, en todos los casos dorados con T > 1. */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { OnlinePreprocessor, ONLINE_CONFIG, preprocess } from "../src";
import { close, GOLD, hasPkg, load, nan } from "./util";

const files = hasPkg ? readdirSync(join(GOLD, "golden")).filter((f) => f.endsWith(".json")).sort() : [];

describe.skipIf(!hasPkg)("OnlinePreprocessor ≡ preprocess online", () => {
  for (const f of files) {
    for (const dom of [undefined, "right", "left"] as const) {
      it(`${f} · mano ${dom ?? "estimada"}`, () => {
        const g = load(`golden/${f}`);
        const seq = nan(g.input);
        if (seq.length < 2) return;
        const meta = { ...g.meta, dominant_hand: dom };
        const batch = preprocess(seq, meta, ONLINE_CONFIG);
        const op = new OnlinePreprocessor(meta);
        for (const fr of seq) op.push(fr);
        expect(op.length).toBe(batch.features.length);
        close(op.features, batch.features, 1e-6, "features");
        expect(op.out.map((o) => o.imputed)).toEqual(batch.info.imputed);
      });
    }
  }
  it("también con fps de origen distinto de 30 (remuestreo en streaming)", () => {
    const g = load(`golden/${files[0]}`);
    const seq = nan(g.input);
    for (const fps of [24, 25, 29.97, 60, 15]) {
      const meta = { ...g.meta, fps, dominant_hand: "right" as const };
      const batch = preprocess(seq, meta, ONLINE_CONFIG);
      const op = new OnlinePreprocessor(meta);
      for (const fr of seq) op.push(fr);
      expect(op.length, String(fps)).toBe(batch.features.length);
      close(op.features, batch.features, 1e-6, `fps ${fps}`);
    }
  });
});
