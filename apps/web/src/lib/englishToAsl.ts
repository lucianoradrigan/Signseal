/**
 * Draft (piloto de Sentences): de una oración en inglés a una glosa, con reglas. Función pura: sin red, sin modelos y sin DOM.
 * Solo conoce unas pocas formas de oración, las que se vieron hechas en un video o están descritas en las páginas de Lifeprint. Si ninguna calza, devuelve las
 * palabras una por una (`pattern: null`): eso no es ASL y la página lo dice. Ninguna palabra desaparece: cada una lleva un estado y, si cambia, una regla.
 * Cada regla es una fila de docs/GRAMATICA_ASL.md; una prueba lo comprueba.
 */
export type Status = "signed" | "changed" | "moved" | "simplified" | "skipped" | "spelled" | "missing";
/** `ok: false`: por confirmar con alguien que domine ASL (las fuentes no coinciden, o depende de la oración) */
export const RULES = {
  G01: { ok: true, text: "ASL has no separate sign for a, an or the." },
  G02: { ok: false, text: "am / is / are: ASL can show this with a head nod. This signer does not nod yet." },
  G03: { ok: false, text: "In this question, the second YOU and the raised eyebrows do this work." },
  G04: { ok: false, text: "“to” is part of the movement of GO." },
  G05: { ok: false, text: "Verb endings: ASL uses the plain verb. The time sign shows the past." },
  G06: { ok: false, text: "-ing: ASL can repeat the sign to show it is in progress. This signer signs it once." },
  G07: { ok: false, text: "Plural -s: ASL can show it in other ways, such as a sweep. This signer shows one." },
  G08: { ok: false, text: "The time often goes first, but not always." },
  G09: { ok: false, text: "“last” before a day is signed PAST." },
  G10: { ok: false, text: "In this question, the thing asked about goes before the verb. Other orders are also used." },
  G11: { ok: true, text: "Names are fingerspelled." },
  G12: { ok: false, text: "With NAME, the video points to oneself (ME). MY NAME is also used." },
  G13: { ok: true, text: "Describing someone: the person first, then the description, with no verb between." },
  G14: { ok: true, text: "I, me: point to yourself." },
} as const;
export type RuleId = keyof typeof RULES;
export type Preset = "nmm_yes_no_question" | "nmm_topic";

export interface EnglishWord { text: string; status: Status; rules: RuleId[]; /** la explicación que se muestra; sin regla, null */ why: string | null; /** pierde algo que en ASL se puede mostrar y este avatar no hace */ simplified?: boolean; /** posiciones de la glosa que salen de esta palabra */ gloss: number[] }
export interface GlossSign { label: string; /** glosa del diccionario; null si se deletrea */ sign: string | null; letters?: string; word: number }
export interface Mark { preset: Preset; from: number; to: number }
export interface AslSentence { text: string; /** forma reconocida; null: palabra por palabra */ pattern: string | null; words: EnglishWord[]; gloss: GlossSign[]; marks: Mark[]; /** la última seña se sostiene (preguntas) */ hold: boolean }
/** la glosa del diccionario para una palabra o frase en minúsculas, o null si no hay seña */
export type FindSign = (words: string) => string | null;

export const MAX_SENTENCES = 3, MAX_CHARS = 200;
const set = (s: string) => new Set(s.split(" "));
const ARTICLE = set("a an the"), BE = set("am is are 'm 're");
/** palabras que se describen con "is/are": estado o cualidad. Lista cerrada: lo que no está aquí no calza */
const STATE = set("hungry thirsty tired sick happy sad angry busy ready deaf hearing hot cold excited nervous scared bored");
const PERSON = set("son daughter mother father brother sister friend baby husband wife grandmother grandfather aunt uncle cousin teacher dog cat");
const THING = set("asl help water milk coffee tea food bread cheese pizza cookie apple banana soup candy book music math science history english spanish computer money job car");
const PLACE = set("movie store school library hospital restaurant church beach park bank gym");
const DAY = set("monday tuesday wednesday thursday friday saturday sunday");
const ING: Record<string, string> = { learning: "learn", studying: "study", teaching: "teach", reading: "read", eating: "eat", drinking: "drink", making: "make", cooking: "cook", buying: "buy" };
const VERB = set("want like need learn have understand know love");
const PLURAL: Record<string, string> = { movies: "movie", stores: "store", books: "book", cookies: "cookie", apples: "apple", bananas: "banana", computers: "computer", cars: "car", sons: "son", daughters: "daughter", dogs: "dog", cats: "cat", friends: "friend" };
/** formas que cambian: solo para buscar la seña de su verbo */
const FORM: Record<string, string> = { ...ING, going: "go", went: "go", goes: "go", gone: "go", wants: "want", wanted: "want", likes: "like", liked: "like", needs: "need", needed: "need", learned: "learn", learns: "learn", has: "have", had: "have", ate: "eat", eats: "eat", drank: "drink", saw: "see", sees: "see", knew: "know", knows: "know", understood: "understand", bought: "buy", loves: "love", loved: "love", helped: "help", helps: "help", worked: "work", works: "work", working: "work", helping: "help" };
const POINT: Record<string, string> = { i: "me", me: "me", he: "he/she/it", she: "he/she/it", it: "he/she/it" };

interface Tok { text: string; w: string; cap: boolean }
/** separa "I'm" en "I" y "'m"; conserva cómo se escribió */
function tokens(s: string): Tok[] {
  const out: Tok[] = [];
  for (const raw of s.replace(/[’‘]/g, "'").split(/[^\p{L}\p{N}'-]+/u)) for (const part of raw.split("-")) {
    const t = part.replace(/^'+|'+$/g, ""); if (!t) continue;
    const m = /^(i|you|we|they|he|she|it)('m|'re|'s)$/i.exec(t), put = (x: string) => out.push({ text: x, w: x.toLowerCase(), cap: /^\p{Lu}/u.test(x) });
    if (m) { put(m[1]); put(m[2]); } else put(t);
  }
  return out;
}
/** oraciones de un texto; `cut`: había más de MAX_SENTENCES o de MAX_CHARS */
export function splitSentences(text: string): { list: string[]; cut: boolean } {
  const all = text.slice(0, MAX_CHARS).match(/[^.!?\n]+[.!?]*/g)?.map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x)) ?? [];
  return { list: all.slice(0, MAX_SENTENCES), cut: text.length > MAX_CHARS || all.length > MAX_SENTENCES };
}

/** arma el resultado: qué hace cada palabra y en qué orden se seña */
function builder(text: string, T: Tok[]) {
  const words: EnglishWord[] = T.map((t) => ({ text: t.text, status: "missing", rules: [], why: null, gloss: [] })), gloss: GlossSign[] = [];
  const say = (i: number, status: Status, ...rules: RuleId[]) => { const w = words[i]; w.status = status; w.rules = rules; w.why = rules.map((r) => RULES[r].text).join(" ") || null; };
  /** se seña, pero sin algo que ASL puede mostrar y este avatar no */
  const less = (i: number, ...rules: RuleId[]) => { say(i, "simplified", ...rules); words[i].simplified = true; };
  const sign = (i: number, name: string, label = name) => { words[i].gloss.push(gloss.length); gloss.push({ label: label.toUpperCase(), sign: name, word: i }); };
  const spell = (i: number) => { const letters = T[i].text.normalize("NFD").replace(/[^A-Za-z]/g, "").toUpperCase(); words[i].gloss.push(gloss.length); gloss.push({ label: [...letters].join("-"), sign: null, letters, word: i }); say(i, "spelled", "G11"); };
  const done = (pattern: string | null, marks: Mark[] = [], hold = false): AslSentence => ({ text, pattern, words, gloss, marks, hold });
  return { words, gloss, say, less, sign, spell, done };
}

/** una oración. Prueba cada forma conocida; si a una le falta una sola seña, no se usa: media oración en otro orden confunde más */
export function englishToAsl(text: string, find: FindSign): AslSentence {
  const T = tokens(text), W = T.map((t) => t.w), n = W.length, asks = /\?\s*$/.test(text), B = builder(text, T);
  /** la cosa que empieza en `i` y llega hasta el final, con sus artículos: [artículos, palabra, singular], o null */
  const last = (i: number, group: Set<string>): { arts: number[]; at: number; base: string } | null => {
    const arts: number[] = []; while (ARTICLE.has(W[i])) arts.push(i++);
    const base = PLURAL[W[i]] ?? W[i]; return i === n - 1 && group.has(base) && find(base) ? { arts, at: i, base } : null;
  };
  const noArticles = (a: number[]) => a.forEach((i) => B.say(i, "skipped", "G01"));
  const plural = (i: number, base: string, status: Status, ...r: RuleId[]) => { if (W[i] !== base) { B.say(i, status === "moved" ? "moved" : "simplified", ...r, "G07"); B.words[i].simplified = true; } else B.say(i, status, ...r); };

  // MY NAME: "My name is Sara" (también "My name's Sara")
  if (!asks && n === 4 && W[0] === "my" && W[1] === "name" && W[2] === "is" && /^[\p{L}]{2,}$/u.test(T[3].text) && !ARTICLE.has(W[3]) && (T[3].cap || !find(W[3])) && find("me") && find("name")) {
    B.sign(0, "me"); B.sign(1, "name"); B.spell(3); B.sign(0, "me");
    B.say(0, "changed", "G12"); B.say(1, "signed"); B.less(2, "G02");
    return B.done("name");
  }
  // descripción: "My son is hungry", "I am tired"
  {
    const own = W[0] === "my" || W[0] === "your", me = POINT[W[0]] === "me" || W[0] === "you" || W[0] === "we", v = own ? 2 : 1;
    if (!asks && n === v + 2 && BE.has(W[v]) && STATE.has(W[v + 1]) && find(W[v + 1]) && (own ? PERSON.has(W[1]) && find(W[0]) && find(W[1]) : me && find(POINT[W[0]] ?? W[0]))) {
      if (own) { B.sign(0, W[0]); B.sign(1, W[1]); B.say(0, "signed"); B.say(1, "signed"); } else { B.sign(0, POINT[W[0]] ?? W[0]); B.say(0, "signed", ...(POINT[W[0]] ? (["G14"] as const) : [])); }
      B.sign(v + 1, W[v + 1]); B.say(v + 1, "signed", "G13"); B.less(v, "G02");
      return B.done("description", own ? [{ preset: "nmm_topic", from: 0, to: 1 }] : []);
    }
  }
  // sí o no: "Are you hungry?", "Are you learning ASL?", "Do you want help?"
  if ((W[0] === "are" || W[0] === "do") && W[1] === "you" && find("you") && n >= 3) {
    const yes: Mark[] = [{ preset: "nmm_yes_no_question", from: 0, to: 0 }], end = () => { B.sign(1, "you"); B.words[0].gloss.push(B.gloss.length - 1); B.say(0, "changed", "G03"); B.say(1, "signed"); yes[0].to = B.gloss.length - 1; };
    if (W[0] === "are" && n === 3 && STATE.has(W[2]) && find(W[2])) { B.sign(1, "you"); B.sign(2, W[2]); B.say(2, "signed", "G13"); end(); return B.done("yes-no", yes, true); }
    const base = W[0] === "are" ? ING[W[2]] : VERB.has(W[2]) ? W[2] : undefined, o = last(3, THING);
    if (base && find(base) && o) {
      B.sign(1, "you"); B.sign(o.at, o.base); B.sign(2, base); noArticles(o.arts); plural(o.at, o.base, "moved", "G10");
      if (W[0] === "are") { B.less(2, "G06"); } else B.say(2, "signed");
      end(); return B.done("yes-no", yes, true);
    }
  }
  // tiempo al inicio: "Last Saturday I went to the movies", "I'm going to the movies tomorrow"
  if (!asks) {
    const past = (i: number) => (W[i] === "yesterday" && find("yesterday") ? 1 : W[i] === "last" && DAY.has(W[i + 1]) && find("past") && find(W[i + 1]) ? 2 : 0), future = (i: number) => (W[i] === "tomorrow" && find("tomorrow") ? 1 : 0);
    const len = (i: number) => past(i) || future(i), front = n ? len(0) : 0, back = front ? 0 : len(n - 1) || (n > 1 ? len(n - 2) : 0), k = front || back, at = front ? 0 : n - back;
    if (k && at + k <= n && (front || at + k === n)) {
      const ago = past(at) > 0, s = front; let i = s; const who = POINT[W[i]] === "me" && W[i] === "i" ? "me" : W[i] === "we" || W[i] === "you" ? W[i] : null, be = who && BE.has(W[i + 1]) ? i + 1 : -1; i = be > 0 ? be + 1 : i + 1;
      const go = i, goes = ago ? be < 0 && W[go] === "went" : be > 0 && W[go] === "going", end = front ? n : at; i++;
      const to = W[i] === "to" ? i++ : -1, arts: number[] = []; while (ARTICLE.has(W[i])) arts.push(i++);
      const place = PLURAL[W[i]] ?? W[i];
      if (who && find(who) && find("go") && goes && to > 0 && i === end - 1 && PLACE.has(place) && find(place)) {
        const mv = back ? (["G08"] as const) : ([] as const);
        if (k === 2) { B.sign(at, "past"); B.sign(at + 1, W[at + 1]); B.say(at, "changed", "G09", ...mv); B.say(at + 1, back ? "moved" : "signed", ...mv); } else { B.sign(at, W[at]); B.say(at, back ? "moved" : "signed", ...mv); }
        B.sign(s, who, who === "me" ? "I / me" : who); B.say(s, "signed", ...(who === "me" ? (["G14"] as const) : []));
        B.sign(go, "go"); if (ago) B.say(go, "changed", "G05"); else { B.less(go, "G06"); }
        B.sign(i, place); if (be > 0) { B.less(be, "G02"); }
        B.say(to, "skipped", "G04"); noArticles(arts); plural(i, place, "signed");
        return B.done("time-first", [{ preset: "nmm_topic", from: 0, to: k - 1 }]);
      }
    }
  }
  return wordByWord(text, T, find);
}

/** sin forma conocida: en el orden del inglés. Aquí no se omite nada por gramática salvo los artículos y am/is/are, que ninguna fuente seña aparte */
function wordByWord(text: string, T: Tok[], find: FindSign): AslSentence {
  const B = builder(text, T), W = T.map((t) => t.w);
  for (let i = 0; i < W.length;) {
    let k = Math.min(3, W.length - i), hit: string | null = null;
    for (; k > 1; k--) if ((hit = find(W.slice(i, i + k).join(" ")))) break;
    if (hit) { B.sign(i, hit); for (let j = i; j < i + k; j++) { B.words[j].gloss = [B.gloss.length - 1]; B.say(j, "signed"); } i += k; continue; }
    const w = W[i], point = POINT[w], base = FORM[w] ?? PLURAL[w];
    if (ARTICLE.has(w)) B.say(i, "skipped", "G01");
    else if (BE.has(w)) B.less(i, "G02");
    else if (point && find(point)) { B.sign(i, point); B.say(i, "signed", ...(point === "me" ? (["G14"] as const) : [])); }
    else if ((hit = find(w))) { B.sign(i, hit); B.say(i, "signed"); }
    else if (base && find(base)) { B.sign(i, base); B.less(i, PLURAL[w] ? "G07" : /ing$/.test(w) ? "G06" : "G05"); }
    // un nombre: con mayúscula inicial y no al principio, donde toda palabra la lleva; unas siglas no lo son
    else if (i > 0 && /^\p{Lu}\p{Ll}+$/u.test(T[i].text)) B.spell(i);
    i++;
  }
  return B.done(null);
}
/** lo que se escribió, oración por oración */
export const translate = (text: string, find: FindSign) => { const { list, cut } = splitSentences(text); return { sentences: list.map((s) => englishToAsl(s, find)), cut }; };
