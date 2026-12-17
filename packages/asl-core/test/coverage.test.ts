/** Ninguna función sin todos sus casos: cada archivo incluido de golden_index.json lo consume algún test. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hasPkg, SPEC } from "./util";

const CONSUMED = /^(golden\/|golden_segment\/|golden_v3\/(letter_practice_decision|derotate_by_shoulders)|golden_v4\/(practice_decision_v4|letter_practice_decision_v4)|golden_v5\/(modo_guiado|free_turn_decision|ctc_decoding)|golden_v6\/(rest_gate|free_turn_decision_v6|held_letter_sequence)|golden_v101\/(palabras_e2e|letras_e2e)|\.\.\/golden_modelos\/index)\.?/;

describe.skipIf(!hasPkg)("cobertura del índice de casos dorados", () => {
  it("todos los archivos incluidos tienen test", () => {
    const idx = JSON.parse(readFileSync(join(SPEC, "golden_index.json"), "utf8"));
    const inc = idx.filter((g: any) => g.incluido).map((g: any) => g.archivo);
    expect(inc.length).toBe(35);
    expect(inc.filter((a: string) => !CONSUMED.test(a))).toEqual([]);
  });
});
