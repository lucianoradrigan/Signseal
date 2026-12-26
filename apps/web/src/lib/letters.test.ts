/** Lo que se practica en una sesión de palabras (M08). */
import { expect, it } from "vitest";
import { canSpell, sessionItems, SPELL_WORDS } from "@/lib/letters";

it("5 palabras distintas; la elegida va primera, aunque no sea de la lista", () => {
  for (let i = 0; i < 50; i++) {
    const l = sessionItems(SPELL_WORDS, 5, "LUCY"); expect(l[0]).toBe("LUCY"); expect(new Set(l).size).toBe(5); expect(l.slice(1).every((w) => SPELL_WORDS.includes(w))).toBe(true);
    expect(new Set(sessionItems(SPELL_WORDS, 5, "CAT")).size).toBe(5); expect(sessionItems(SPELL_WORDS, 5).every((w) => SPELL_WORDS.includes(w))).toBe(true);
  }
  expect(sessionItems(["CAT", "DOG"], 1, "DOG")).toEqual(["DOG"]);
});
it("solo palabras de 2 a 10 letras sin J ni Z; todas las de la lista sirven", () => {
  expect(SPELL_WORDS.filter((w) => !canSpell(w))).toEqual([]);
  for (const w of ["", "A", "JAZZ", "PIZZA", "JOB", "ABCDEFGHIKL", "cat", "TWO WORDS", "NIÑO"]) expect(canSpell(w), w).toBe(false);
  for (const w of ["AB", "BACKGROUND"]) expect(canSpell(w), w).toBe(true);
});
