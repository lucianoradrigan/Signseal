import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ActivitySegmenter, SEGMENT_DEFAULT, segmentActivity, segmentsActivity } from "../src";
import { GOLD, hasPkg, load, nan } from "./util";

const IDX = [...Array.from({ length: 42 }, (_, i) => i), 57, 58];
const expand = (inp: any) => nan(inp).map((fr: number[][]) => {
  const f = Array.from({ length: 174 }, () => [NaN, NaN, NaN]);
  IDX.forEach((k, i) => (f[k] = fr[i]));
  return f;
});
const files = hasPkg ? readdirSync(join(GOLD, "golden_segment")).filter((f) => f.endsWith(".json")).sort() : [];

describe.skipIf(!hasPkg)("segment_activity — casos dorados", () => {
  it("hay 9 casos", () => expect(files.length).toBe(9));
  for (const f of files) {
    it(f, () => {
      const d = load(`golden_segment/${f}`);
      const cfg = { ...SEGMENT_DEFAULT, ...d.config };
      const x = expand(d.input);
      expect(segmentsActivity(x, d.fps, cfg)).toEqual(d.segments);
      expect(segmentActivity(x, d.fps, cfg)).toEqual(d.main);
    });
  }
  it("causal: los segmentos cerrados no cambian al ver más frames", () => {
    for (const f of files.slice(0, 4)) {
      const x = expand(load(`golden_segment/${f}`).input);
      const full = new ActivitySegmenter();
      x.forEach((fr: number[][]) => full.step(fr));
      for (let t = 1; t < x.length; t += 7) {
        const s = new ActivitySegmenter();
        x.slice(0, t).forEach((fr: number[][]) => s.step(fr));
        expect(s.segments).toEqual(full.segments.slice(0, s.segments.length));
      }
    }
  });
});
