/** Sostener y soltar (M02): 0,4 s después de la primera ventana correcta, con 2 cuadros perdidos; y una letra repetida se suelta antes. */
import { letterPracticeDecision } from "@signseal/asl-core";
import { describe, expect, it } from "vitest";
import { HOLD_FRAMES, LetterHold, LetterRelease, SHIFT, showsLetter } from "@/lib/hold";

const F = 5;
/** mano quieta con la muñeca en `x`; un largo de palma mide 0,1 */
const mano = (x = 0.3) => Array.from({ length: 21 }, (_, j) => [x + 0.002 * j, 0.7 - (0.1 * Math.min(j, 9)) / 9, 0]);
const probs = (letra: number, p = 0.95) => Array.from({ length: 24 }, (_, i) => (i === letra ? p : (1 - p) / 23));
/** Pasa cuadros por la misma ventana de 5 que arma `LettersEngine`. `null`: la mano no se detectó. Devuelve [cuadro, evento]. */
function correr(cuadros: (number | null)[], hold = new LetterHold()) {
  const out: [number, string][] = [], win: (number | null)[] = [];
  cuadros.forEach((c, i) => {
    win.push(c); if (win.length > F) win.shift();
    const llena = win.length === F && win.every((x) => x !== null);
    const correct = llena && letterPracticeDecision(win.map(() => mano()), win.map(() => [3, 7]), win.map((x) => probs(x!)), 5).resultado === "correcto";
    const e = hold.push(correct, showsLetter(c === null ? null : probs(c), 5));
    if (e) out.push([i + 1, e]);
  });
  return out;
}
const veces = <T,>(n: number, x: T) => new Array<T>(n).fill(x);

describe("sostén de una letra", () => {
  it("empieza en la primera ventana correcta y se completa 0,4 s después, una sola vez", () => {
    expect(HOLD_FRAMES / 30).toBeCloseTo(0.4, 9);
    expect(correr(veces(60, F))).toEqual([[5, "holding"], [5 + HOLD_FRAMES, "held"]]);
  });
  it("sin sostén (Letter speed), la primera ventana correcta es el acierto", () => {
    expect(correr(veces(60, F), new LetterHold(0))).toEqual([[5, "held"]]);
  });
  it("una mano que se pierde 1 o 2 cuadros no lo corta, aunque estropee 5 o 6 ventanas", () => {
    for (const n of [1, 2]) expect(correr([...veces(8, F), ...veces(n, null), ...veces(30, F)]), `${n}`).toEqual([[5, "holding"], [17, "held"]]);
    expect(correr([...veces(7, F), null, F, F, F, null, ...veces(30, F)])).toEqual([[5, "holding"], [17, "held"]]);
  });
  it("con 3 perdidos se corta, y hace falta otra ventana correcta para empezar de nuevo", () => {
    expect(correr([...veces(8, F), ...veces(3, null), ...veces(30, F)])).toEqual([[5, "holding"], [11, "lost"], [16, "holding"], [28, "held"]]);
  });
  it("cambiar de letra lo corta; otra letra nunca lo empieza", () => {
    expect(correr([...veces(8, F), ...veces(40, 7)]).map(([, e]) => e)).toEqual(["holding", "lost"]);
    expect(correr(veces(60, 7))).toEqual([]);
  });
  it("sin cuadros no avanza", () => {
    const h = new LetterHold(); h.push(true, true);
    expect(h.progress).toBe(0);
    for (let i = 1; i <= HOLD_FRAMES; i++) { h.push(true, true); expect(h.progress).toBeCloseTo(i / HOLD_FRAMES, 9); }
    expect(h.push(true, true)).toBeNull(); expect(h.progress).toBe(1);
  });
});
it("qué letra se ve: solo el orden, y sin mano ninguna", () => {
  expect(showsLetter(probs(5, 0.2), 5)).toBe(true); expect(showsLetter(probs(7), 5)).toBe(false); expect(showsLetter(null, 5)).toBe(false);
});

describe("soltar una letra repetida", () => {
  const correrSuelta = (r: LetterRelease, xs: [number[][] | null, boolean][]) => xs.map(([h, s]) => r.push(h, s)).indexOf(true) + 1;
  it("con la misma pose no se suelta nunca", () => { expect(correrSuelta(new LetterRelease(mano()), veces(300, [mano(), true]))).toBe(0); });
  it("se suelta al quinto cuadro sin mano o sin esa letra", () => {
    expect(correrSuelta(new LetterRelease(mano()), veces(9, [null, false]))).toBe(5);
    expect(correrSuelta(new LetterRelease(mano()), veces(9, [mano(), false]))).toBe(5);
  });
  /** cuadros con la letra a la vista y la mano corrida `d(i)` largos de palma desde donde se aceptó */
  const corrida = (n: number, d: (i: number) => number, palma = 1) => correrSuelta(new LetterRelease(escala(mano(), palma)), Array.from({ length: n }, (_, i) => [escala(mano(0.3 + 0.1 * d(i)), palma), true]));
  const escala = (h: number[][], k: number) => h.map((p) => p.map((v) => v * k));
  it("correrla de golpe más de 0,33 palmas la suelta al tercer cuadro, para cualquier lado y tamaño de mano (P-ML-02)", () => {
    expect(SHIFT).toBe(0.33);
    for (const palma of [0.4, 1, 3]) for (const s of [1, -1]) { expect(corrida(9, () => s * (SHIFT + 0.01), palma)).toBe(3); expect(corrida(90, () => s * (SHIFT - 0.01), palma)).toBe(0); }
    expect(corrida(60, (i) => (i < 40 ? 0 : 0.4))).toBe(43);                                        // también después de un rato quieta
    expect(corrida(60, (i) => (i % 10 < 2 ? 0.6 : 0))).toBe(0);                                     // 2 cuadros sueltos: un salto de la detección
  });
  it("un temblor o una deriva lenta no la sueltan", () => {
    expect(corrida(600, (i) => 0.15 * Math.sin(i * 2.1) + 0.1 * Math.sin(i * 0.7))).toBe(0);         // hasta 0,25 palmas a cada lado
    expect(corrida(600, (i) => i * 0.01)).toBe(0);                                                  // 0,3 palmas por segundo: termina a 6 palmas
    expect(corrida(600, (i) => i * 0.01 + 0.1 * Math.sin(i * 2.1))).toBe(0);
  });
  it("mover la mano como quien repite la letra, en un quinto de segundo, sí", () => { expect(corrida(60, (i) => 0.6 * Math.min(1, Math.max(0, i - 20) / 6))).toBeGreaterThan(20); });
  it("tienen que ser seguidos, y una vez suelta sigue suelta", () => {
    expect(correrSuelta(new LetterRelease(mano()), veces(40, 0).map((_, i) => [i % 5 === 4 ? mano() : null, i % 5 === 4]))).toBe(0);
    const r = new LetterRelease(mano()); for (let i = 0; i < 5; i++) r.push(null, false);
    expect(r.push(mano(), true)).toBe(true);
  });
  it("sin saber dónde estaba la mano, verla en cualquier sitio no basta", () => {
    expect(correrSuelta(new LetterRelease(null), veces(30, [mano(0.9), true]))).toBe(0);
    expect(correrSuelta(new LetterRelease(null), veces(9, [null, false]))).toBe(5);
  });
});
