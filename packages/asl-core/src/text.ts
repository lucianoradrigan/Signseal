/**
 * Texto → Seña (I2.2): resolución de una frase en inglés a "chips" de seña (léxico) o de deletreo (alfabeto).
 * Palabra por palabra, NO gramática de ASL. Función pura (sin DOM).
 */
/** `spell`: está en la lista pero no hay una seña que mostrar, así que se deletrea entera (I8, P-21) */
export interface LexEntry { sign_id: string; glosa: string; variantes_de_glosa?: string[]; spell?: boolean }
type SpellReason = "not_in_lexicon" | "number" | "no_sign";
export type Chip =
  | { kind: "sign"; text: string; sign_id: string; gloss: string }
  | { kind: "spell"; text: string; letters: string[]; reason: SpellReason; moving: string[] };

/** letras del alfabeto con movimiento (se muestran estáticas por ahora) */
export const MOVING_LETTERS = ["J", "Z"];

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen",
  "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** 0–999 999 en palabras inglesas (sin "and"); más largo → dígito a dígito */
export function numberToWords(n: number): string[] {
  if (!Number.isInteger(n) || n < 0) return [];
  if (n > 999_999) return String(n).split("").map((d) => ONES[Number(d)]);
  const under1000 = (x: number): string[] => {
    const out: string[] = [];
    if (x >= 100) { out.push(ONES[Math.floor(x / 100)], "hundred"); x %= 100; }
    if (x >= 20) { out.push(TENS[Math.floor(x / 10)]); x %= 10; if (x) out.push(ONES[x]); }
    else if (x > 0 || out.length === 0) out.push(ONES[x]);
    return out;
  };
  if (n >= 1000) { const r = n % 1000; return [...under1000(Math.floor(n / 1000)), "thousand", ...(r ? under1000(r) : [])]; }
  return under1000(n);
}

/** minúsculas, puntuación fuera (los apóstrofos se quitan: "don't" → "dont"), guiones separan */
export function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/['’]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
}

export function lexIndex(lex: LexEntry[]): Map<string, LexEntry> {
  const m = new Map<string, LexEntry>();
  const key = (s: string) => tokenize(s.replace(/_/g, " ")).join(" ");
  for (const e of lex) if (e.spell && !/^[a-z]$/.test(key(e.glosa))) m.set(key(e.glosa), e);     // primero, y solo con su nombre: si otra seña lo tiene como variante, tampoco se muestra esa
  for (const e of lex) {
    if (e.spell) continue;
    if (/^[a-z]$/.test(key(e.glosa))) continue;                                              // una "palabra" de una letra es la letra: se deletrea (I8, P-05)
    const ks = [e.glosa, ...(e.variantes_de_glosa ?? []).map((v) => v.replace(/\d+$/, ""))];   // "DOG1" → "dog"
    for (const k of ks) { const kk = key(k); if (kk && !m.has(kk)) m.set(kk, e); }
  }
  return m;
}

const spell = (text: string, reason: SpellReason): Chip => {
  const letters = text.toUpperCase().replace(/[^A-Z]/g, "").split("");
  return { kind: "spell", text, letters, reason, moving: letters.filter((l) => MOVING_LETTERS.includes(l)) };
};

/**
 * Coincidencia voraz de hasta 3 palabras ("thank you", "look at"); si no hay seña, deletreo letra por letra. Los números
 * se pasan a palabras inglesas y cada palabra se busca o se deletrea (limitación: no hay señas de números todavía).
 */
export function resolveText(text: string, lex: LexEntry[] | Map<string, LexEntry>, maxN = 3): Chip[] {
  const idx = lex instanceof Map ? lex : lexIndex(lex);
  const toks: { w: string; num: boolean }[] = [];
  for (const t of tokenize(text)) {
    if (/^\d+$/.test(t)) for (const w of numberToWords(Number(t))) toks.push({ w, num: true });
    else if (/^\d/.test(t) || /\d/.test(t)) for (const part of t.match(/\d+|[a-z]+/g) ?? []) {
      if (/^\d+$/.test(part)) for (const w of numberToWords(Number(part))) toks.push({ w, num: true }); else toks.push({ w: part, num: false });
    }
    else toks.push({ w: t, num: false });
  }
  // una sola letra es la letra, aunque alguna seña la tenga como variante ("I" en ME, que sí vale dentro de una frase)
  if (toks.length === 1 && /^[a-z]$/.test(toks[0].w)) return [spell(toks[0].w, "not_in_lexicon")];
  const out: Chip[] = [];
  for (let i = 0; i < toks.length;) {
    let hit: { e: LexEntry; n: number } | null = null;
    for (let n = Math.min(maxN, toks.length - i); n >= 1; n--) {
      const e = idx.get(toks.slice(i, i + n).map((x) => x.w).join(" "));
      if (e) { hit = { e, n }; break; }
    }
    if (hit) {
      const text = toks.slice(i, i + hit.n).map((x) => x.w).join(" ");
      out.push(hit.e.spell ? spell(text, "no_sign") : { kind: "sign", text, sign_id: hit.e.sign_id, gloss: hit.e.glosa });
      i += hit.n;
    } else { out.push(spell(toks[i].w, toks[i].num ? "number" : "not_in_lexicon")); i++; }
  }
  return out;
}
