/** N08 (D-PN-19): qué números hay, cómo se agrupan y qué se pregunta en Guess. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CHECKED_NUMBERS } from "@signseal/vision";
import { pickNumbers } from "../components/NumberSession";
import { categoriesOf } from "./categories";
import fidelity from "./fidelity.json";
import { loadLifeprint, type LpEntry } from "./lifeprint";
import { asRanges, askable, COUNTS, decoys, figure, groupOf, GROUPS, LEVELS, likeness, NUMBERS, numberSigns, OPTIONS, PACES, ROUND, round } from "./numbers";

const all = NUMBERS.map((x) => x.value), entry = (glosa: string): LpEntry => ({ glosa, file: `${glosa}.f16`, n: 30, fps: 30, aspect: 1, sign_id: null, titulo: glosa, video_id: "x", i8: true });
/** azar repetible */
const seeded = (s: number) => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };

describe("los números (D-PN-19)", () => {
  it("0 a 100, 1 000 y 1 000 000, con la misma palabra que en Words", () => {
    expect(all).toEqual([...Array.from({ length: 101 }, (_, i) => i), 1000, 1_000_000]); expect(new Set(NUMBERS.map((x) => x.word)).size).toBe(103);
    const at = (v: number) => NUMBERS.find((x) => x.value === v)!.word;
    expect([0, 7, 13, 20, 42, 99, 100, 1000, 1_000_000].map(at)).toEqual(["zero", "seven", "thirteen", "twenty", "forty two", "ninety nine", "one hundred", "one thousand", "one million"]);
    // Words los tiene en "Numbers & money"
    for (const x of NUMBERS) expect(categoriesOf(x.word)[0].id, x.word).toBe("numbers-money");
  });
  it("cada uno tiene una indicación corta que también sirve para zurdos", () => {
    for (const x of NUMBERS) { expect(x.hint, x.word).toMatch(/^[A-Z].+\.$/); expect(x.hint.length, x.word).toBeLessThanOrEqual(110); expect(x.hint, x.word).not.toMatch(/\b(left|right)\b/i); }
    const hint = (v: number) => NUMBERS.find((x) => x.value === v)!.hint;
    for (const v of [1, 2, 3, 4, 5, 11, 12, 13, 14, 15]) expect(hint(v), String(v)).toContain("palm facing you");
    for (const v of [6, 7, 8, 9]) expect(hint(v), String(v)).toContain("Turn the palm out");
    expect(hint(42)).toBe("Show a 4, then a 2, with the palm facing out."); expect(hint(27)).toContain("Show an L"); expect(hint(60)).toContain("into a 0"); expect(hint(77)).toContain("tip your hand");
  });
  it("cada número está en un solo grupo, y los tramos de Count van en orden", () => {
    expect(GROUPS.flatMap((g) => [...g.values]).sort((a, b) => a - b)).toEqual(all);
    for (const v of all) expect((groupOf(v).values as readonly number[]).includes(v)).toBe(true);
    for (const c of COUNTS) { expect([...c.values].sort((a, b) => a - b)).toEqual(c.values); for (const v of c.values) expect(all).toContain(v); }
    expect(COUNTS[0].values).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); expect(PACES).toHaveLength(3); for (const p of PACES) expect(p.rest).toBeGreaterThan(0);
  });
  it("escribe las cifras y los tramos en inglés", () => {
    expect([7, 1000, 1_000_000].map(figure)).toEqual(["7", "1,000", "1,000,000"]);
    expect(asRanges([31, 32, 33, 43, 50, 51, 1000])).toBe("31 to 33, 43, 50, 51, 1,000"); expect(asRanges([])).toBe("");
  });
  it("solo están los que tienen clip; el que se midió mal no se pregunta", () => {
    const s = numberSigns([entry("seven"), entry("eight"), entry("mother"), { ...entry("nine"), i8: false }]);
    expect([...s.keys()]).toEqual([7, 8, 9]); expect(s.get(7)!.entry.file).toBe("seven.f16"); expect(numberSigns([]).size).toBe(0);
    const low = new Map([...s].map(([k, x]) => [k, { ...x, fidelity: k === 8 ? "low" as const : "unreviewed" as const }]));
    expect(askable(low, 10)).toEqual([7, 9]); expect(askable(low, 8)).toEqual([7]);
  });
});

describe("Practice (D-PN-20)", () => {
  it("pide los ocho que la cámara sabe revisar, sin repetir; el 5 nunca abre la sesión, salvo que la persona lo elija", () => {
    for (let i = 0; i < 200; i++) { const xs = pickNumbers(8); expect([...xs].sort()).toEqual([...CHECKED_NUMBERS]); expect(xs[0]).not.toBe("5"); }
    for (const n of CHECKED_NUMBERS) { const xs = pickNumbers(8, n); expect(xs[0]).toBe(n); expect(new Set(xs).size).toBe(8); }
  });
});

describe("Guess", () => {
  it("las opciones falsas son números parecidos", () => {
    for (let s = 1; s < 60; s++) {
      const r = seeded(s);
      expect(decoys(6, all, 3, r).sort((a, b) => a - b)).toEqual([7, 8, 9]);
      expect(decoys(13, all, 3, r)).toContain(30); expect(decoys(67, all, 3, r).some((x) => [66, 68, 69, 76].includes(x))).toBe(true); expect(decoys(1000, all, 3, r)).toEqual(expect.arrayContaining([100, 1_000_000]));
    }
    expect(likeness(13, 30)).toBe(4); expect(likeness(16, 66)).toBe(4); expect(likeness(67, 76)).toBe(4); expect(likeness(3, 90)).toBeLessThan(1);
    for (const a of [0, 6, 13, 42, 100]) for (const b of [9, 30, 66, 1000]) expect(likeness(a, b)).toBe(likeness(b, a));
  });
  it("diez preguntas sin repetir, con cuatro opciones distintas y la respuesta entre ellas", () => {
    for (const l of LEVELS) for (let s = 1; s < 40; s++) {
      const pool = all.filter((x) => x <= l.max), qs = round(pool, ROUND, seeded(s));
      expect(qs).toHaveLength(ROUND); expect(new Set(qs.map((q) => q.answer)).size).toBe(ROUND);
      for (const q of qs) { expect(new Set(q.options).size).toBe(OPTIONS); expect(q.options).toContain(q.answer); expect([...q.options].sort((a, b) => a - b)).toEqual(q.options); for (const o of q.options) expect(pool).toContain(o); }
    }
  });
  it("con pocos números, las que se pueda; con menos de cuatro, ninguna", () => {
    expect(round([1, 2, 3, 4, 5], ROUND, seeded(1))).toHaveLength(5); expect(round([1, 2, 3])).toEqual([]);
  });
});

/** en la máquina de la persona: los 103 tienen seña, y el clip es el mismo que elige Words */
const PUB = path.resolve(import.meta.dirname, "../../public");
describe.skipIf(!existsSync(`${PUB}/avatars/private/i8/activos.json`))("con los clips de esta máquina", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("los 103 números tienen su clip en el disco y un estado medido", async () => {
    vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(PUB + u), { headers: { "content-type": "application/json" } }));
    const s = numberSigns(await loadLifeprint()); expect([...s.keys()]).toEqual(all);
    for (const x of s.values()) { expect(existsSync(`${PUB}/avatars/private/${x.entry.file}`), x.word).toBe(true); expect((x.entry.i8 ? fidelity.signs_i8 : fidelity.signs as Record<string, string>)[`LP:${x.word}` as never], x.word).toBeTruthy(); }
  });
});
