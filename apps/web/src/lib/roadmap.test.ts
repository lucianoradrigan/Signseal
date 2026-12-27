import { describe, expect, it } from "vitest";
import { LETTERS24 } from "@signseal/asl-core";
import { CHECKED_NUMBERS } from "@signseal/vision";
import { router } from "../router";
import { type Available, LIMITS, ROADMAP, visible } from "./roadmap";

const available = ROADMAP.filter((x): x is Available => x.state === "available");

describe("estado del proyecto (D-PN-15)", () => {
  it("toda ruta disponible existe, y no es de desarrollo ni pide clave", () => {
    expect(available.length).toBeGreaterThan(0);
    for (const x of available) {
      expect(Object.keys(router.routesByPath), x.id).toContain(x.to);
      expect(x.to, x.id).not.toMatch(/^\/(dev|review|capture)/);
    }
    expect(Object.keys(router.routesByPath)).not.toContain("/no-existe");
  });
  it("solo lo disponible lleva ruta, y nada se repite", () => {
    for (const x of ROADMAP) if (x.state !== "available") expect(x, x.id).not.toHaveProperty("to");
    for (const k of ["id", "name"] as const) expect(new Set(ROADMAP.map((x) => x[k])).size, k).toBe(ROADMAP.length);
    expect(new Set(available.map((x) => x.to)).size).toBe(available.length);
  });
  it("los tres estados tienen algo; una frase corta, sin fechas ni porcentajes", () => {
    for (const s of ["available", "in_progress", "planned"]) expect(ROADMAP.some((x) => x.state === s), s).toBe(true);
    for (const x of [...ROADMAP, ...LIMITS]) { expect(x.text.length, x.id).toBeLessThanOrEqual(90); expect(x.text, x.id).not.toMatch(/%|\b20\d\d\b|\bsoon\b/i); }
  });
  it("dice los cuatro límites, y los de J y Z y los números siguen siendo ciertos", () => {
    expect(LIMITS.map((x) => x.id)).toEqual(["not-approved", "laptop", "j-z", "numbers"]);
    expect(LETTERS24).not.toContain("J"); expect(LETTERS24).not.toContain("Z");
    expect(LIMITS.find((x) => x.id === "numbers")!.text).toContain("only 2 to 9"); expect(CHECKED_NUMBERS).toEqual(["2", "3", "4", "5", "6", "7", "8", "9"]);
  });
  it("con los modelos no comerciales apagados no ofrece lo que los usa", () => {
    const ids = visible(ROADMAP, false).map((x) => x.id);
    for (const x of ["word-practice", "labs", "word-recognition"]) expect(ids).not.toContain(x);
    expect(ids).toContain("dictionary"); expect(visible(LIMITS, false).map((x) => x.id)).toEqual(["not-approved", "j-z", "numbers"]);
    expect(visible(ROADMAP, true)).toHaveLength(ROADMAP.length);
  });
});
