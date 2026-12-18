import { describe, expect, it } from "vitest";
import { B_BASIC, buildPlan, ciPlan, D_BASIC, D_WEAK, LETTERS } from "./plan";

const id = (g: string) => `ASLLEX:${g}`;

describe("plan del protocolo T3 v1.1", () => {
  it("básico con cara: A (24) → B (6) → D (22 débiles ×2 + 14) → F (reposo) y repetición 2 tras la 1", () => {
    const p = buildPlan("basico", true, 7, id);
    const by = (b: string) => p.filter((x) => x.bloque === b);
    expect(by("A").length).toBe(LETTERS.length);
    expect(by("B").length).toBe(B_BASIC.length);
    expect(by("D").length).toBe(D_WEAK.length * 2 + D_BASIC.length);
    expect(by("F").length).toBe(1);
    expect(p.at(-1)!.bloque).toBe("F");
    const i1 = p.findIndex((x) => x.item_id === "D_after_1"), i2 = p.findIndex((x) => x.item_id === "D_after_2");
    expect(i1).toBeGreaterThan(-1); expect(i2).toBeGreaterThan(i1);
    expect(new Set(p.map((x) => x.item_id)).size).toBe(p.length);
  });
  it("sin consentimiento de cara: solo bloques de mano (A, B), D–G excluidos", () => {
    const p = buildPlan("basico", false, 7, id);
    expect(new Set(p.map((x) => x.bloque))).toEqual(new Set(["A", "B"]));
    expect(buildPlan("celular", false, 7, id).filter((x) => x.bloque !== "A")).toEqual([]);
  });
  it("completo añade C y E; celular no tiene deletreo", () => {
    const c = buildPlan("completo", true, 1, id);
    expect(c.some((x) => x.bloque === "C")).toBe(true);
    expect(c.some((x) => x.bloque === "E")).toBe(true);
    expect(buildPlan("celular", true, 1, id).some((x) => x.bloque === "B")).toBe(false);
  });
  it("la semilla fija el orden (sesión reanudable)", () => {
    expect(buildPlan("basico", true, 42, id)).toEqual(buildPlan("basico", true, 42, id));
    expect(buildPlan("basico", true, 42, id).map((x) => x.item_id)).not.toEqual(buildPlan("basico", true, 43, id).map((x) => x.item_id));
  });
  it("el plan de CI tiene una letra y una palabra con su sign_id", () => {
    expect(ciPlan(id).map((x) => [x.bloque, x.prompt.sign_id ?? null])).toEqual([["A", null], ["D", "ASLLEX:book"]]);
  });
});
