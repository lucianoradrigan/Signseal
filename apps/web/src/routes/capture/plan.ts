/** Plan de ítems del protocolo T3 v1.1 (docs/t3/protocolo_v1.1.md): niveles, bloques y orden aleatorio con semilla. */
export type Bloque = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "R";
export type Nivel = "basico" | "completo" | "celular";
export interface PlanItem { item_id: string; bloque: Bloque; task: "letra" | "deletreo" | "deletreo_natural" | "palabra" | "frase" | "reposo";
  prompt: Record<string, unknown>; extractor: "hand" | "holistic"; seconds: number; instruction: string; repeticion: number }

export const LETTERS = "ABCDEFGHIKLMNOPQRSTUVWXY".split("");
export const B_BASIC = ["MARIA", "OSAKA", "BEN", "BOOK", "WATER", "FRIEND"];
export const B_FULL = ["LIMA", "ANA", "LEO", "PERU", "CHILE", "OMAR", "KIM", "CAT", "HOUSE", "MUSIC", "TABLE", "PHONE", "GREEN", "SCHOOL"];
export const C_WORDS = ["MARIA", "OSAKA", "BOOK", "WATER", "FRIEND"];
export const D_WEAK = ["after", "on", "in", "shop", "yourself", "each", "ride", "helicopter", "before", "jump", "empty", "read", "chocolate",
  "all", "touch", "night", "fish", "closet", "giraffe", "dance", "chair", "clean"];
export const D_BASIC = ["tree", "room", "cow", "milk", "shoes", "apple", "brother", "person", "animal", "hungry", "man", "high", "mouth", "dirty"];
export const D_REST = ["drop", "thirsty", "girl", "later", "uncle", "brown", "many", "hear", "white", "give", "dry", "like", "arm", "listen"];
export const E_SENTENCES = ["brother like apple", "girl hungry", "man give milk", "after night dance", "cow drink water", "uncle read before",
  "fish many", "chair dirty clean", "person listen", "later shop shoes"];

/** mulberry32: orden reproducible a partir de orden.semilla */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function buildPlan(nivel: Nivel, cara: boolean, seed: number, signIdOf: (gloss: string) => string | undefined): PlanItem[] {
  const r = rng(seed);
  const out: PlanItem[] = [];
  const add = (it: Omit<PlanItem, "repeticion">) => out.push({ ...it, repeticion: 1 });
  for (const l of shuffle(LETTERS, r)) add({ item_id: `A_${l}`, bloque: "A", task: "letra", prompt: { text: l, letter: l }, extractor: "hand", seconds: 3,
    instruction: `Sign the letter ${l} and hold it until the beep` });
  const weak = (reps: number) => {
    for (let rep = 1; rep <= reps; rep++) for (const g of shuffle(D_WEAK, r)) {
      out.push({ item_id: `D_${g}_${rep}`, bloque: "D", task: "palabra", prompt: { text: g, sign_id: signIdOf(g) ?? null }, extractor: "holistic", seconds: 4,
        instruction: `Sign ${g.toUpperCase()}`, repeticion: rep });
    }
  };
  const words = (ws: string[]) => { for (const g of shuffle(ws, r)) add({ item_id: `D_${g}_1`, bloque: "D", task: "palabra", prompt: { text: g, sign_id: signIdOf(g) ?? null },
    extractor: "holistic", seconds: 4, instruction: `Sign ${g.toUpperCase()}` }); };
  const spell = (ws: string[]) => { for (const w of shuffle(ws, r)) add({ item_id: `B_${w}`, bloque: "B", task: "deletreo", prompt: { text: w }, extractor: "holistic",
    seconds: 2 * w.length + 2, instruction: `Fingerspell ${w} slowly, holding each letter` }); };
  const rest = (s: number) => add({ item_id: `F_reposo_${s}`, bloque: "F", task: "reposo", prompt: { text: "Take a break — no need to sign" }, extractor: "holistic",
    seconds: s, instruction: "Take a break — no need to sign. Talk, touch your face, drink water, use your phone…" });
  if (nivel === "celular") {
    if (cara) { weak(1); rest(120); }
    return out;
  }
  spell(B_BASIC);
  if (!cara) return out;                                   // sin cara: solo A y B (solo mano)
  if (nivel === "completo") spell(B_FULL);
  if (nivel === "completo") for (const w of shuffle(C_WORDS, r)) add({ item_id: `C_${w}`, bloque: "C", task: "deletreo_natural", prompt: { text: w },
    extractor: "holistic", seconds: 4, instruction: `Fingerspell ${w} as you would in conversation` });
  // D: las 22 débiles × 2 (la repetición 2 después de la 1) + 14 del básico (+ 14 restantes en completo)
  weak(1);
  words(nivel === "completo" ? [...D_BASIC, ...D_REST] : D_BASIC);
  for (const g of shuffle(D_WEAK, r)) out.push({ item_id: `D_${g}_2`, bloque: "D", task: "palabra", prompt: { text: g, sign_id: signIdOf(g) ?? null },
    extractor: "holistic", seconds: 4, instruction: `Sign ${g.toUpperCase()}`, repeticion: 2 });
  if (nivel === "completo") for (const [i, s] of shuffle(E_SENTENCES, r).entries()) add({ item_id: `E_${i + 1}`, bloque: "E", task: "frase",
    prompt: { text: s, glosses: s.split(" ").map((g) => signIdOf(g) ?? g) }, extractor: "holistic", seconds: 8, instruction: `Sign the sentence: ${s.toUpperCase()}` });
  rest(120);                                               // F al final del nivel
  return out;
}

/** Plan mínimo de prueba (?plan=ci): una letra y una palabra; solo para la prueba de punta a punta. */
export function ciPlan(signIdOf: (g: string) => string | undefined): PlanItem[] {
  return [
    { item_id: "A_B", bloque: "A", task: "letra", prompt: { text: "B", letter: "B" }, extractor: "hand", seconds: 2, instruction: "Sign the letter B and hold it until the beep", repeticion: 1 },
    { item_id: "D_book_1", bloque: "D", task: "palabra", prompt: { text: "book", sign_id: signIdOf("book") ?? null }, extractor: "holistic", seconds: 2, instruction: "Sign BOOK", repeticion: 1 },
  ];
}
