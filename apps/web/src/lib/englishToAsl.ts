/**
 * Draft (Text to ASL): de una oración en inglés a una glosa, con reglas. Función pura: sin red, sin modelos y sin DOM.
 * Primero decide qué pasa con cada palabra según las que la rodean; después ordena las señas (la condición y el tiempo primero, la pregunta WH al final).
 * Ninguna palabra desaparece: cada una lleva al menos un estado, una frase que lo explica y las reglas que lo justifican (`aslRules.ts`, una por fila de
 * docs/GRAMATICA_ASL.md). Si no se reconoce la forma de la oración, `pattern` es null y la página lo dice.
 */
import { RULES, type RuleId } from "@/lib/aslRules";
import { ADJ, ADVERB, ARTICLE, BARE, BE, DAY, degree, DEMO, DO, HAVE, IDIOMS, INSIDE, INTENSE, JOINED, MASS, MODAL, MONTH, NAMES, NEGATIVE, NUMBER, numberWords, PART, PERIOD, PLACE_PREP, PLACES, POSSESSIVE, PREP, QUANTITY, SEASON, singular, SUBJECT, TOWARD, VERB, verbOf, WAS, WEATHER, WH } from "@/lib/englishWords";
import { ownSense, unsureSense } from "@/lib/senseRules";
import { BLOCKED, otherSense, SENSES } from "@/lib/wordSenses";
export { RULES, type RuleId };

export type Status = "signed" | "changed" | "moved" | "replaced" | "inside" | "face" | "simplified" | "skipped" | "spelled" | "missing";
export type Preset = "nmm_yes_no_question" | "nmm_wh_question" | "nmm_negation" | "nmm_conditional" | "nmm_topic";
export interface EnglishWord {
  text: string; /** el primero es el principal; el segundo, si lo hay, es "moved" */ states: Status[]; rules: RuleId[]; /** la frase que se muestra; null si se seña tal cual */ tip: string | null;
  /** el clip muestra uno de varios sentidos */ sense?: string; /** posiciones de la glosa que salen de esta palabra */ gloss: number[];
}
export interface GlossSign { label: string; /** nombre en el diccionario; null si se deletrea */ sign: string | null; letters?: string; word: number }
export interface Mark { preset: Preset; from: number; to: number }
export interface Guide { kind: "long" | "order" | "sense" | "question"; text: string; /** otra forma de escribirlo, que sí calza con una regla */ try?: string }
export interface AslSentence { text: string; /** forma reconocida, o null */ pattern: string | null; words: EnglishWord[]; gloss: GlossSign[]; marks: Mark[]; /** la última seña se sostiene (preguntas) */ hold: boolean; guides: Guide[] }
/** la glosa del diccionario para una palabra o frase en minúsculas, o null si no hay seña */
export type FindSign = (words: string) => string | null;

export const MAX_SENTENCES = 3, MAX_CHARS = 200, LONG = 14;
interface Tok { text: string; w: string; cap: boolean; /** la separa una coma de la anterior */ comma: boolean }
/** separa "I'm" en "I" y "'m"; las negativas ("don't") quedan enteras. Conserva cómo se escribió */
export function tokens(s: string): Tok[] {
  const out: Tok[] = []; let comma = false;
  for (const raw of s.replace(/[’‘`´]/g, "'").split(/([^\p{L}\p{N}']+)/u)) {
    if (!/[\p{L}\p{N}]/u.test(raw)) { if (/[,;:]/.test(raw)) comma = true; continue; }
    const t = raw.replace(/^'+|'+$/g, ""), m = /^([\p{L}\p{N}]+)('m|'re|'s|'ll|'ve|'d)$/iu.exec(t);
    const j = JOINED[t.toLowerCase()], parts = m && t.toLowerCase() !== "let's" ? [m[1], m[2]] : j ? [t.slice(0, j[0].length), t.slice(j[0].length)] : [t];
    for (const [k, x] of parts.entries()) { out.push({ text: x, w: j ? j[k] : BARE[x.toLowerCase()] ?? x.toLowerCase(), cap: /^\p{Lu}/u.test(x), comma: comma && out.length > 0 }); comma = false; }
  }
  return out;
}
/** oraciones de un texto; `cut`: había más de MAX_SENTENCES o de MAX_CHARS */
export function splitSentences(text: string): { list: string[]; cut: boolean } {
  const all = text.slice(0, MAX_CHARS).replace(/\b(Mr|Mrs|Ms|Dr|St)\./g, "$1").match(/(?:[^.!?\n]|\.(?=\d))+[.!?]*/g)?.map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x)) ?? [];
  return { list: all.slice(0, MAX_SENTENCES), cut: text.length > MAX_CHARS || all.length > MAX_SENTENCES };
}

/** una seña de la oración, todavía en el orden del inglés: `at` es su lugar */
interface Piece { label: string; sign: string | null; letters?: string; words: number[]; at: number }
const FOOD = new Set("coffee tea pizza lemonade burger burgers hamburger sandwich sandwiches food salad fries soup taco tacos dogs dog cake water juice soda ice".split(" "));
const PRON: Record<string, string> = { i: "me", me: "me", he: "he/she/it", she: "he/she/it", it: "he/she/it", him: "he/she/it" };
const NO_SIGN = "SignSeal doesn't have this sign yet, so it's fingerspelled.";
const q = (s: string) => `“${s}”`;
const LONG_TEXT = "Long sentences are harder to get right. Shorter ones work better.";
function senseGuide(words: EnglishWord[]): Guide | null { const many = words.filter((x) => x.sense || x.rules.includes("G67")).map((x) => q(x.text.toLowerCase())); return many.length ? { kind: "sense", text: `${[...new Set(many)].join(", ")}: more than one meaning in English. ${many.length > 1 ? "These signs" : "This sign"} may not match yours.` } : null; }

const has = (W: string[], i: number, ...s: (Set<string> | string)[]) => i >= 0 && i < W.length && s.some((x) => (typeof x === "string" ? x === W[i] : x.has(W[i])));
/** "I'm hungry, do you want pizza?": dónde se separan la afirmación y la pregunta, o null */
function twoParts(text: string): [string, string] | null {
  // "Can you help me, I'm lost.": primero la pregunta
  for (const m of text.matchAll(/,\s*/g)) {
    const a = text.slice(0, m.index), b = text.slice(m.index + m[0].length), A = tokens(a).map((t) => t.w), B = tokens(b).map((t) => t.w), aux = (W: string[], i: number) => has(W, i, BE, WAS, DO, HAVE, MODAL, NEGATIVE, "can't", "won't");
    if (A.length > 2 && B.length > 2 && ((aux(A, 0) && has(A, 1, SUBJECT, POSSESSIVE, ARTICLE)) || (has(A, 0, WH) && (aux(A, 1) || has(A, 1, "'s")))) && ((has(B, 0, SUBJECT) && (aux(B, 1) || has(B, 1, "'s") || VERB.has(B[1]) || !!verbOf(B[1]))) || (has(B, 0, POSSESSIVE, ARTICLE) && [2, 3].some((k) => aux(B, k) || has(B, k, "'s"))))) return [`${a}?`, `${b.replace(/[?\s]+$/, "")}${/[.!]\s*$/.test(b) ? "" : "."}`];
  }
  if (!/\?["')\s]*$/.test(text)) return null;
  for (const m of text.matchAll(/[,;]\s*|\s+(?=(?:and|but|so)\s)/gi)) {
    const a = text.slice(0, m.index), b = text.slice(m.index + m[0].length), A = tokens(a).map((t) => t.w), B = tokens(b).map((t) => t.w); let j = 0; while (has(B, j, "and", "but", "so")) j++;
    const aux = (i: number) => has(B, i, BE, WAS, DO, HAVE, MODAL, NEGATIVE, "can't", "won't"), own = A.some((x, i) => i > 0 && (has(A, i, BE, WAS, DO, HAVE, MODAL, NEGATIVE, "'s", "can't", "won't") || VERB.has(x) || !!verbOf(x)));
    if (A.length < 3 || !own || has(A, 0, "if", "when") || B.length - j < 1) continue;
    if (j > 0 && B.length - j === 1 && has(B, j, SUBJECT)) return [`${a}.`, b]; if (B.length - j < 3) continue;
    if (m[0].startsWith(",") && has(B, j, "who", "what", "which") && (VERB.has(B[j + 1]) || !!verbOf(B[j + 1]))) return [`${a}.`, b];
    if ((has(B, j, WH) && [1, 2, 3].some((k) => aux(j + k) || has(B, j + k, "'s"))) || (aux(j) && has(B, j + 1, SUBJECT, POSSESSIVE, ARTICLE, DEMO, "there", "something", "someone", "somebody", "anyone", "anybody", "anything", "everyone", "everybody"))) return [`${a}${has(A, 0, WH, BE, DO, MODAL) ? "?" : "."}`, b];
  }
  return null;
}
/** una oración */
export function englishToAsl(text: string, signs: FindSign): AslSentence {
  const two = twoParts(text);
  if (two) {
    const [a, b] = two.map((x) => englishToAsl(x, signs)), g = a.gloss.length, w = a.words.length, kinds = (k: Guide["kind"]) => [...a.guides, ...b.guides].filter((x) => x.kind === k);
    const guides: Guide[] = w + b.words.length > LONG ? [{ kind: "long", text: LONG_TEXT }] : []; if (kinds("order").length) guides.push({ ...kinds("order")[0], try: undefined }); const senses = kinds("sense"); if (senses.length) guides.push(senses.length === 1 ? senses[0] : senseGuide([...a.words, ...b.words])!);
    return { text, pattern: a.pattern && b.pattern, words: [...a.words, ...b.words.map((x) => ({ ...x, gloss: x.gloss.map((k) => k + g) }))], gloss: [...a.gloss, ...b.gloss.map((x) => ({ ...x, word: x.word + w }))], marks: [...a.marks, ...b.marks.map((m) => ({ ...m, from: m.from + g, to: m.to + g }))], hold: b.hold, guides };
  }
  const find: FindSign = (x) => (BLOCKED.has(x) ? null : signs(x));
  const T = tokens(text), W = T.map((t) => t.w), n = W.length, asks = /\?["')\s]*$/.test(text), words: EnglishWord[] = T.map((t) => ({ text: t.text, states: ["missing"], rules: [], tip: null, gloss: [] })), pieces: Piece[] = [], done = W.map(() => false);
  const is = (i: number, ...s: (Set<string> | string)[]) => i >= 0 && i < n && s.some((x) => (typeof x === "string" ? x === W[i] : x.has(W[i])));
  const say = (i: number, s: Status, tip: string | null, ...rules: RuleId[]) => { words[i] = { ...words[i], states: [s], rules, tip }; done[i] = true; };
  const put = (ws: number[], sign: string, label = sign, at = ws[0]) => pieces.push({ label: label.toUpperCase(), sign, words: ws, at });
  const spell = (i: number, as = T[i].text) => { const letters = as.normalize("NFD").replace(/[^A-Za-z]/g, "").toUpperCase(); if (letters) pieces.push({ label: [...letters].join("-"), sign: null, letters, words: [i], at: i }); return !!letters; };
  /** ASL la seña y aquí no está: se deletrea, y el aviso lo dice */
  const miss = (i: number, tip: string | null = null, ...rules: RuleId[]) => { const w = W[i], base = T[i].cap && i > 0 ? null : !ADJ.has(w) && !w.includes("'") ? (is(i - 1, ARTICLE, POSSESSIVE, QUANTITY, ADJ) ? singular(w) : null) ?? verbOf(w)?.base ?? singular(w) : null, ok = spell(i, (is(i, "used", "done", "hers", "ours", "theirs", "its") || (w === "left" && !is(i + 1, POSSESSIVE, ARTICLE, "it", "him", "them", "me")) || (w === "bit" && is(i - 1, "a", "little")) || (w === "broke" && is(i - 1, BE, WAS, "'s", "be", "feel", "feels", "felt", "still", "so", "totally")) ? null : base) ?? undefined); say(i, "missing", tip ?? (ok ? NO_SIGN : "SignSeal doesn't have this sign yet."), ...(rules.length ? rules : (["G68"] as const))); };
  const asVerb = (i: number) => (i < 0 || i >= n ? null : VERB.has(W[i]) ? W[i] : verbOf(W[i])?.base ?? null);
  const skip = (i: number, ...s: (Set<string> | string)[]) => { while (is(i, ...s)) i++; return i; };

  // --- MY NAME: "My name is Sara". El orden y la repetición salen de un video (G12)
  if (!asks && n === 4 && W[0] === "my" && W[1] === "name" && (W[2] === "is" || W[2] === "'s") && /^\p{L}{2,}$/u.test(T[3].text) && !ARTICLE.has(W[3]) && (T[3].cap || !find(W[3])) && find("me") && find("name")) {
    put([0], "me"); put([1], "name"); spell(3); put([0], "me", "me", 4);
    say(0, "replaced", "Signers often point to themselves before NAME.", "G12"); say(1, "signed", null); say(2, "simplified", "ASL has no separate sign for “is”. A nod can do that work, but this signer doesn't nod yet.", "G02"); say(3, "spelled", "Names are usually fingerspelled.", "G11");
    return { text, pattern: "name", words: words.map((x, i) => ({ ...x, gloss: [[0, 3], [1], [], [2]][i] })), gloss: pieces.map((p) => ({ label: p.label, sign: p.sign, ...(p.letters ? { letters: p.letters } : {}), word: p.words[0] })), marks: [], hold: false, guides: [] };
  }

  // --- qué clase de oración es
  const lead = skip(0, "hey", "hi", "hello", "please", "well", "so", "and", "but", "ok", "okay", "yes", "no", "oh", "excuse", "sorry"), isAux = (i: number) => is(i, BE, WAS, DO, HAVE, MODAL, NEGATIVE, "can't", "won't", "cannot");
  const np = (i: number) => is(i, SUBJECT, POSSESSIVE, ARTICLE, DEMO, "there", "anyone", "everyone", "someone", "everybody") || (i < n && T[i].cap);
  // "Mom, where are you?", "Hey Sara, do you…": el nombre de quien escucha no cambia la pregunta
  const opens = (k: number) => k < n && (is(k, WH) || (isAux(k) && np(k + 1))), called = asks ? T.findIndex((t, k) => k > 0 && k <= lead + 3 && t.comma && opens(k) && !W.slice(0, k).some((x) => SUBJECT.has(x) || is(W.indexOf(x), "if", "when") || (VERB.has(x) && x !== "excuse"))) : -1, start = called > 0 ? called : lead < n ? lead : 0;
  /** dónde empieza la pregunta: "If it rains, do you want…?" pregunta en la segunda parte */
  const second = asks && is(start, "if", "when") && !isAux(start + 1) ? W.findIndex((_, k) => k > start + 2 && ((T[k].comma && opens(k)) || (is(k, DO, MODAL) && is(k + 1, SUBJECT)))) : -1, qs = second > 0 ? second : start;
  let whAt = -1, whEnd = -1;
  if (is(qs, WH) || (is(qs, PREP) && is(qs + 1, WH) && asks)) {
    const s = is(qs, WH) ? qs : qs + 1; let e = s + 1; while (e < n && !isAux(e) && !is(e, SUBJECT, "'s") && e - s < 5) e++;
    const aux = isAux(e) || is(e, "'s"), bare = !aux && asks && !is(e, SUBJECT);
    if (!(is(s, "what") && is(s + 1, "a", "an") && !asks) && !(is(s, "why") && is(s + 1, "don't") && is(s + 2, "we"))) if ((aux && !(is(s, "when", "how") && !asks && !np(e + 1))) || bare || (asks && s === qs)) { whAt = s; whEnd = aux ? e : Math.min(e, s + 1); if (is(s, "how") && is(s + 1, "many", "much", "old") && whEnd < s + 2) whEnd = s + 2; if (bare && !is(s + 1, "time", "day", "color", "kind", "book") && !is(s, "how", "which", "whose")) whEnd = s + 1; }
  }
  const whAux = whEnd; if (whAt >= 0) whEnd = whAt + (is(whAt, "how") && (is(whAt + 1, "many", "much", "often", "far") || is(whAt + 1, ADJ)) && !isAux(whAt + 1) ? 2 : 1);
  const wh = whAt >= 0, invert = !wh && !(n === 3 && is(0, "so", "neither", "nor") && !asks) && isAux(qs) && qs < n && (is(qs + 1, SUBJECT, "there") || (asks && np(qs + 1)) || (asks && qs + 1 < n) || (np(qs + 1) && (is(qs, "is", "are", "was", "were", "does", "did", "can", "will", "should", "isn't", "doesn't", "didn't") || (is(qs, "do") && W.slice(qs + 3).some((x) => VERB.has(x)) && !W.includes("before") && !W.includes("and"))))) && !is(qs, "'s") && !(is(qs, DO) && is(qs + 1, "it") && !asks), yesno = invert || (asks && !wh);
  const auxAt = wh ? (isAux(whAux) || is(whAux, "'s") ? whAux : -1) : invert ? qs : -1;
  /** dónde termina el sujeto de una pregunta: ahí van CAN, FUTURE o FINISH */
  const subjEnd = (i: number): number => { if (is(i, SUBJECT, "there")) return is(i + 1, "and") && np(i + 2) ? subjEnd(i + 2) : i + 1; let e = skip(i, ARTICLE, POSSESSIVE, DEMO); while (e < n - 1 && is(e, ADJ)) e++; e++; if (is(e, "'s")) e += 2; if (is(e, "and")) e = subjEnd(e + 1); return Math.min(e, n); };
  const behind = wh && is(whAt, "who", "what", "which") && auxAt >= 0 && VERB.has(W[auxAt + 1] ?? "") ? -1 : auxAt >= 0 && auxAt + 1 < n ? subjEnd(auxAt + 1) - 0.5 : -1;

  /** "…, aren't you?": pregunta lo mismo, no niega */
  const tag = asks && !invert && !wh && n > 3 && is(n - 1, SUBJECT) && isAux(n - 2) ? n - 2 : -1;

  // --- la condición: "if" al principio o al final
  let ifAt = W.indexOf("if"), ifEnd = -1;
  if (ifAt >= 0 && (asVerb(ifAt - 1) && is(ifAt - 1, "know", "wonder", "ask", "see", "asked", "check", "sure") || is(ifAt - 1, "as", "even", "sure", "only") || [2, 3, 4].some((d) => ifAt - d >= 0 && !T[ifAt].comma && ["know", "wonder", "ask", "tell"].includes(asVerb(ifAt - d) ?? "") && !W.slice(ifAt - d + 1, ifAt).some((x) => VERB.has(x))))) ifAt = -1;
  const whenAt = wh && is(whAt, "when") ? -1 : W.findIndex((x, i) => x === "when" && i < n - 1 && i > whEnd && !(asVerb(i - 1) && !is(i - 1, BE, WAS) && ["know", "tell", "ask", "remember", "forget", "say", "see"].includes(asVerb(i - 1)!)) && !(is(i - 1, "me", "you", "us", "him", "her", "them") && ["know", "tell", "ask", "remember", "show", "say"].includes(asVerb(i - 2) ?? "")) && !is(i - 1, "since")); if (ifAt < 0) ifAt = whenAt;
  if (ifAt >= 0) {
    ifEnd = n;
    if (ifAt <= start) {
      const c = T.findIndex((t, i) => i > ifAt + 1 && t.comma), th = W.indexOf("then", ifAt); ifEnd = c > 0 ? c : th > 0 ? th : -1;
      // sin coma: la segunda parte empieza con otro sujeto después del primer verbo
      if (ifEnd < 0) { let v = ifAt + 2; while (v < n && !asVerb(v) && !is(v, BE, WAS, "'s")) v++; let k = v + 1; while (k < n && !((is(k, SUBJECT) && !is(k, "it", "you")) || (is(k, "you", "it", "my", "your", "the") && (isAux(k + 1) || isAux(k + 2))) || is(k, "please", "don't") || (is(k, VERB) && k > v + 1 && !is(k - 1, "to", ARTICLE, POSSESSIVE, ADJ)))) k++; ifEnd = k < n ? k : n; }
    }
  }
  const inIf = (i: number) => ifAt >= 0 && i >= ifAt && i < ifEnd, seg = (i: number) => (ifAt < 0 || inIf(Math.floor(i)) ? 0 : 1);

  // "I'm tired, so I'm staying home tonight": el tiempo va delante de su propia parte, no de las dos
  const own = (a: number, b: number) => W.slice(a, b).some((_, k) => isAux(a + k) || is(a + k, "'s") || !!asVerb(a + k)), clause = ifAt < 0 && !wh && !yesno ? W.findIndex((_, i) => i > 1 && is(i, "and", "but", "so", "because") && !is(i + 1, "of") && own(1, i) && own(i + 2, n) && (is(i + 1, SUBJECT, POSSESSIVE, ARTICLE) || (T[i].comma && is(i, "so", "but")) || is(i + 1, "there", "today", "tomorrow", "yesterday", "tonight", "now", "last", "next"))) : -1;

  // --- el tiempo: qué palabras forman un grupo de tiempo
  const time: [number, number][] = [];
  const timeAt = (i: number): number => {
    let e = i;
    if (is(i, "in") && !W.slice(0, i).some((x, k) => WAS.has(x) || x === "can" || x === "could" || x === "did" || (verbOf(x)?.how === "past" && !is(k - 1, HAVE)))) { const k = is(i + 1, "a", "an") ? skip(i + 2, "few", "couple", "half") : skip(i + 1, NUMBER); if ((k > i + 1 || /^\d+$/.test(W[i + 1] ?? "")) && is(k > i + 1 ? k : i + 2, "minute", "minutes", "hour", "hours", "day", "days", "week", "weeks", "month", "months", "year", "years", "second", "seconds")) return (k > i + 1 ? k : i + 2) + 1; }
    if (is(i, "the") && is(i + 1, "day") && ((is(i + 2, "after") && is(i + 3, "tomorrow")) || (is(i + 2, "before") && is(i + 3, "yesterday")))) return i + 4;
    if (is(i, "by") && i > 0 && (is(i + 1, DAY, "tomorrow", "tonight", "noon", "midnight", "now") || (is(i + 1, "next") && is(i + 2, DAY, PERIOD, MONTH)))) return is(i + 1, "next") ? i + 3 : i + 2;
    if (is(i, "on", "in", "at", "this") && !is(i, "this")) {
      if (is(i, "on") && is(i + 1, "the") && /^(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(st|nd|rd|th))$/.test(W[i + 2] ?? "") && (i + 3 >= n || T[i + 3].comma || is(i + 3, "of", "and", "at"))) return i + 3; if (is(i, "in") && /^(19|20)\d\d$/.test(W[i + 1] ?? "")) return i + 2; if (is(i, "on", "at") && is(i + 1, "christmas", "thanksgiving", "easter", "halloween", "hanukkah", "weekends", "holidays")) return i + 2; if (is(i, "on") && is(i + 1, "the") && is(i + 2, "weekend", "weekends")) return i + 3; if (is(i, "on") && is(i + 1, DAY)) e = i + 2; else if (is(i, "in") && (is(i + 1, MONTH) || (is(i + 1, "the") && is(i + 2, PART, SEASON)) || is(i + 1, SEASON))) e = is(i + 1, "the") ? i + 3 : i + 2;
      else if (is(i, "at") && (is(i + 1, "night", "noon", "midnight") || (is(i + 1, NUMBER) || /^\d{1,2}$/.test(W[i + 1] ?? "")) && !(singular(W[i + 2] ?? "") && find(singular(W[i + 2])!)) && !(T[i + 2]?.cap && !T[i + 2].comma && !is(i + 2, DAY, "am", "pm", "i")))) e = i + 2; else return i;
      if (is(i, "at") && is(e, "in") && is(e + 1, "the") && is(e + 2, PART)) return e + 3; if (is(e, "o'clock", "am", "pm", PART) && is(e - 1, DAY, NUMBER, /^\d/.test(W[e - 1]) ? W[e - 1] : "")) e++; return e;
    }
    { const k = is(i, "a", "an") || is(i, NUMBER, "many", "few", "some") || /^\d+$/.test(W[i]) ? skip(i + 1, "few", NUMBER) : i; if (k > i && is(k + 1, "ago")) return k + 2; if (is(i, "long") && is(i + 1, "ago")) return i + 2; }
    if (is(i, "last", "next", "this") && (is(i + 1, DAY, PERIOD, PART, MONTH))) { e = i + 2; return is(e, PART) && is(e - 1, DAY) ? e + 1 : e; }
    if (is(i, "yesterday", "today", "tomorrow", "tonight") || (is(i, "now") && !is(i - 1, "right"))) return is(i + 1, PART) && !is(i, "now", "tonight") ? i + 2 : i + 1;
    if (is(i, "right") && is(i + 1, "now")) return i + 2;
    if (is(i, DAY) && !is(i - 1, "every", "each", "happy", ARTICLE, BE, WAS, "'s")) return is(i + 1, PART) ? i + 2 : i + 1;
    return i;
  };
  for (let i = 0; i < n;) { const e = timeAt(i); if (e > i) { time.push([i, e]); i = e; } else i++; }
  const timed = (i: number) => time.find(([a, b]) => i >= a && i < b);
  // "Today is Monday", "What day is today?", "See you tomorrow": ahí el tiempo no es un marco, y se queda donde está
  const past = W.some((x, i) => WAS.has(x) || is(i, "did", "didn't", "will", "'ll", "won't", "going", "might") || (verbOf(x)?.how === "past" && !ADJ.has(x))), moves = time.filter(([a, b]) => { if (is(a - 1, "to") && !(wh && asVerb(a - 2))) return false; if (invert && is(auxAt, BE, WAS) && is(a, "in", "on") && b === n && a === Math.ceil(behind)) return false; if ((is(b, "or", "and", "through", "to", "until") && timeAt(b + 1) > b + 1 && !is(timeAt(b + 1), SUBJECT, POSSESSIVE, ARTICLE)) || (is(a - 1, "or", "and", "through", "to", "until") && time.some(([, y]) => y === a - 1))) return false; if (!past && ((is(a, "at") && is(a + 1, "night")) || (is(a, "in") && (is(a + 1, "the") || (is(a + 1, MONTH, SEASON) && !W.some((x, k) => x.endsWith("ing") && is(skipBack(k), BE, "'m", "'re", "'s"))))))) return false; if (is(a, "at") && !is(a + 1, "night")) return false; if (W.slice(a, b).some((x) => (DAY.has(x) || x === "weekends" || x === "holidays") && x.endsWith("s")) || (is(a, "in") && is(a + 1, "the") && W.slice(clause > 0 && a > clause ? clause : 0, clause > a ? clause : n).some((x) => ["usually", "always", "often", "sometimes", "never"].includes(x)))) return false; const s0 = ifAt >= 0 && !inIf(a) && ifAt === 0 ? ifEnd : inIf(a) ? ifAt + 1 : clause > 0 && a > clause ? clause + 1 : start; if (a <= s0) return false; if (is(a - 1, BE, WAS, "'s", "'re", "'m") && (b === n) && !is(0, SUBJECT) && !(a - 2 >= 0 && np(a - 2) && false)) return false; if (is(a - 1, "see", "and", "or", "until", "since", "of", "about", "for", "is") || (is(a - 2, "see", "meet") && is(a - 1, "you") && a <= 3)) return false; return !(wh && is(whAt, "when")); });
  const goesFirst = (i: number) => moves.some(([a, b]) => i >= a && i < b), hasTime = time.length > 0;
  /** "The bank was closed, so I will pay on Monday": el día es de la otra parte y no dice cuándo estaba cerrado */
  const partEnd = (i: number) => { const k = W.findIndex((x, j) => j > i + 1 && (x === "so" || x === "but" || x === "and" || x === "because") && (T[j].comma || x === "but" || x === "because") && (np(j + 1) || (T[j].comma && x !== "and")) && W.slice(j + 1).some((y) => VERB.has(y) || !!verbOf(y) || BE.has(y) || WAS.has(y) || MODAL.has(y))); return k < 0 ? n : k; };
  const partStart = (i: number) => { for (let j = i; j > 0; j--) if (partEnd(j - 1 > 0 ? j - 2 : 0) === j - 1 && is(j - 1, "so", "but", "and", "because")) return j; return 0; };
  const timeFor = (i: number) => time.some(([a]) => a < partEnd(i));

  // "So do I", "Neither am I"
  if (n === 3 && is(0, "so", "neither", "nor") && isAux(1) && is(2, SUBJECT) && !asks) for (const k of [0, 1]) miss(k, "These words together mean “me too” or “me neither”. Try writing it that way.", "G66");

  // --- palabra por palabra
  const sensed = (i: number, r: { states: Status[]; rules: RuleId[]; tip: string | null }) => { const s = SENSES[W[i]] ?? SENSES[verbOf(W[i])?.base ?? ""] ?? SENSES[singular(W[i]) ?? ""]; if (s) { words[i].sense = s; words[i].rules = [...r.rules, "G67"]; words[i].tip = `${r.tip ? `${r.tip} ` : ""}This word has more than one meaning. Here the sign means ${s}.`; } };
  const quantified = (i: number) => { let k = i - 1; while (k >= 0 && is(k, ADJ)) k--; if (is(k, DEMO, POSSESSIVE, "the") && is(k - 1, "of") && is(k - 2, "both")) return true; if (is(k, POSSESSIVE, DEMO) && is(k - 1, "both")) return true; return is(k, QUANTITY, NUMBER) || (k >= 0 && /^\d+$/.test(W[k])) || (is(k, "of") && is(k - 1, "lot", "lots")); };
  /** ¿"works" es un verbo aquí, y no "more than one work"? */
  const verbHere = (i: number) => { const p = i - 1; if (p > 0 && T[i].comma && asVerb(p) && !is(p - 1, ARTICLE, POSSESSIVE)) return true; if (p > 0 && asVerb(p) && is(p - 1, ARTICLE, POSSESSIVE, DEMO, ADJ) && !is(p, ADJ)) return true; if (is(p, ARTICLE, POSSESSIVE, DEMO, QUANTITY, ADJ, PREP, "'s") && !is(p, "to", "it")) return false; return is(p, "he", "she", "it", "who", "what", "that", "this", ADVERB, "never", "always") || (p >= 0 && !asVerb(p) && !isAux(p)) || (p >= 0 && T[p].cap && !is(p, "i")); };
  /** ¿la seña de esta palabra vale en este sentido? */
  const fits = (i: number, b?: string) => !!find(b ?? W[i]) && !unsureSense(i, W, [b], T.map((t) => t.comma));
  const content = (i: number) => {
    const w = W[i], V = verbOf(w), sg = singular(w), num = numberWords(w);
    const own = ownSense(i, W, [V?.base, sg], T.map((t) => t.comma)); if (own && find(own.sign)) {
      put([i], own.sign); const how = V && V.base !== w && !is(i - 1, ARTICLE, POSSESSIVE) ? V.how : null;
      if (how === "past") say(i, "changed", hasTime ? "ASL verbs don't change for the past. The time sign shows it." : "ASL verbs don't change for the past. Nothing in this sentence shows when.", "G05"); else if (how === "ing") say(i, "simplified", "ASL can repeat a sign to show it's in progress. This signer does it once.", "G06"); else if (how) say(i, "changed", "ASL verbs don't add -s.", "G47"); else if (sg && sg !== w && w.endsWith("s")) say(i, "simplified", "ASL can show more than one by repeating or moving the sign. This signer shows one.", "G07"); else say(i, "signed", null);
      words[i].sense = own.sense; words[i].rules = [...words[i].rules, own.rule]; words[i].tip = `${words[i].tip ? `${words[i].tip} ` : ""}This word has more than one meaning. Here the sign means ${own.sense}.`; return;
    }
    if (w === "leaves" && find("leaf") && !verbHere(i)) { put([i], "leaf"); say(i, "simplified", "ASL can show more than one by repeating or moving the sign. This signer shows one.", "G07"); return; }
    const other = otherSense(i, W, T.map((t) => t.cap)); if (other) { miss(i, `This word has more than one meaning, and SignSeal only has the sign for ${other}. It's fingerspelled here.`, "G67"); return; }
    if (w === "new" && T[i].cap && T[i + 1]?.cap && unsureSense(i, W, [])) { spell(i); say(i, "spelled", "Names are usually fingerspelled.", "G11"); return; }
    const unsure = find(w) || (V && find(V.base)) || (sg && find(sg)) ? unsureSense(i, W, [V?.base, sg], T.map((t) => t.comma)) : null; if (unsure) { miss(i, unsure.startsWith("one of") || unsure === "unclear" ? "This word has more than one meaning, and we're not sure which one SignSeal's sign shows. It's fingerspelled here." : `This word has more than one meaning. SignSeal's sign means ${unsure}, and we can't tell that's what you mean. It's fingerspelled here.`, "G67"); return; }
    const aged = (is(i - 1, BE, WAS, "'s", "be") || (invert && is(auxAt, BE, WAS) && i === n - 1 && Math.ceil(behind) === i)) && !wh && !is(i - 2, "it", "there", "we", "they", "you", "that", "this") && !is(i - 2, "time", "number", "score", "answer") && (i === n - 1 || (i + 2 === n && is(i, NUMBER) && is(i + 1, NUMBER)) || timed(i + 1) || is(i + 1, "and", "but", "when", "if", "years", "today", "now") || T[i + 1]?.comma || (ifAt >= 0 && i + 1 === ifEnd)) && !(is(i + 1, "years") && is(i + 2, "old"));
    if ((num || is(i, NUMBER)) && aged && i > 1 && find(num ?? w) && find("old") && !is(i - 1, "it", "there", "that", "this", "they", "we", "you")) { put([i], "old"); put([i], num ?? w); say(i, "signed", "For someone's age, ASL uses OLD with the number.", "G70"); return; }
    const digits = /^\d+$/.test(w) && !(num && find(num)) ? [...w].map((d) => (numberWords(d) ? find(numberWords(d)!) : null)) : [];
    if (digits.length && digits.every(Boolean)) { for (const d of digits) put([i], d!); say(i, "missing", "SignSeal doesn't have this number yet, so it's shown digit by digit. ASL may sign it another way.", "G68"); return; }
    if (num) { if (find(num)) { put([i], num); say(i, "signed", null); } else miss(i); return; }
    const noun = is(i - 1, ARTICLE, POSSESSIVE, DEMO, QUANTITY, ADJ), changed = (b: string, how: string) => { put([i], b); if (how === "past") say(i, "changed", hasTime ? "ASL verbs don't change for the past. The time sign shows it." : "ASL verbs don't change for the past. Nothing in this sentence shows when.", "G05"); else if (how === "ing") say(i, "simplified", "ASL can repeat a sign to show it's in progress. This signer does it once.", "G06"); else say(i, "changed", "ASL verbs don't add -s.", "G47"); sensed(i, words[i]); };
    if (noun && is(i, "meeting", "building", "feeling", "painting", "drawing", "opening", "ending", "beginning", "recording") && !find(w)) { spell(i); say(i, "missing", NO_SIGN, "G68"); return; }
    if (w === "meeting" && find(w) && !is(i + 1, "you", "him", "them", "me", "us") && (noun || !(is(i - 1, BE, WAS, "'s", "be", "been", "nice") || is(i - 2, BE, WAS) || is(i + 1, POSSESSIVE, ARTICLE, "you", "him", "her", "them", "me", "us", "with")))) { put([i], w); say(i, "signed", null); sensed(i, words[i]); return; }
    if (V && V.base !== w && find(V.base) && !(noun && !(V.how === "ing")) && !(V.how !== "s" && ADJ.has(w) && find(w)) && (V.how !== "s" || verbHere(i))) { changed(V.base, V.how); return; }
    if (is(i - 1, "mr", "mrs", "ms", "dr", "miss") && T[i].cap) { spell(i); say(i, "spelled", "Names are usually fingerspelled.", "G11"); return; }
    if (T[i].cap && NAMES.has(w) && w !== "mark" && !noun) { spell(i); say(i, "spelled", "Names are usually fingerspelled.", "G11"); return; }
    if (sg && find(sg) && quantified(i)) { put([i], sg); say(i, "changed", "The number already shows there is more than one, so the sign doesn't change.", "G48"); sensed(i, words[i]); return; }
    if (find(w)) { put([i], find(w)!); say(i, "signed", null); sensed(i, words[i]); return; }
    if (sg && find(sg)) { put([i], sg); if (quantified(i)) say(i, "changed", "The number already shows there is more than one, so the sign doesn't change.", "G48"); else say(i, "simplified", "ASL can show more than one by repeating or moving the sign. This signer shows one.", "G07"); sensed(i, words[i]); return; }
    if (V && find(V.base)) { changed(V.base, V.how); return; }
    // un nombre: con mayúscula y no al principio, donde toda palabra la lleva, o uno conocido
    if (is(i, "longer") && is(i - 1, "any", "no")) { miss(i); return; } const deg = degree(w); if (deg && find(deg.base) && find("more")) { put([i], "more"); put([i], deg.base); say(i, "changed", `ASL can sign MORE and then ${deg.base.toUpperCase()}.`, "G72"); return; }
    if (/^(?!irish$|english$|spanish$).*(ese|ish)$|^(french|german|italian|russian|indian|canadian|african|brazilian|chilean|korean|asian|european|irish|greek|arab|turkish|thai|dutch)$/.test(w)) { miss(i); return; }
    if (deg && find("more") && !T[i].cap) { put([i], "more"); spell(i, deg.base); say(i, "missing", `ASL can sign MORE and then the description. SignSeal doesn't have ${deg.base.toUpperCase()} yet, so it's fingerspelled.`, "G72", "G68"); return; }
    if (((T[i].cap && i > 0 && /^\p{Lu}\p{L}*\p{Ll}$/u.test(T[i].text)) || (T[i].cap && NAMES.has(w))) && !DAY.has(w) && !MONTH.has(w)) { spell(i); say(i, "spelled", "Names are usually fingerspelled.", "G11"); return; }
    miss(i);
  };
  const phraseAt = (i: number): number => { for (let k = Math.min(4, n - i); k > 1; k--) { if (W.slice(i, i + k).some((x) => x[0] === "'" && x !== "'s")) continue; const g = W.slice(i, i + k).join(" ").replace(/ '/g, "'"), hit = find(g) ?? (singular(W[i + k - 1]) && !g.includes("'") ? find([...W.slice(i, i + k - 1), singular(W[i + k - 1])!].join(" ")) : null) ?? (g.includes("'") && !(W[i + 1] === "'s" && !is(i, WH) && singular(`${W[i]}s`) === W[i]) ? find(g.replace(/'/g, "")) : null) ?? (verbOf(W[i]) && !is(i - 1, ARTICLE, POSSESSIVE) ? find([verbOf(W[i])!.base, ...W.slice(i + 1, i + k)].join(" ")) : null); if (hit && !T.slice(i + 1, i + k).some((t) => t.comma) && !done.slice(i, i + k).some(Boolean)) { const ws = Array.from({ length: k }, (_, j) => i + j); put(ws, hit); for (const j of ws) say(j, "signed", null); if (!find(g) && singular(W[i + k - 1]) && hit === [...W.slice(i, i + k - 1), singular(W[i + k - 1])!].join(" ")) { if (quantified(i)) say(i + k - 1, "changed", "The number already shows there is more than one, so the sign doesn't change.", "G48"); else say(i + k - 1, "simplified", "ASL can show more than one by repeating or moving the sign. This signer shows one.", "G07"); } else if (!find(g) && !g.includes("'")) { const h = verbOf(W[i])!.how; say(i, h === "ing" ? "simplified" : "changed", h === "ing" ? "ASL can repeat a sign to show it's in progress. This signer does it once." : "ASL verbs keep the same form.", h === "ing" ? "G06" : h === "s" ? "G47" : "G05"); } return k; } } return 0; };
  const participle = (i: number) => { const k = skip(i, "not", "never", "already", "just", "ever", "always", "also", "you", "i", "we", "they", "he", "she", "it"), v = k < n ? verbOf(W[k]) : null; return v && v.how === "past" && !is(k, "had") ? k : is(k, "had") && k > i - 1 && isAux(i - 1) ? k : is(k, "read", "come", "run", "put", "cut", "become", "hurt", "let") && k > 0 && !is(k - 1, ARTICLE) ? k : -1; };
  /** “have … for ten years”: dónde empieza un tiempo que llega hasta ahora; sin “have” en presente perfecto, o en una negación, no cuenta (G77) */
  const forSpan = (() => {
    const h = W.findIndex((x, i) => ["have", "has", "'ve", "'s"].includes(x) && (participle(skip(i + 1, "already", "also", "both")) > 0 || is(skip(i + 1, "already", "also", SUBJECT), "been") || (i === auxAt && participle(Math.ceil(behind)) > 0))); if (h < 0 || W.some((x) => NEGATIVE.has(x) || ["not", "never"].includes(x))) return -1;
    return W.findIndex((x, i) => { if (x !== "for" || i < h) return false; const k = skip(i + 1, "a", "about", "almost", "over", "the", "last", "past", "many", "several", "few", NUMBER); return /^(?:years?|months?|weeks?|days?|hours?|minutes?|decades?)$/.test(W[/^\d+$/.test(W[k] ?? "") ? k + 1 : k] ?? ""); });
  })();
  const absorbed = (i: number) => { if (is(i, "on") && !is(i - 1, "put", "puts", "putting") && i < n - 1 && !T[i + 1].comma && np(i + 1) && W.slice(0, i).some((x) => x === "put" || x === "puts" || x === "putting")) return null; for (let k = i - 1; k >= 0 && i - k <= 5; k--) { const b = asVerb(k); if (b && !is(k - 1, ARTICLE, POSSESSIVE, "a") && (INSIDE[b] ?? "").split(" ").includes(W[i]) && (k === i - 1 || (is(i, "from", "for", "off", "on", "to", "about", "with") && !W.slice(k + 1, i).some((_, j) => is(k + 1 + j, PREP)) && ["ask", "pay", "take", "turn", "put", "talk", "care"].includes(b) && !is(i, "to")))) return b; if (b && k < i - 1 && !is(k, "to")) break; } return null; };

  /** "The food was eaten by the dog": quien lo hace va después */
  const byAt = W.findIndex((x, i) => x === "by" && i > 1 && verbOf(W[i - 1])?.how === "past" && W.slice(0, i - 1).some((y) => BE.has(y) || WAS.has(y) || ["been", "be", "'s"].includes(y)) && !timed(i) && !is(i + 1, "bus", "car", "train", "plane", "bike"));
  /** "too bright to sleep" */
  const tooTo = W.findIndex((_, i) => is(i, "too") && is(i + 1, ADJ) && is(i + 2, "to") && !!asVerb(i + 3));

  for (let i = 0; i < n; i++) {
    if (done[i]) continue;
    const w = W[i], t = q(T[i].text.toLowerCase() === "i" ? "I" : T[i].text.toLowerCase()), next = (s: Set<string> | string, ...r: (Set<string> | string)[]) => is(i + 1, s, ...r);
    // expresiones enteras
    if (is(i, "how") && next("old")) { say(i, "inside", "“How old” is the sign OLD with a question face.", "G64"); if (find("old")) { put([i, i + 1], "old"); say(i + 1, "signed", null, "G64"); } else miss(i + 1); continue; }
    if (is(i, "years", "year") && next("old") && find("old")) {
      const num = pieces.at(-1); say(i, "inside", "ASL gives the age with OLD and the number, without YEARS.", "G70"); put([i + 1, i], "old", "old", num ? num.at - 0.5 : i); say(i + 1, "signed", null); words[i + 1] = { ...words[i + 1], states: ["signed", "moved"], tip: "ASL usually signs OLD before the number.", rules: ["G70"] }; continue;
    }
    if (asVerb(i) === "look" && next("for") && find("search")) { put([i, i + 1], "search"); say(i, "replaced", "“Look for” is one sign: SEARCH.", "G63"); say(i + 1, "inside", "“For” is already part of SEARCH.", "G63"); continue; }
    if (is(i, HAVE) || is(i, "'d")) {
      const b = skip(i === auxAt && !next(SUBJECT) && behind > 0 ? Math.ceil(behind) : i + 1, "not", "never", "already", "ever", SUBJECT);
      if (is(b, "been") && is(b + 1, "to", "there", "here") && !(is(b + 1, "to") && asVerb(b + 2) === W[b + 2] && VERB.has(W[b + 2]) && !np(b + 2)) && (find("finish touch") || find("finish")) && !(!is(b + 1, "to") && is(b + 2, "for", "since"))) {
        if (!find("finish touch")) { if (W.slice(i + 1, b).includes("never")) say(i, "inside", "NEVER already says it didn't happen, so ASL doesn't add FINISH.", "G76"); else { put([i], "finish", "finish", b - 0.2); say(i, "replaced", "“Have been” to a place is signed FINISH TOUCH.", "G40"); } spell(b, "touch"); say(b, "missing", "ASL signs TOUCH here, for a place you have visited. SignSeal doesn't have that sign yet, so it's fingerspelled.", "G40", "G68"); if (is(b + 1, "to")) say(b + 1, "inside", "“To” is already part of FINISH TOUCH.", "G40"); continue; }
        put(is(b + 1, "to") ? [i, b, b + 1] : [i, b], "finish touch", "finish touch", b); say(i, "replaced", "“Have been” to a place is signed FINISH TOUCH.", "G40"); say(b, "inside", "“Been” is already part of FINISH TOUCH.", "G40"); if (is(b + 1, "to")) say(b + 1, "inside", "“To” is already part of FINISH TOUCH.", "G40"); continue; }
    }
    if (is(i, HAVE, "'s") && next("got") && is(i + 2, "to") && !!asVerb(i + 3) && find("need")) { put([i, i + 1, i + 2], "need"); say(i, "replaced", "“Have got to” is signed NEED or MUST: here, NEED.", "G38"); say(i + 1, "inside", "“Got” is already part of NEED.", "G38"); say(i + 2, "inside", "“To” is already part of NEED.", "G38"); continue; }
    if (is(i, "in") && next("law", "laws") && is(i - 1, "mother", "father", "sister", "brother", "son", "daughter", "parents")) { miss(i, "“In-law” is about family, not a place. We don't know how ASL signs it here, so “in” is fingerspelled."); continue; }
    if (asVerb(i) === "give" && is(i + 1, "me", "us", "him", "her", "them") && is(i + 2, "a") && is(i + 3, "hand")) { for (const k of [i, i + 3]) miss(k, "“Give a hand” means to help, so ASL signs the idea. Try writing “help”.", "G66"); continue; }
    if (is(i, "have", "'ve") && is(skip(i - 1, "not") - (is(i - 1, "not") ? 1 : 0), "should", "must", "could", "would", "may", "might", "'d") && participle(i + 1) > 0) { miss(i, "With words like “should have”, English looks back at something that didn't happen or is a guess. We don't know how ASL shows that, so this can look different.", "G39", "G68"); continue; }
    if (is(i, "to") && next("go") && is(i - 1, FOOD) && (i + 2 >= n || is(i + 2, "please"))) { for (const k of [i, i + 1]) miss(k, "“To go” means food you take with you, so ASL signs the idea. SignSeal doesn't have that sign yet, so it's fingerspelled.", "G66"); continue; }
    if (is(i, HAVE) && !is(i, "'ve") && next("to") && find("need")) { put([i, i + 1], "need"); say(i, "replaced", "“Have to” is signed NEED or MUST: here, NEED.", "G38"); say(i + 1, "inside", "“To” is already part of NEED.", "G38"); continue; }
    if (is(i, "a") && next("lot") || is(i, "lots")) {
      const L = is(i, "a") ? i + 1 : i, of = is(L + 1, "of") ? L + 1 : -1, thing = of > 0 ? skip(of + 1, ADJ, POSSESSIVE, ARTICLE, DEMO) : -1, many = of > 0 && thing < n && !MASS.has(W[thing]) && !!(singular(W[thing]) || is(thing, "people")) && !!find("many");
      if (L > i) say(i, "inside", `“A lot” is one sign: ${many ? "MANY" : "MUCH"}.`, "G60");
      if (many) { put([i, ...(L > i ? [L] : []), of], "many"); say(L, "replaced", "“A lot of” is signed MANY for things you can count.", "G60"); say(of, "inside", "“Of” is already part of MANY.", "G60"); } else if (find("much")) { put([i, ...(L > i ? [L] : []), ...(of > 0 ? [of] : [])], "much"); say(L, "replaced", "“A lot” is signed MUCH here.", "G60"); if (of > 0) say(of, "inside", "“Of” is already part of MUCH.", "G60"); } else { miss(L, "ASL uses MUCH here. SignSeal doesn't have that sign yet, so it's fingerspelled.", "G60"); if (of > 0) say(of, "inside", "“Of” is already part of MUCH.", "G60"); }
      continue;
    }
    // Lifeprint: “this morning” y “tonight” son NOW con la parte del día, grabadas de una vez
    if (is(i, "this") && is(i + 1, "morning", "evening") && find(is(i + 1, "morning") ? "this morning" : "tonight")) { put([i, i + 1], is(i + 1, "morning") ? "this morning" : "tonight"); say(i, "replaced", `Here ${t} is signed NOW. This sign joins NOW and ${is(i + 1, "morning") ? "MORNING" : "NIGHT"}.`, "G78"); say(i + 1, "signed", null, "G78"); continue; }
    if (is(i, "this") && next("big", "much", "many", "late", "early", "far", "long", "small", "bad", "good") && (i + 2 >= n || T[i + 1].comma) && !isAux(i + 1)) { miss(i, "Here “this” means “so”. SignSeal's THIS points at something, so it's fingerspelled.", "G67"); continue; }
    if (is(i, "here") && next("is", "'s", "are", "you", "comes", "it") && !yesno && !wh && (i === 0 || T[i - 1].comma)) { miss(i, "Here “here” hands something over or points it out. We don't know which ASL sign fits, so it's fingerspelled.", "G67"); continue; }
    if (is(i, "last", "next") && timed(i)) {
      const p = i + 1, whole = `${w} ${W[p]}`;
      if (find(whole)) { put([i, p], whole); say(i, "signed", null); say(p, "signed", null); continue; }
      if (w === "last" && is(p, DAY) && find("past") && find(W[p])) { put([i], "past"); say(i, "replaced", "“Last” before a day is signed PAST.", "G09"); content(p); continue; }
      say(i, "simplified", `ASL shows ${t} in the movement of the time sign. This signer doesn't do that yet.`, "G65"); content(p); pieces.at(-1)!.words = [i, p]; continue;
    }
    const place = PLACES.find((x) => x.split(" ").every((y, k) => is(i + k, y)) && i + x.split(" ").length < n);
    if (place) { place.split(" ").forEach((_, k) => say(i + k, "simplified", `ASL shows “${place}” by using space. This signer can't do that yet.`, "G28")); continue; }
    if (is(i, "no") && i > 0 && !T[i].comma && i < n - 1 && !next("one", "longer") && !T[i + 1].comma && (is(i - 1, HAVE, BE, WAS, "'s", "want", "need", "there", "with", "and") || asVerb(i - 1) || (is(i - 1, "and", "or") && W.slice(0, i - 1).includes("no"))) && find("none")) { put([i], "none"); say(i, "replaced", "Before a thing, “no” means none. ASL can use NONE.", "G74"); continue; }
    if (is(i, "kind", "sort") && next("of") && (!!asVerb(i + 2) || is(i + 2, ADJ)) && !is(i - 1, WH, ARTICLE, DEMO, "any")) { for (const k of [i, i + 1]) miss(k, "“Kind of” means “a little” here, so ASL signs the idea. SignSeal doesn't have that sign yet, so it's fingerspelled.", "G66"); continue; }
    if (is(i, "about") && next("to") && !!asVerb(i + 2) && is(i - 1, BE, WAS, "'s", "just")) { miss(i, "“About to” means very soon here, so ASL signs the idea. SignSeal doesn't have that sign yet, so it's fingerspelled.", "G66"); say(i + 1, "skipped", "Before a verb, “to” has no sign.", "G25"); continue; }
    if (is(i, "am") && (is(i - 1, NUMBER) || /^\d+$/.test(W[i - 1] ?? ""))) { miss(i, "This gives the part of the day. We don't know how ASL shows it here, so it's fingerspelled."); continue; }
    if (is(i, "on", "off") && i > 0 && (i === n - 1 || T[i + 1].comma) && !is(i - 1, BE, WAS, "'s") && !absorbed(i)) { miss(i, "This word goes with the verb. We don't know which ASL sign fits, so it's fingerspelled.", "G66"); continue; }
    if (is(i, "on", "off") && i === n - 1 && is(i - 1, BE, WAS, "'s")) { miss(i, "Here this says that something is working or not. We don't know which ASL sign fits, so it's fingerspelled.", "G67"); continue; }
    if (is(i, "there") && next("used") && is(i + 2, "to") && is(i + 3, "be") && find("have")) { put([i], "have"); say(i, "replaced", "This “there” isn't a place. ASL can use HAVE to say that something exists.", "G36"); miss(i + 1); say(i + 2, "skipped", "Before a verb, “to” has no sign.", "G25"); say(i + 3, "inside", "HAVE already says that it exists.", "G36"); continue; }
    if (is(i, "can't") && next("wait") && (is(i + 2, "to") || i + 2 >= n)) { for (const k of [i, i + 1]) miss(k, "“Can't wait” means you're excited, so ASL signs the idea. SignSeal doesn't have that sign yet, so it's fingerspelled.", "G66"); continue; }
    if (is(i, "seeing") && next("anyone", "someone", "anybody", "somebody", "each") && !is(i + 2, "at", "in", "from")) { miss(i, "“Seeing someone” means dating here, so ASL signs the idea. SignSeal doesn't have that sign yet, so it's fingerspelled.", "G66"); continue; }
    if (is(i, "into") && asVerb(i - 1) === "run" && (is(i + 1, POSSESSIVE, "him", "her", "them", "you", "someone", "an", "a") || T[i + 1]?.cap) && !is(skip(i + 1, POSSESSIVE, ARTICLE, ADJ), "house", "room", "store", "school", "wall", "street", "kitchen", "car", "tree")) { miss(i, "“Run into” someone means to meet by chance. We don't know which ASL sign fits, so it's fingerspelled.", "G66"); continue; }
    const idiom = IDIOMS.find((x) => { const p = x.split(" "); return p.every((y, k) => is(i + k, y) || (k === 0 && asVerb(i) === y)) && !(x === "used to" && !is(i - 1, SUBJECT)) && !(x === "next door" && is(i - 1, ARTICLE)); });
    if (idiom && !find(idiom)) { idiom.split(" ").forEach((y, k) => ARTICLE.has(y) ? say(i + k, "skipped", `ASL usually has no separate sign for ${q(y)}.`, "G01") : miss(i + k, `“${idiom[0].toUpperCase()}${idiom.slice(1)}” means one thing, so ASL signs the idea. SignSeal doesn't have that sign yet, so it's fingerspelled.`, "G66")); continue; }
    if (is(i, NUMBER) && is(i + 1, NUMBER) && i + 2 === n && is(i - 1, BE, WAS, "'s") && is(i - 2, "i", "he", "she") && find("old")) put([i], "old");
    if (!is(i, "not") && !(is(i, WH) && next("many", "much") && false) && !(is(i, "i", "you", "my") && next(BE)) && phraseAt(i)) continue;

    if (is(i, "why") && next("don't") && is(i + 2, "we")) { for (const k of [i, i + 1]) miss(k, "“Why don't we” suggests something; it doesn't ask for a reason. Try writing “Do you want to…?”.", "G66"); continue; }
    if (is(i, "what") && next("a", "an") && !asks) { miss(i, "This “what” isn't a question. We don't know how ASL shows it, so it's fingerspelled."); continue; }
    if (is(i, ARTICLE)) { say(i, "skipped", `ASL usually has no separate sign for ${t}.`, "G01"); continue; }
    // 's: "is" o posesión
    if (is(i, "'s") && (is(skip(i + 1, "not", "already", "never", "just", "always"), "been", "had", "gone", "got", "done", "finished", "eaten", "seen", "taken", "left") || (next("already", "never") && participle(i + 1) > 0))) W[i] = "has";
    if (is(i, "'s")) {
      if (is(i - 1, SUBJECT, WH, DEMO, "there", "here", "it")) W[i] = "is"; else if (next(ADJ, ARTICLE, "not", POSSESSIVE, PREP) && !(next(ADJ) && i + 2 < n && !is(i + 2, PREP, "and", "but", "today", "now"))  || (i + 1 < n && verbOf(W[i + 1])?.how === "ing")) W[i] = "is";
      else { say(i, "simplified", "ASL can add a possessive sign after the person. This signer doesn't do that yet.", "G49"); continue; }
    }
    // hay: "there is", "is there"
    if (is(i, "there") && next("won't") && is(i + 2, "be") && find("have")) { put([i], "have", "have", i + 1.5); say(i, "replaced", "This “there” isn't a place. ASL can use HAVE to say that something exists.", "G36"); continue; }
    if (is(i, "through") && timed(i - 1) && timed(i + 1)) { miss(i, "This gives a range of days. We don't know which ASL sign fits, so it's fingerspelled."); continue; }
    if (is(i, "there") && next("isn't", "aren't", "wasn't", "weren't") && find("have")) { put([i], "have", "have", i + 1.5); say(i, "replaced", "This “there” isn't a place. ASL can use HAVE to say that something exists.", "G36"); continue; }
    if (is(i, "there") && ((next(BE, WAS, "'s", MODAL) && !is(i + 1, "'m")) || (is(i - 1, BE, WAS) && i - 1 === auxAt && i < n - 1)) && find("have")) {
      const be = next(BE, WAS, "'s") ? i + 1 : -1; put(be > 0 ? [i, be] : [i], "have"); say(i, "replaced", "This “there” isn't a place. ASL can use HAVE to say that something exists.", "G36"); if (be > 0) { if (is(be, WAS) && !timeFor(be) && find("past")) { pieces.at(-1)!.words = [i]; put([be], "past", "past", i - 0.5); say(be, "replaced", `ASL has no sign for ${q(W[be])}. PAST shows when.`, "G46"); } else say(be, "inside", "HAVE already says that it exists.", "G36"); } continue;
    }
    if (is(i, "were", "was") && ((ifAt >= 0 && ifAt !== whenAt && inIf(i) && W.some((x) => ["would", "'d", "could", "wouldn't"].includes(x))) || W.slice(0, i).some((x) => x === "wish"))) { say(i, "simplified", `Here ${t} imagines something; it isn't about the past. ASL has no separate sign for it.`, "G02"); continue; }
    if (is(i, BE, WAS)) {
      if (yesno && (i === auxAt || (is(i - 1, "or") && next(SUBJECT, DEMO, POSSESSIVE)))) say(i, "face", `${T[i].text} isn't signed here. The question goes in the face and the head.`.replace(/^\w+/, (x) => `“${x[0].toUpperCase()}${x.slice(1).toLowerCase()}”`), "G03");
      else if (is(i, WAS) && timeFor(i)) say(i, "inside", `ASL has no sign for ${t}. The time sign already shows when.`, "G46");
      else if (is(i, WAS) && !wh && find("past")) { put([i], "past", "past", (is(i + 1, NUMBER) || is(i + 1, "a", "an")) && is(skip(i + 1, "a", "an", NUMBER), "minute", "minutes", "hour", "hours", "day", "days", "week", "weeks", "month", "months", "year", "years") ? partStart(i) - 0.5 : i); say(i, "replaced", `ASL has no sign for ${t}. PAST shows when.`, "G46"); }
      else if (is(i, WAS) && wh && i === auxAt && find("past")) { put([i], "past", "past", behind > 0 ? behind : i); say(i, "replaced", `ASL has no sign for ${t}. PAST shows when.`, "G46"); }
      else if (wh && i === auxAt) say(i, "skipped", `${q(T[i].text.replace("'s", "is"))} isn't signed here. The question word already asks.`, "G55");
      else say(i, "simplified", `ASL has no separate sign for ${t === "“'s”" ? "“is”" : t}. A nod can do that work, but this signer doesn't nod yet.`, is(i, WAS) ? "G46" : "G02");
      continue;
    }
    if (is(i, "be", "been", "being")) { if (is(skipBack(i), MODAL) || (wh && auxAt >= 0 && is(auxAt, MODAL) && i >= Math.floor(behind) && !W.slice(Math.ceil(behind), i).some((x) => VERB.has(x))) || (invert && is(auxAt, MODAL) && !W.slice(auxAt + 1, i).some((_, k) => VERB.has(W[auxAt + 1 + k]) && !np(auxAt + k))) || is(i - 1, "won't", "can't", "to")) { if (is(i - 1, "to") && is(i - 2, "going", HAVE)) say(i, "inside", `“Be” has no sign after “${is(i - 2, "going") ? "going" : "have"} to”.`, "G42"); else if (is(i - 1, "to")) say(i, "skipped", "“Be” has no sign in ASL.", "G42"); else say(i, "inside", "“Be” has no sign after will or can.", "G42"); } else if (is(i, "been") && words.some((x) => x.rules.includes("G75"))) say(i, "inside", "“Been” is already part of SINCE.", "G75"); else if (is(i, "been") && words.some((x) => x.rules.includes("G39"))) say(i, "inside", "“Been” is already part of FINISH.", "G39"); else say(i, "simplified", `ASL has no separate sign for ${t}.`, "G02"); continue; }
    if (tag >= 0 && i === tag) { say(i, "face", "This ending only asks “right?”. The question goes in the face and the head.", "G03"); continue; }
    if (is(i, "ago") && find("past")) { put([i], "past"); say(i, "replaced", "“Ago” uses the sign PAST.", "G71"); continue; }
    if (is(i, "used") && next("to") && is(i - 1, SUBJECT)) { miss(i); say(i + 1, "skipped", "Before a verb, “to” has no sign.", "G25"); continue; }
    if (is(i, "who", "that", "which") && i > 0 && !(wh && i === whAt) && (asVerb(skip(i + 1, ADVERB, "never", "always")) || isAux(i + 1)) && !asVerb(i - 1) && !isAux(i - 1) && !is(i - 1, "and", "or", SUBJECT, "me", "about", "him", "her", "so")) { miss(i, `This ${t} isn't a question, and we don't know how ASL shows it here, so it's fingerspelled.`); continue; }
    if (is(i, "that") && i > 0 && is(i + 1, SUBJECT) && !is(i - 1, SUBJECT) && !W.slice(0, i).some((_, k) => isAux(k) || is(k, "'s") || (!!asVerb(k) && !is(k - 1, ARTICLE, POSSESSIVE, ADJ)))) { miss(i, "This “that” joins two ideas, and we don't know how ASL shows it here, so it's fingerspelled."); continue; }
    if (is(i, "that") && is(i - 2, ARTICLE, POSSESSIVE, ADJ) && i + 1 < n && !is(i + 1, SUBJECT, ARTICLE, POSSESSIVE) && (!!asVerb(i + 1) || /[^s]s$|ed$/.test(W[i + 1]))) { miss(i, "This “that” joins two ideas, and we don't know how ASL shows it here, so it's fingerspelled."); continue; }
    if (is(i, "that") && i > 2 && (is(i + 1, SUBJECT, POSSESSIVE, ARTICLE)) && W.slice(0, i - 1).some((x, k) => x === "so" && is(k + 1, ADJ, ADVERB, "hard", "much", "many"))) { miss(i, "“So … that” gives a result here. We don't know how ASL shows it, so it's fingerspelled."); continue; }
    if (is(i, DO)) {
      if (yesno && (i === auxAt || (is(i - 1, "or") && next(SUBJECT)))) { say(i, "face", `“${w[0].toUpperCase()}${w.slice(1)}” isn't signed here. The question goes in the face and the head.`, "G03"); continue; }
      if (i === auxAt) { say(i, "skipped", `${q(w)} isn't signed here. The question word already asks.`, "G55"); continue; }
      if (next("not")) { say(i, "skipped", `${q(w)} isn't signed here. NOT already says it.`, "G55"); continue; }
      const v = skip(i + 1, ADVERB);
      if (is(v, VERB) && !next(ARTICLE, POSSESSIVE) && !is(i - 1, "to")) { if (w === "did") { spell(i); say(i, "spelled", "“Did” adds emphasis here, so it can be fingerspelled.", "G56"); } else say(i, "simplified", `${q(w)} adds emphasis here. ASL shows it with more force and a nod, which this signer doesn't do yet.`, "G56"); continue; }
    }
    if (is(i, DO) && is(i - 1, SUBJECT) && (i === n - 1 || T[i + 1].comma)) { miss(i, "Here this stands for a verb said before. Try saying that verb again. It's fingerspelled here."); continue; }
    if (asVerb(i) === "do" && !is(i, "'d") && fits(i, "do")) { content(i); words[i].rules = [...words[i].rules, "G57"]; continue; }
    if (asVerb(i) === "do" && !is(i, "'d")) { miss(i, "ASL has a sign for doing something. SignSeal doesn't have it yet, so it's fingerspelled.", "G57"); continue; }
    if (is(i, "can't", "cannot") && find("cant")) { put([i], "cant", "can't", i === auxAt && behind > 0 ? behind : i); say(i, "signed", null, "G54"); continue; }
    if (is(i, "couldn't") && !next("have", "be") && !is(i - 1, "it", "that", "this", "there") && find("cant")) { put([i], "cant", "can't", i === auxAt && behind > 0 ? behind : i); say(i, "replaced", "ASL uses CAN'T for “couldn't” too. The rest of the sentence shows when.", "G54"); continue; }
    if (is(i, "won't", "wouldn't") && !yesno && !wh && ifAt < 0 && find("won't") && (is(i - 1, "i", "you", "he", "she", "we", "they") || is(i - 1, "mom", "dad", "mother", "father", "brother", "sister", "son", "daughter", "boss", "teacher", "friend", "wife", "husband", "baby", "doctor", "boy", "girl")) && !next("be", "have", "forget", "need") && !(is(i, "wouldn't") && next("mind", "know", "like", "want"))) { put([i], "won't"); if (is(i, "won't")) say(i, "signed", null, "G54"); else say(i, "replaced", "Here “wouldn't” means someone refuses. ASL has the sign WON'T for that.", "G54"); continue; }
    if (is(i, "can't", "cannot", "won't")) { miss(i, is(i, "won't") && find("won't") ? "SignSeal's WON'T shows someone refusing. We aren't sure it fits here, so it's fingerspelled." : `ASL has its own sign for ${t}. SignSeal doesn't have it yet, so it's fingerspelled.`, "G54"); continue; }
    if (is(i, NEGATIVE)) {
      if (is(i, "shouldn't", "couldn't", "wouldn't", "mustn't")) { miss(i, "We don't know which ASL signs fit here, so it's fingerspelled. The head shake shows the negative."); continue; }
      const v = skip(i + 1, SUBJECT, "really", "even"), one = v < n && ["want", "know", "like"].includes(asVerb(v) ?? "") && /^d/.test(w); if (is(i, "wasn't", "weren't") && i !== auxAt && !timeFor(i) && find("past")) { put([i], "past"); put([i], "not"); say(i, "replaced", `${t} is signed NOT. PAST shows when.`, "G52", "G46"); continue; } put([i], "not", "not", i === auxAt && behind > 0 ? behind : i);
      if (one) say(i, "simplified", `ASL has one sign for “don't ${asVerb(v)}”. This signer uses NOT and ${asVerb(v)!.toUpperCase()}.`, "G53", "G52"); else say(i, "replaced", `${t} is signed NOT.`, "G52"); continue;
    }
    if (is(i, HAVE) && !is(i, "'ve") && is(skip(i + 1, ARTICLE, "some", ADJ), "breakfast", "lunch", "dinner", "snack")) { miss(i, "Here “have” means to eat. SignSeal's HAVE is for things you own, so it's fingerspelled.", "G67"); continue; }
    if (is(i, HAVE)) {
      if (is(i + 1, "got")) { put([i, i + 1], "have"); say(i, "signed", null); say(i + 1, "inside", "“Have got” is just HAVE.", "G37"); continue; }
      const p = Math.max(participle(i + 1), i === auxAt && !next(SUBJECT) && behind > 0 ? participle(Math.ceil(behind)) : -1); if (p > 0 || is(skip(i + 1, "not", SUBJECT), "been")) { if (W.indexOf("since", i) > i) { say(i, "inside", "This is still going on, so it isn't FINISH. SINCE already means “from then until now”.", "G75"); continue; } if (W.slice(i + 1, i + 4).some((x) => x === "never")) { say(i, "inside", "NEVER already says it didn't happen, so ASL doesn't add FINISH.", "G76"); continue; } if ((forSpan >= 0 || (is(whAt, "how") && is(whAt + 1, "long"))) && !is(i, "had")) { say(i, "inside", "This is still going on, so it isn't FINISH. The time shows how long.", "G77"); continue; } const at = i === auxAt && behind > 0 ? behind : i; put([i], "finish", "finish", at); say(i, "replaced", `Before another verb, ${t} means it's done. ASL uses FINISH.`, "G39"); continue; }
      if (is(i, "'ve")) { put([i], "have"); say(i, "signed", null); continue; }
      put([i], "have"); if (w === "have") say(i, "signed", null); else if (w === "has") say(i, "changed", "ASL verbs don't add -s.", "G47"); else say(i, "changed", hasTime ? "ASL verbs don't change for the past. The time sign shows it." : "ASL verbs don't change for the past. Nothing in this sentence shows when.", "G05"); continue;
    }
    if (is(i, "will") && is(i - 1, ARTICLE, POSSESSIVE)) { miss(i, "This word has more than one meaning. SignSeal's sign is about the future, not a document or a wish. It's fingerspelled here.", "G67"); continue; }
    if (is(i, MODAL)) {
      const at = i === auxAt && behind > 0 ? behind : is(i - 1, "or") && next(SUBJECT) ? i + 1.5 : i, v = skip(i + 1, SUBJECT, "not", ADVERB);
      if (is(i, "would", "'d")) { if (is(v, "like", "love") && find("want")) { put([i, v], "want", "want", at > i ? v : i); say(i, "replaced", "“Would like” is signed WANT.", "G45"); say(v, "inside", "“Would like” is signed WANT.", "G45"); if (is(v + 1, "to") && VERB.has(W[v + 2])) say(v + 1, "skipped", "Before a verb, “to” has no sign.", "G25"); } else { if (!is(v, "rather", "have") && i + 1 < n) { say(i, "simplified", yesno ? "ASL has no sign for “would”. The question already goes in the face." : "ASL has no sign for “would”, so it's left out. The signs alone don't show that it's only an idea.", "G45"); continue; } miss(i, "ASL has no single sign for “would”. Try saying it another way.", "G45"); if (w === "'d") { const p = pieces.at(-1)!; p.letters = "WOULD"; p.label = "W-O-U-L-D"; } } continue; }
      if (is(i, "will", "'ll")) { if (find("future")) { put([i], "future", "future", at); say(i, "replaced", "ASL usually shows “will” with FUTURE.", "G41"); } else miss(i); if (is(skip(i + 1, SUBJECT, "not", "always", "also"), "be")) say(skip(i + 1, SUBJECT, "not", "always", "also"), "inside", "“Be” has no sign after will.", "G42"); continue; }
      if (is(i, "may", "might") && !(is(i, "may") && (is(i - 1, "in", "last", "next", "this", "every", "of") || (i === 0 && next(BE, WAS, "'s")) || (i > 0 && T[i].cap) || /^\d/.test(W[i + 1] ?? "")))) { if (w === "may" && ((i === auxAt && next("i", "we")) || (is(i - 1, "you") && VERB.has(W[i + 1] ?? "") && !next("need", "have", "want", "know", "like", "feel", "find", "get", "see", "be")))) { miss(i, "Here “may” is about permission. We don't know which ASL sign fits, so it's fingerspelled.", "G67"); continue; } if (find("maybe")) { put([i], "maybe", "maybe", at); say(i, "replaced", `Here ${t} means something is possible. ASL can use MAYBE.`, "G44"); } else miss(i); continue; }
      if (is(i, "must", "should") && next("not")) { miss(i, "NEED with NOT would mean you don't have to. We don't know which ASL sign fits here, so it's fingerspelled."); continue; }
      if (is(i, "must") && next("have") && participle(i + 2) > 0) { miss(i, "Here “must” is a guess, not something you need to do. We don't know which ASL sign fits, so it's fingerspelled.", "G67"); continue; }
      if (is(i, "must") && next("be") && is(skip(i + 2, INTENSE), "tired", "hungry", "thirsty", "sick", "happy", "sad", "excited", "bored", "nervous", "scared", "cold", "hot", "busy", "proud", "angry", "mad", "worried", "lost", "rich", "smart", "crazy", "nice", "hard", "difficult", "fun", "new", "late", ARTICLE, POSSESSIVE)) { miss(i, "Here “must” is a guess, not something you need to do. We don't know which ASL sign fits, so it's fingerspelled.", "G67"); continue; }
      if (is(i, "must") && find("must")) { put([i], "must", "must", at); say(i, "signed", null, "G38"); continue; }
      if (is(i, "must", "should")) { if (find("need")) { put([i], "need", "need", at); say(i, "replaced", `ASL can use the sign NEED for ${t}.`, "G38"); } else miss(i); continue; }
      if (is(i, "can") && find("can") && !otherSense(i, W, T.map((x) => x.cap))) { put([i], "can", "can", at); say(i, "signed", null); if (is(v, "be")) say(v, "inside", "“Be” has no sign after can.", "G42"); continue; }
      if (is(i, "could") && find("can") && !is(i - 1, "it", "that", "this", "there") && !next("be", "have") && ifAt < 0) { put([i], "can", "can", at); say(i, "replaced", "ASL uses CAN for “could” too, to ask for something or to say what someone was able to do.", "G43"); continue; }
      if (is(i, "could")) { miss(i, "We haven't confirmed which ASL sign fits “could” here, so it's fingerspelled.", "G43"); continue; }
    }
    if (is(i, "to")) {
      if (is(i + 1, "work") && is(i - 1, "bus", "train", "car", "bike", "taxi", "subway")) { say(i, "inside", "“To” is already part of going there.", "G04"); continue; }
      const vb = i + 1 < n && VERB.has(W[i + 1]) && !(is(i + 1, "work") && is(i - 1, "bus", "train", "car", "bike", "taxi", "subway")) && !((TOWARD.has(asVerb(i - 1) ?? "") || (is(i - 1, "me", "you", "him", "her", "them", "us") && TOWARD.has(asVerb(i - 2) ?? ""))) && is(i + 1, "work", "park", "camp", "dance") && !(is(i - 1, "going") && is(i + 1, "work", "park") && is(i + 2, ARTICLE, POSSESSIVE))) || is(i + 1, "be", "have");
      if (/ly$/.test(W[i + 1] ?? "") && (VERB.has(W[i + 2]) || is(i + 2, "be", "have"))) { say(i, "skipped", "Before a verb, “to” has no sign.", "G25"); continue; }
      if (vb && is(i - 1, "going") && !is(i - 1, ARTICLE)) { say(i, "inside", "“Going to” is signed FUTURE here.", "G41"); continue; }
      if (vb) { say(i, "skipped", "Before a verb, “to” has no sign.", "G25"); continue; }
      let k = i - 1; while (k >= 0 && i - k <= 6 && !(asVerb(k) && !is(k - 1, ARTICLE, POSSESSIVE) && !isAux(k))) k--; const b = asVerb(k);
      if (b && TOWARD.has(b)) { say(i, "inside", `“To” is already part of ${b.toUpperCase()}.`, "G04"); continue; }
      if (is(i - 1, "next", "close")) { say(i, "simplified", "ASL shows where something is by using space. This signer can't do that yet.", "G28"); continue; }
      miss(i); continue;
    }
    if (is(i, "going") && next("to") && i + 2 < n && (VERB.has(W[i + 2]) || (!is(i + 2, ARTICLE, POSSESSIVE, DEMO) && !T[i + 2].cap && is(i + 3, "a", "an", "the", POSSESSIVE))) && !(is(i + 2, "work", "park", "camp", "dance") && !is(i + 3, ARTICLE, POSSESSIVE)) && (is(skipBack(i), BE, WAS, "'s", SUBJECT) || (auxAt >= 0 && is(auxAt, BE, WAS, "'s") && skip(Math.ceil(behind), "not", ADVERB) === i)) && find("future")) { put([i, i + 1], "future"); say(i, "replaced", "“Going to” before a verb talks about the future. ASL uses FUTURE.", "G41"); continue; }
    if (is(i, "over") && is(skipBack(i), BE, WAS, "'s", "be") && (i === n - 1 || T[i + 1].comma || is(i + 1, "in", "at", "on", "now", "and", "but", "so", "when", "before") || timed(i + 1))) { miss(i, "Here “over” means it has ended, not a place. We don't know which ASL sign fits, so it's fingerspelled.", "G67"); continue; }
    if (is(i, "right") && next("now")) { say(i, "inside", "ASL can sign NOW twice for “right now”. This signer signs it once.", "G08"); continue; }
    if (is(i, "on") && next("sale")) { miss(i, "“On sale” isn't about a place, so “on” is fingerspelled.", "G66"); continue; }
    if (is(i, PREP)) {
      const b = absorbed(i);
      if (b && is(i, "off", "on", "out") && (!find(b) || ["take", "turn"].includes(b))) { miss(i, `“${b[0].toUpperCase()}${b.slice(1)} ${w}” is one idea in ASL. SignSeal doesn't have that sign yet, so it's fingerspelled.`, "G66"); continue; }
      if (b) { say(i, "inside", `${q(w[0].toUpperCase() + w.slice(1))} is usually part of the sign for “${b}”.`, "G26"); continue; }
      if (is(i, "by") && timed(i)) { miss(i, "“By” gives the last moment here. SignSeal doesn't have that sign yet, so it's fingerspelled."); continue; }
      if (timed(i) && is(i, "after", "before")) { content(i); continue; }
      if (timed(i) || (is(i, "on", "in", "at") && next(DAY, MONTH, "time")) || (is(i, "on") && next(POSSESSIVE, "the") && is(skip(i + 2, "first", "last", "second", ADJ), "day", "birthday", "anniversary"))) { say(i, "skipped", `Before a time, ${t} is usually left out.`, "G27"); continue; }
      if (is(i, "of")) { say(i, "skipped", "“Of” is usually left out.", "G24"); continue; }
      if (i === forSpan && find("since")) { put([i], "since", "up to now"); say(i, "replaced", "With “have”, this time runs up to now. SINCE is the same sign as UP TO NOW.", "G77"); continue; }
      if (is(i, "for", "from", "about") && find(w)) { put([i], w); say(i, "signed", null, "G29"); continue; }
      if (i === byAt) { miss(i, "In English, “by” shows who does it here. We don't know how ASL orders this, so this can look like the opposite."); continue; }
      if (is(i, "by") && next(ARTICLE)) { say(i, "simplified", "ASL shows where something is by using space. This signer can't do that yet.", "G28"); continue; }
      if (is(i, "with") && fits(i)) { put([i], w); say(i, "signed", null, "G29"); continue; }
      if (is(i, "with", "by", "about", "for", "from")) { miss(i, null, "G29", "G68"); continue; }
      if (is(i, "outside", "inside", "around", "down", "up") && (next("and", "but", "because", "if", "when", "so", "with", "for", SUBJECT) || timed(i + 1) || T[i + 1]?.comma)) { content(i); continue; }
      if (is(i, PLACE_PREP) && i < n - 1 && ((is(i, "at") && is(i - 1, "good", "bad", "great", "better", "best", "terrible")) || (is(i, "on") && next("vacation", "time", "purpose", "holiday", "fire", "strike")) || (is(i, "in") && next("love", "trouble", "general", "charge", "danger", "pain", "art")) || (is(i, "in") && is(i + 2, "opinion")))) { say(i, "simplified", `Here ${t} isn't about a place. This draft leaves it out, because we don't know how ASL shows it.`, "G28"); continue; }
      if (is(i, PLACE_PREP) && i < n - 1) { say(i, "simplified", "ASL shows where something is by using space. This signer can't do that yet.", "G28"); continue; }
      content(i); continue;
    }
    if (is(i, "and")) { say(i, "simplified", "ASL often shows “and” with a pause or a shoulder shift. This signer doesn't do that yet.", "G30"); continue; }
    if (is(i, "or")) { spell(i); say(i, "spelled", "ASL can fingerspell “or”.", "G31"); continue; }
    if (is(i, "but")) { if (fits(i)) { put([i], "but"); say(i, "signed", null, "G32"); } else miss(i, null, "G32"); continue; }
    if (is(i, "because") && find("why")) { put([i], "why"); say(i, "replaced", "ASL can ask WHY and then give the reason.", "G33"); if (next("of")) say(i + 1, "skipped", "“Of” is usually left out.", "G24"); continue; }
    if (is(i, "it")) {
      const k = skip(i + 1, "not"), g = skip(i + 1, MODAL, "not", "always", "usually", "often", "is", "'s", "was", "really"), be = (i - 1 === auxAt || is(i - 2, "or")) && is(i - 1, MODAL) && is(i + 1, "be", "get") ? skip(i + 2, INTENSE) : (g > i + 1 || asVerb(g) === "get") && (asVerb(g) === "get" || is(g, "be")) ? skip(g + 1, INTENSE) : is(k, BE, WAS, "'s", "will", "'ll", "isn't", "wasn't") ? skip(k + 1, "be", "not", INTENSE, ARTICLE, "going", "to", "already", "almost") : is(i - 1, BE, WAS) && (i - 1 === auxAt || is(i - 2, "or")) ? skip(i + 1, INTENSE, "going", "to", "be", "get", "already", ARTICLE) : -1;
      if (next(BE, WAS, "'s") && (is(i + 2, "half", "quarter") || (is(i + 2, "a") && is(i + 3, "quarter")))) { say(i, "skipped", "This “it” doesn't point to anything, so it's usually left out.", "G35"); continue; }
      if (is(i - 1, "time", "day", "date", "month", "year") && is(i - 2, "what") && next(BE, WAS)) { say(i, "skipped", "This “it” doesn't point to anything, so it's usually left out.", "G35"); continue; }
      if (is(whAt, "whose") && is(whAt + 1, "turn") && is(i - 1, BE)) { say(i, "skipped", "This “it” doesn't point to anything, so it's usually left out.", "G35"); continue; }
      const takes = asVerb(i + 1) === "take" ? i + 1 : is(i + 1, MODAL) && is(i + 2, "take") ? i + 2 : -1; if (["depend", "matter"].includes(asVerb(skip(i + 1, NEGATIVE, "not", DO, ADVERB)) ?? "") || takes > 0 && ((is(takes + 1, "me", "us", "him", "her", "them") && is(takes + 2, NUMBER, "a", "an")) || is(takes + 1, NUMBER, "a", "an", "about", "so", "too", "long", "forever", "time") || /^\d+$/.test(W[takes + 1] ?? "") || (is(whAt, "how") && is(whAt + 1, "long", "much")))) { say(i, "skipped", "This “it” doesn't point to anything, so it's usually left out.", "G35"); continue; }
      if ((be > 0 && (is(be, WEATHER, MONTH, DAY) || /^\d+$/.test(W[be] ?? "") || (be < n && /^(rain|snow)/.test(W[be])) || (is(be, POSSESSIVE) && is(be + 1, "turn", "birthday", "anniversary", "fault", "first")))) || (is(whAt, "what") && is(whAt + 1, "time", "day") && is(i - 1, BE)) || /^(rain|snow)(s|ed)?$/.test(W[skip(i + 1, MODAL, NEGATIVE, "won't", "not", "always", "never", "usually", "often")] ?? "") || (is(whAt, "how") && is(i - 1, BE) && next("going"))) { say(i, "skipped", "This “it” doesn't point to anything, so it's usually left out.", "G35"); continue; }
    }
    if (is(i, "her") && !(next("back") && i + 2 < n && (!!asVerb(i + 2) || isAux(i + 2)) && !T[i + 1].comma) && (i === n - 1 || next(PREP, "to", "and", "but", "because", "if", "when", ADVERB, ARTICLE, QUANTITY, NUMBER, DEMO, SUBJECT, POSSESSIVE, WH) || T[i + 1]?.comma || timed(i + 1))) { if (find("he/she/it")) { put([i], "he/she/it"); say(i, "signed", null, "G21"); } else miss(i); continue; }
    if (PRON[w]) { if (find(PRON[w])) { put([i], PRON[w], PRON[w] === "me" ? "I / me" : PRON[w]); say(i, "signed", null, PRON[w] === "me" ? "G14" : "G21"); } else miss(i); continue; }
    if (is(i, "us", "them")) { const b = w === "us" ? "we" : "they"; if (find(b)) { put([i], b); say(i, "changed", `ASL uses the same sign for ${b} and ${w}.`, "G21"); } else miss(i); continue; }
    if (is(i, "mine", "yours") && !find(w)) { const b = w === "mine" ? "my" : "your"; if (find(b)) { put([i], b); say(i, "changed", `${t} uses the sign ${b.toUpperCase()}.`, "G50"); } else miss(i); continue; }
    if (is(i, "his", "her", "its", "hers") && find("his/her")) { put([i], "his/her"); say(i, "signed", null, "G51"); continue; }
    if (is(i, "our", "their") && find(w)) { put([i], w); say(i, "signed", null, "G51"); continue; }
    if (is(i, "his", "her", "its", "our", "their", "hers", "ours", "theirs")) { miss(i, null, "G51"); continue; }
    if (is(i, "too") && !(next(ADJ, "many", "much") || (i + 1 < n && !next(PREP, "and", "but") && !timed(i + 1) && !T[i + 1].comma))) { if (find("same")) { put([i], "same"); say(i, "replaced", "Here “too” means “also”. ASL can use SAME.", "G59"); } else miss(i); continue; }
    if (is(i, "so") && !(next(ADJ, ADVERB, "many", "much") && !(is(i + 1, "please", "now", "today", "tomorrow", "there", "here", "maybe", "then", "still", "sometimes", "usually", "always", "never")))) { say(i, "skipped", "The context can carry “so” here. Sources disagree about signing it.", "G34"); continue; }
    if (tooTo === i) { say(i, "simplified", "“Too … to” means something can't happen. We don't know how ASL shows that, so this can look like the opposite.", "G58"); continue; }
    if (is(i, INTENSE) && !(is(i, "really") && i === n - 1 && asks)) { say(i, "simplified", `ASL usually shows ${t} with a stronger sign and the face. This signer doesn't change its strength yet.`, "G58"); continue; }
    if (i === whenAt) { miss(i, "This “when” isn't a question. SignSeal doesn't have that sign yet, so it's fingerspelled.", "G62"); continue; }
    if (is(i, "if") && !inIf(i)) { miss(i); continue; }
    content(i);
  }

  function skipBack(i: number) { let k = i - 1; while (k >= 0 && is(k, "not", "never", "always", "also", "just", "really", SUBJECT) && k > 0) k--; return k; }

  // "I can't hear it, so text me when you arrive": la parte con "when" o "if" va delante de la segunda idea, no de la primera
  const joint = ifAt > start ? W.findLastIndex((_, k) => k > start + 1 && k < ifAt - 1 && is(k, "so", "but", "and") && T[k].comma && own(start, k) && own(k + 1, ifAt)) : -1, before = joint > 0 ? joint + 1 : -1;

  // --- el orden: la condición, el tiempo, el resto y la pregunta WH
  const inWh = (i: number) => wh && i >= whAt && i < whEnd, zone = (p: Piece) => { const i = Math.floor(p.words[0]); if (i < before) return goesFirst(i) ? -6 : -5; if (i < start && ifAt !== 0) return -1; if (i === clause) return 19; return (clause > 0 && i > clause ? 20 : seg(i) * 10) + (goesFirst(i) ? 0 : toEnd && inWh(i) ? 2 : 1); };
  // "what time", "how many brothers": la palabra que pregunta no se separa de su sustantivo, y el grupo se queda delante (S 4)
  const bound = wh && ((whAux > whEnd && !isAux(whEnd)) || (auxAt < 0 && is(whAt, "which", "what", "whose", "how"))), toEnd = wh && !bound && pieces.filter((p) => (p.sign !== "past" || !is(p.words[0], WAS)) && !(p.words[0] < whAt && T[whAt].comma)).length > 3 && pieces.some((p) => inWh(p.words[0])) && pieces.some((p) => p.words[0] >= whEnd);
  // solo se movió si algo cambia de lugar
  const move = (i: number, tip: string, rule: RuleId) => { const x = words[i]; if (!pieces.some((p) => p.words.includes(i)) || x.states[0] === "inside" || x.states[0] === "skipped" || x.states[0] === "face") return; x.states = [x.states[0], "moved"]; x.tip = x.tip ? `${x.tip} ${tip}` : tip; x.rules = [...x.rules.filter((r) => r !== rule), rule]; };
  for (const [a, b] of moves) for (let i = a; i < b; i++) move(i, "Time usually comes first in ASL.", "G08");
  if (toEnd) for (let i = whAt; i < whEnd; i++) move(i, "In longer questions, the question word often goes last.", "G20");
  if (ifAt > start) for (let i = ifAt; i < ifEnd; i++) if (!goesFirst(i)) move(i, whenAt === ifAt ? "This part usually comes first in ASL." : "The condition usually comes first in ASL.", whenAt === ifAt ? "G62" : "G61");
  if (ifAt >= 0 && ifAt !== whenAt) words[ifAt].rules = [...new Set([...words[ifAt].rules, "G61" as const])];

  // "want help" y "learning ASL": en sus videos la cosa va antes del verbo (G10). Son las únicas oraciones así
  if (invert && n === 4 && is(1, "you") && ((is(0, "do") && is(2, "want") && is(3, "help")) || (is(0, "are") && is(2, "learning") && is(3, "asl")))) { const p = pieces.find((x) => x.words[0] === 3); if (p) { p.at = 1.5; move(3, "In this question, the thing asked about goes before the verb.", "G10"); } }

  return finish(shape());

  /** qué forma tiene, o null si no se reconoce: una sola idea, con sujeto, y sin nada que cambie el orden de una manera que no sabemos */
  function shape(): string | null {
    if (!pieces.length || tooTo >= 0 || byAt >= 0) return null;
    const verbs = (a: number, b: number) => { let c = 0, last = -9; for (let i = a; i < b; i++) if (!isAux(i) && !is(i, ADJ, "like") && !is(i - 1, ARTICLE, POSSESSIVE, DEMO, ADJ, PREP) && VERB.has(asVerb(i) ?? "") && !(is(i - 1, "to") && last >= 0) && !timed(i)) { if (i - last > 1 || last < 0) c++; last = i; } return c; };
    const part = (a: number, b: number): boolean => {
      let s0 = a; while (is(s0, "if", "then", "please", ADVERB) && !is(s0, "there", "not")) s0++; const s = skip(s0, "hey", "hi", "hello", "yes", "no", "well", "sorry"); let first = s; for (const [x, y] of time) if (x === first) first = y;
      for (let i = first; i < b; i++) if (!(wh && i === whAt)) if (is(i, "but", "because", "so", "when", "while", "until", "since", "than", "that") && !(is(i, "so") && words[i].rules.includes("G58")) && !(is(i, "that") && !(i > 0 && asVerb(i - 1) && b - i > 2)) || (is(i, WH) && !(wh && i === whAt)) || words[i].rules.includes("G66")) return false;
      if (is(first, WH)) return verbs(first, b) <= 1;
      if (!(is(first, SUBJECT, POSSESSIVE, ARTICLE, DEMO, QUANTITY, NUMBER, "there") || isAux(first) || (VERB.has(W[first]) && !asks) || is(first, "don't") || is(first + 1, BE, WAS, "'s", HAVE, MODAL, NEGATIVE) || (first + 1 < b && verbOf(W[first + 1])?.how !== undefined && !VERB.has(W[first])))) return false;
      if (isAux(first) && !(first === auxAt) && !is(first, "don't") && !VERB.has(W[first])) return false;
      if (W.some((_, i) => i >= first && i < b && is(i, WAS) && is(i + 1, "going") && is(i + 2, "to") && !!asVerb(i + 3))) return false;
      const and = W.indexOf("and", first); if (and > 0 && and < b && (is(and + 1, SUBJECT) && (verbs(first, and) > 0 || W.slice(first, and).some((_, k) => isAux(first + k) || is(first + k, "'s"))) || (VERB.has(asVerb(and + 1) ?? "") && VERB.has(asVerb(and - 1) ?? "")))) return false;
      return verbs(first, b) <= 1 && (verbs(first, b) === 1 || W.slice(first, b).some((_, k) => isAux(first + k) || is(first + k, "'s", "is", "like")));
    };
    const ok = ifAt < 0 ? part(0, n) : ifAt > start ? part(0, ifAt) && part(ifAt, ifEnd) : ifEnd < n && part(ifAt, ifEnd) && part(ifEnd, n);
    return !ok ? null : ifAt >= 0 ? "condition" : wh ? "wh" : yesno ? "yes-no" : W.some((x) => NEGATIVE.has(x)) || words.some((x) => x.rules.includes("G54") || x.rules.includes("G74")) || is(0, "never") || W.includes("not") ? "negative" : hasTime ? "time-first" : words.some((x) => x.rules.includes("G02") || x.rules.includes("G46")) ? "description" : "svo";
  }

  function finish(pattern: string | null): AslSentence {
    const ordered = pieces.map((p, k) => ({ p, k, z: zone(p) })).sort((a, b) => a.z - b.z || a.p.at - b.p.at || a.k - b.k).map((x) => x.p);
    // con YOU, el pronombre se repite al final de una pregunta corta de sí o no (G03)
    const youAt = invert && !W.includes("if") && is(auxAt + 1, "you") && ordered.length <= 5 && ordered.length > 1 ? auxAt + 1 : -1, you = youAt > 0 && pieces.find((p) => p.words[0] === youAt && p.sign);
    if (you && words[auxAt].states[0] === "face") ordered.push({ ...you, words: [youAt, auxAt] });
    const gloss = ordered.map((p) => ({ label: p.label, sign: p.sign, ...(p.letters ? { letters: p.letters } : {}), word: p.words[0] })); ordered.forEach((p, g) => p.words.forEach((i) => { if (!words[i].gloss.includes(g)) words[i].gloss.push(g); }));
    const marks: Mark[] = [], last = gloss.length - 1, range = (f: (p: Piece) => boolean): [number, number] | null => { const g = ordered.flatMap((p, i) => (f(p) ? [i] : [])); return g.length ? [g[0], g.at(-1)!] : null; }, add = (preset: Preset, r: [number, number] | null) => { if (r) marks.push({ preset, from: r[0], to: r[1] }); };
    if (last >= 0) {
      const cond = ifAt >= 0 ? range((p) => inIf(p.words[0])) : null, body: [number, number] | null = cond ? (cond[1] < last ? [cond[1] + 1, last] : null) : [0, last];
      if (cond) add("nmm_conditional", cond);
      if (yesno) add("nmm_yes_no_question", body); else if (wh) add("nmm_wh_question", toEnd ? range((p) => inWh(p.words[0])) : body);
      else {
        const t0 = time.length ? range((p) => !!timed(p.words[0])) : null; if (t0) { let e = t0[0]; while (e < last && timed(ordered[e + 1].words[0])) e++; t0[1] = e; } if (t0 && t0[0] === (cond ? cond[1] + 1 : 0)) add("nmm_topic", t0);
        else if (pattern === "description" && !cond && is(0, POSSESSIVE) && ordered.length === 3) add("nmm_topic", [0, 1]);
        const no = range((p) => p.sign === "not" || p.sign === "none" && is(p.words[0], "no") || p.words.some((i) => is(i, "can't", "cannot", "won't", "never", "shouldn't", "couldn't", "wouldn't", "mustn't"))); if (no) { const inC = cond && no[0] >= (before > 0 ? cond[0] : 0) && no[0] <= cond[1]; if (!inC) {
            // la cabeza deja de negar donde empieza otra parte con su propio verbo: "Don't worry, I'll help you"
            const neg = Math.max(...ordered.slice(no[0], no[1] + 1).flatMap((p) => p.words).filter((k) => is(k, NEGATIVE, "not", "no", "never", "can't", "cannot", "won't"))), stop = W.findIndex((_, k) => k > neg + 1 && (is(k, "because", "until", "unless", "when", "while", "before", "after", "if", "since") || T[k].comma || is(k, "and", "but", "so")) && (is(k, "because", "until", "unless", "when", "while", "before", "after", "if") || is(k, SUBJECT, POSSESSIVE) || is(k + 1, SUBJECT, POSSESSIVE)) && (is(k, "because", "until", "unless", "before", "after") || own(k + 1, n)));
            let e = no[1]; while (e < last && !(cond && before > 0 && e + 1 === cond[0]) && (stop < 0 || ordered[e + 1].words[0] < stop)) e++; add("nmm_negation", [no[0], e]);
          } }
        for (const [g, p] of ordered.entries()) if (p.sign === "why" && is(p.words[0], "because")) add("nmm_topic", [g, g]);
      }
    }
    return { text, pattern, words, gloss, marks, hold: yesno || wh, guides: guides(pattern) };
  }

  function guides(pattern: string | null): Guide[] {
    const out: Guide[] = [], looks = !asks && (invert || wh);
    if (looks) out.push({ kind: "question", text: "This looks like a question, so it's shown as one.", try: `${text.trim().replace(/[.!]+$/, "")}?` });
    if (n > LONG) out.push({ kind: "long", text: LONG_TEXT });
    if (!pattern) out.push({ kind: "order", text: words.some((x) => x.states.includes("moved")) ? "We don't know the ASL order for all of this sentence yet, so the rest is shown word by word." : "We don't know the ASL order for this sentence yet, so it's shown word by word.", try: split() });
    const sense = senseGuide(words); if (sense) out.push(sense);
    return out;
  }
  /** "I'm tired and I want to sleep" → dos oraciones, si las dos calzan con una regla */
  function split(): string | undefined {
    if (asks || ifAt >= 0 || W.filter((x) => x === "and").length !== 1) return; const k = W.indexOf("and"); if (k < 2 || !is(k + 1, SUBJECT, POSSESSIVE)) return;
    const m = /^(.*?)[,\s]+and\s+(.*)$/is.exec(text.trim()); if (!m) return; const a = `${m[1]}.`, b = `${m[2][0].toUpperCase()}${m[2].slice(1).replace(/[.!]*$/, "")}.`;
    return englishToAsl(a, find).pattern && englishToAsl(b, find).pattern ? `${a} ${b}` : undefined;
  }
}
/** lo que se escribió, oración por oración */
export const translate = (text: string, find: FindSign) => { const { list, cut } = splitSentences(text); return { sentences: list.map((s) => englishToAsl(s, find)), cut }; };
