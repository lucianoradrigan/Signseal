/** Interruptor de los cambios de N03 (D-PN-14). */
import { WORDS_BEFORE } from "@signseal/vision";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { wordsBefore, wordTuning } from "./wordTuning";

const guardado = new Map<string, string>();
beforeEach(() => { guardado.clear(); vi.stubGlobal("sessionStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) }); });
afterEach(() => vi.unstubAllGlobals());

it("?palabras=antes deja todo como estaba hasta N02 y se recuerda en la pestaña; con otro valor vuelve", () => {
  expect(wordsBefore("")).toBe(false); expect(wordsBefore("?palabras=antes")).toBe(true); expect(wordsBefore("?sign=x")).toBe(true);
  vi.stubGlobal("location", { search: "" }); expect(wordTuning()).toEqual({ engine: WORDS_BEFORE, lanes: 1, quiet: false, advice: false });
  expect(wordsBefore("?palabras=ahora")).toBe(false); expect(wordsBefore("")).toBe(false); expect(wordTuning().engine).not.toEqual(WORDS_BEFORE);
});
it("si el navegador no deja guardar, el parámetro vale igual para esa carga", () => {
  vi.stubGlobal("sessionStorage", { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); }, removeItem: () => { throw new Error("no"); } });
  expect(wordsBefore("?palabras=antes")).toBe(true); expect(wordsBefore("")).toBe(false);
});
