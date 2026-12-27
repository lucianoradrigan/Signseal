/**
 * Numbers: qué números hay, cómo se agrupan, qué mirar en cada uno y qué se pregunta en Guess (§4.3 y §5 de CLAUDE_SIGNSEAL_PALABRAS_Y_NUMEROS.md; criterios en
 * D-PN-19). El clip, el origen y el estado no se escriben aquí: salen de los mismos índices que Words, así que un número nunca tiene dos versiones.
 * La indicación describe lo que muestra el clip activo. Si cambia el video de un número, hay que volver a mirarlo.
 */
import { useQuery } from "@tanstack/react-query";
import type { PlayerClip } from "@/components/SignPlayer";
import { signClip } from "@/lib/clips";
import { type Fidelity, fidelityOf, notShown } from "@/lib/fidelity";
import { LP_PREFIX, type LpEntry } from "@/lib/lifeprint";

export interface NumberItem { value: number; /** su palabra en Words */ word: string; /** qué mirar, en una frase */ hint: string }

const UNITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const TWIST = (n: number) => `Make a ${n} and twist your wrist back and forth, ending with the palm facing out.`;
const HINTS: Record<number, string> = {
  0: "Round your hand into an O, with the fingertips and the thumb together.",
  1: "Hold up your index finger, with the palm facing you.",
  2: "Hold up your index and middle fingers, with the palm facing you.",
  3: "Hold up your thumb, index and middle fingers, with the palm facing you.",
  4: "Hold up four fingers and fold the thumb in, with the palm facing you.",
  5: "Open your whole hand, with the palm facing you.",
  6: "Turn the palm out and touch your thumb to your little finger.",
  7: "Turn the palm out and touch your thumb to your ring finger.",
  8: "Turn the palm out and touch your thumb to your middle finger.",
  9: "Turn the palm out and touch your thumb to your index finger.",
  10: "Make a fist with the thumb up and twist it from side to side.",
  11: "With the palm facing you, flick your index finger up from under the thumb, twice.",
  12: "With the palm facing you, flick your index and middle fingers up from under the thumb, twice.",
  13: "With the palm facing you and the thumb out, bend your index and middle fingers together, more than once.",
  14: "With the palm facing you and the thumb folded in, bend your four fingers together, twice.",
  15: "With the palm facing you and the thumb out, bend your four fingers together, more than once.",
  16: TWIST(6), 17: TWIST(7), 18: TWIST(8), 19: TWIST(9),
  20: "With the palm facing out, close your index finger onto your thumb, twice. Keep the other fingers folded.",
  21: "Point your index finger sideways with the thumb up, then bend the thumb.",
  22: "Drop a 2 so the palm faces down, then do it again a little farther out.",
  23: "Hold out your thumb, index and middle fingers, palm out, and bend only the middle finger, more than once.",
  24: "Show an L with your thumb and index finger, then a 4, with the palm facing out.",
  25: "Open your hand with the palm facing out and bend only the middle finger, more than once.",
  33: "Drop a 3 so the palm faces down, then do it again a little farther out.",
  44: "Drop a 4 so the palm faces down, then do it again a little farther out.",
  55: "Drop a 5 so the palm faces down, then do it again a little farther out.",
  100: "Show a 1, then curve your hand into a C.",
  1000: "Show a 1, then land the fingertips of that hand, bent, on your other palm.",
  1_000_000: "Show a 1, then bounce the fingertips of that hand, bent, along your other palm.",
};
/** de 26 en adelante, casi todos son una cifra y luego la otra */
function hintOf(n: number): string {
  if (HINTS[n]) return HINTS[n];
  const a = Math.floor(n / 10), b = n % 10;
  if (b === 0) return `Show a ${a} with the palm facing out, then close your hand into a 0.`;
  if (a === 2) return `Show an L with your thumb and index finger, then a ${b}, with the palm facing out.`;
  if (a === b) return `Make a ${a} with the palm facing out and tip your hand to the side, once.`;
  if (a > 5 && b > 5) return `Show a ${a}, then a ${b}, with the palm facing out. Your wrist tips a little between them.`;
  return `Show a ${a}, then a ${b}, with the palm facing out.`;
}
const wordOf = (n: number) => (n < 20 ? UNITS[n] : n < 100 ? [TENS[Math.floor(n / 10) - 2], n % 10 ? UNITS[n % 10] : ""].filter(Boolean).join(" ") : n === 100 ? "one hundred" : n === 1000 ? "one thousand" : "one million");
const span = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export const NUMBERS: readonly NumberItem[] = [...span(0, 100), 1000, 1_000_000].map((value) => ({ value, word: wordOf(value), hint: hintOf(value) }));
/** la cifra como se escribe en inglés: 1,000 */
export const figure = (n: number) => n.toLocaleString("en-US");

export const GROUPS = [
  { id: "0-10", name: "0–10", values: span(0, 10) },
  { id: "11-19", name: "11–19", values: span(11, 19) },
  { id: "20-29", name: "20–29", values: span(20, 29) },
  { id: "tens", name: "Tens", values: span(3, 10).map((x) => x * 10) },
  { id: "31-99", name: "31–99", values: span(31, 99).filter((x) => x % 10) },
  { id: "big", name: "Big", values: [1000, 1_000_000] },
] as const;
export const groupOf = (n: number) => GROUPS.find((g) => (g.values as readonly number[]).includes(n)) ?? GROUPS[0];

/** tramos de Count */
export const COUNTS: readonly { id: string; name: string; values: readonly number[] }[] = [
  { id: "1-10", name: "1 to 10", values: span(1, 10) }, { id: "11-20", name: "11 to 20", values: span(11, 20) }, { id: "1-20", name: "1 to 20", values: span(1, 20) },
  ...span(2, 9).map((t) => ({ id: `${t * 10 + 1}-${t * 10 + 10}`, name: `${t * 10 + 1} to ${t * 10 + 10}`, values: span(t * 10 + 1, t * 10 + 10) })),
  { id: "tens", name: "By tens, 10 to 100", values: span(1, 10).map((x) => x * 10) },
];
/** ritmos de Count: velocidad de la seña y segundos que se sostiene al terminar */
export const PACES = [
  { id: "slow", name: "Slow", speed: 0.75, rest: 1.5 }, { id: "medium", name: "Medium", speed: 1, rest: 0.8 }, { id: "fast", name: "Fast", speed: 1.25, rest: 0.25 },
] as const;
/** en Learn y en Guess, segundos que se sostiene el número: hay clips de menos de un segundo, y sin esto casi no se alcanza a ver */
export const HOLD = 1;

/** un número con seña en esta máquina */
export interface NumberSign extends NumberItem { entry: LpEntry; fidelity: Fidelity | null }
/** los números con seña, por valor. Los que faltan no están */
export function numberSigns(lp: readonly LpEntry[]): Map<number, NumberSign> {
  const by = new Map<string, LpEntry>();
  for (const e of lp) if (!by.has(e.glosa) && !notShown(LP_PREFIX + e.glosa, e.i8)) by.set(e.glosa, e);
  return new Map(NUMBERS.flatMap((x) => { const entry = by.get(x.word); return entry ? [[x.value, { ...x, entry, fidelity: fidelityOf({ kind: "sign", label: x.word, id: LP_PREFIX + x.word }, false, entry.i8) }] as const] : []; }));
}
/** varios números en pocas palabras: "31 to 39, 43" */
export function asRanges(values: readonly number[]): string {
  const runs: [number, number][] = [];
  for (const v of values) { const last = runs.at(-1); if (last && v === last[1] + 1) last[1] = v; else runs.push([v, v]); }
  return runs.map(([a, b]) => (a === b ? figure(a) : b === a + 1 ? `${figure(a)}, ${figure(b)}` : `${figure(a)} to ${figure(b)}`)).join(", ");
}

/** los clips de varios números, con los mismos archivos que Words. `label`: otro nombre, para no decir la respuesta en Guess */
export function useNumberClips(items: readonly NumberSign[], label?: string) {
  return useQuery<PlayerClip[]>({
    queryKey: ["number-clips", items.map((x) => x.entry.file).join(), label], enabled: items.length > 0, staleTime: Infinity,
    queryFn: () => Promise.all(items.map(async (x) => ({ ...await signClip({ sign_id: LP_PREFIX + x.word, glosa: x.word, variantes_de_glosa: [x.word], plantilla_validada: false, plantilla: null, limitacion: null }, x.entry, ""), label: label ?? x.word }))),
  });
}
/** tamaños de Guess */
export const LEVELS = [
  { id: "10", name: "0 to 10", max: 10 }, { id: "20", name: "0 to 20", max: 20 }, { id: "all", name: "All numbers", max: Infinity },
] as const;
export const ROUND = 10, OPTIONS = 4;
export interface Question { answer: number; /** de menor a mayor, con la respuesta */ options: number[] }

const teen = (a: number, b: number) => a > 12 && a < 20 && b === (a - 10) * 10;             // 13 y 30
const twice = (a: number, b: number) => a > 12 && a < 20 && b === (a - 10) * 11;            // 16 y 66: solo cambia el movimiento (D-PN-18.18)
/** cuánto se parecen dos números, de 4 (se confunden) a casi 0 */
export function likeness(a: number, b: number): number {
  const [x, y] = a < b ? [a, b] : [b, a], [xt, xu, yt, yu] = [Math.floor(x / 10), x % 10, Math.floor(y / 10), y % 10], small = y < 100;
  if (x >= 100) return 4;
  if (small && xt === yt && xu > 5 && yu > 5) return 4;
  if (small && (teen(x, y) || twice(x, y) || (x > 9 && xt === yu && xu === yt))) return 4;
  if (y - x === 1 || (x === 0 && (y === 9 || y === 10))) return 3;                          // la O se parece al 9
  if (small && xu === yu && (yt - xt === 1 || (x < 10 && yt === yu))) return 2.5;            // 3 y 13, 24 y 34, 3 y 33
  if (small && (xt === yt || y - x === 2)) return 2;
  return 1 / (1 + Math.log10(1 + y - x));
}
/** las opciones falsas de un número: las más parecidas; entre iguales, al azar */
export function decoys(answer: number, pool: readonly number[], n = OPTIONS - 1, rnd = Math.random): number[] {
  // el azar suma menos que el salto entre "se confunden" (4) y el resto (3): esas van siempre primero
  return pool.filter((x) => x !== answer).map((x) => ({ x, k: likeness(answer, x) + rnd() * 0.99 })).sort((a, b) => b.k - a.k).slice(0, n).map((o) => o.x);
}
/** una ronda: números distintos, cada uno con sus opciones. Vacía si no alcanzan para preguntar */
export function round(pool: readonly number[], n = ROUND, rnd = Math.random): Question[] {
  if (pool.length < OPTIONS) return [];
  const left = [...pool];
  for (let i = left.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [left[i], left[j]] = [left[j], left[i]]; }
  return left.slice(0, n).map((answer) => ({ answer, options: [answer, ...decoys(answer, pool, OPTIONS - 1, rnd)].sort((a, b) => a - b) }));
}
/** lo que se puede preguntar: con seña, sin "Low accuracy" y dentro del tamaño elegido */
export const askable = (signs: ReadonlyMap<number, NumberSign>, max: number): number[] => [...signs.values()].filter((s) => s.fidelity !== "low" && s.value <= max).map((s) => s.value);
