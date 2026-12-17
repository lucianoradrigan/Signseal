/** asl_preproc (offline y online): cada paso de los casos dorados golden/golden/*.json. Tolerancia 1e-4 (la del
 * arnés Python tests/test_golden.py y asl_preproc_SPEC §0). */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { configFrom, preprocess } from "../src";
import { close, GOLD, hasPkg, load, nan } from "./util";

const files = hasPkg ? readdirSync(join(GOLD, "golden")).filter((f) => f.endsWith(".json")).sort() : [];

describe.skipIf(!hasPkg)("asl_preproc — casos dorados", () => {
  it("hay ≥ 13 casos distribuibles", () => expect(files.length).toBeGreaterThanOrEqual(13));
  for (const f of files) {
    it(f, () => {
      const g = load(`golden/${f}`);
      const r = preprocess(nan(g.input), g.meta, configFrom(g.config), true);
      const st = r.info.steps!;
      for (const s of ["impute", "resample", "smooth", "handedness"]) close(st[s].seq, g.steps[s].seq, 1e-4, s);
      expect(st.impute.imputed).toEqual(g.steps.impute.imputed);
      expect(st.handedness.info.dominant).toBe(g.steps.handedness.info.dominant);
      close(st.normalize.global, g.steps.normalize.global, 1e-4, "global");
      close(st.normalize.local, g.steps.normalize.local, 1e-4, "local");
      const flat = (d: any, pre = ""): Record<string, any> => Object.entries(d).reduce((o, [k, v]) =>
        v && typeof v === "object" && !Array.isArray(v) ? { ...o, ...flat(v, `${pre}${k}.`) } : { ...o, [`${pre}${k}`]: v }, {} as Record<string, any>);
      const gq = flat(g.steps.quality), sq = flat(st.quality);
      expect(Object.keys(sq).sort()).toEqual(Object.keys(gq).sort());
      for (const k of Object.keys(gq)) {
        if (gq[k] === null || typeof gq[k] === "string") expect(sq[k], k).toBe(gq[k]);
        else expect(Math.abs(sq[k] - gq[k]), k).toBeLessThanOrEqual(Math.max(1e-6 * Math.abs(gq[k]), 1e-12));
      }
      close(r.features, g.output.features, 1e-4, "features");
      expect(r.mask).toEqual(g.output.mask);
    });
  }
});
