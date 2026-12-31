/**
 * Draft (Text to ASL): palabras inglesas con varios sentidos (G67). `SENSES`: el que muestra el clip de SignSeal, mirado en su video. `otherSense`: por las palabras
 * de al lado, ¿aquí es otro? Si lo es, la seña no se muestra como correcta. Lo que no se puede saber por el contexto lleva un aviso.
 */
import { ADJ, ARTICLE, BE, degree, DEMO, DO, NEGATIVE, NUMBER, POSSESSIVE, SUBJECT, VERB, verbOf, WAS } from "@/lib/englishWords";

export const SENSES: Record<string, string> = {
  like: "to enjoy something", right: "correct", light: "light from a lamp", kind: "caring", mean: "cruel", watch: "a wristwatch", run: "to move fast on foot", park: "the place with trees", present: "now", fall: "the season",
  may: "the month", call: "to get someone's attention", hard: "difficult", play: "to have fun", break: "to break something", leave: "to go away", cold: "low temperature", book: "something to read", fine: "okay", free: "not controlled by anyone",
  check: "to look something over", rock: "a stone", spring: "the season", train: "the vehicle", date: "a romantic date", save: "to keep something", order: "to ask for something", match: "to go together", second: "a unit of time", bat: "the animal", fly: "to travel by air", trip: "travel", get: "to receive something", work: "to do a job",
};
/** palabras y frases del diccionario que aquí no valen: Look up las lleva a la seña de otra (saw → CUT, flat → APARTMENT) o su clip es un ejemplo ("years old" dice "2 years old") */
export const BLOCKED = new Set(["saw", "flat", "electric", "stuffed", "retreat", "point", "years old", "ix this", "i need help", "i need water", "i am excited", "i love pineapple", "i workout sometimes", "learning asl structure", "one day"]);
const set = (s: string) => new Set(s.split(" "));
/** cosas que "funcionan", no que trabajan */
const THINGS = set("it phone computer laptop tv television car light lights machine app internet wifi website camera battery clock printer remote key fridge oven microwave heater fan door elevator");
const MUSIC = set("piano guitar violin drums music flute trumpet song cello");
/** el sentido que sí tiene SignSeal, si aquí es otro; null si puede ser el mismo */
export function otherSense(i: number, W: string[], cap: boolean[]): string | null {
  const w = W[i], base = SENSES[w] ? w : verbOf(w)?.base && SENSES[verbOf(w)!.base] ? verbOf(w)!.base : SENSES[w.replace(/s$/, "")] ? w.replace(/s$/, "") : null; const own = ["look", "die", "make", "go", "come"].includes(verbOf(w)?.base ?? "") ? verbOf(w)!.base : w; if (!base && !["can", "pretty", "one", "time", "look", "before", "times", "die", "make", "go", "come", "past"].includes(own)) return null;
  const at = (k: number, ...s: (Set<string> | string)[]) => k >= 0 && k < W.length && s.some((x) => (typeof x === "string" ? x === W[k] : x.has(W[k]))), p = i - 1, x = i + 1, end = i === W.length - 1, det = at(p, ARTICLE, POSSESSIVE, DEMO) || (at(p, ADJ) && at(p - 1, ARTICLE, POSSESSIVE)), be = at(p, BE, WAS, "'s", "very", "so", "too", "really", "not");
  /** detrás de un sujeto, un auxiliar o "to": es un verbo */
  const verb = !det && (at(p, SUBJECT, DO, NEGATIVE, "to", "can", "will", "'ll", "can't", "please", "must", "should", "always", "never", "not", "and") || (i === 0 && !cap[0]) || w !== base && /(ed|ing)$/.test(w) || (i === 0 && at(x, ARTICLE, POSSESSIVE, "me", "him", "her", "them", "us", "it"))), s = SENSES[base ?? ""];
  let other = false;
  switch (base ?? own) {
    case "pretty": return at(x, ADJ) && !at(x, "red", "blue", "green", "white", "black", "pink", "yellow", "little", "young") ? "beautiful" : null;
    case "times": return at(p, NUMBER, "many", "few", "some", "several") || /^\d+$/.test(W[p] ?? "") ? "the time on a clock" : null;
    case "die": return W.slice(0, i).some((y) => THINGS.has(y) && y !== "it") ? "the end of a life" : null;
    case "come": return at(x, "in") && (at(i + 2, "a", "different", "other", "many", "two", "three", "several") && W.slice(i + 2).some((y) => /^(colors?|sizes?|styles?|flavors?)$/.test(y)) || at(i + 2, "blue", "red", "black", "green", "white", "pink", "brown", "yellow", "small", "large", "medium")) ? "moving toward here" : null;
    case "go": return at(x, "out") && /^(lights?|fire|candles?|power|electricity|lamp)$/.test(W[p] ?? "") || at(x, "bad", "crazy", "wrong", "blind", "viral", "bankrupt") ? "moving to a place" : null;
    case "past": return at(p, "half", "quarter") || (at(p, NUMBER) && at(x, NUMBER)) ? "a time before now" : null;
    case "make": { const k = at(x, "me", "you", "him", "her", "us", "them", "it") ? i + 2 : at(x, POSSESSIVE, ARTICLE) ? i + 3 : -1; return k > 0 && at(k, ADJ, "feel", "want", "laugh", "cry", "clean", "do", "go", "wait", "eat", "think", "study", "work", "sleep", "smile", "stop", "so", "very") ? "to create something" : null; }
    case "before": return end || at(x, "today", "now", "and", "but") ? null : "in the past";
    case "one": return at(p, "which") || (p >= 0 && !!degree(W[p])) || at(p, "this", "that", "the", "last", "next", "new", "another", ADJ) && (end || at(x, BE, WAS, "'s", "not", "or", "and", "but", "for", "in", "on", "with", "please", "too")) ? "the number 1" : null;
    case "time": return at(p, "no", "have", "enough", "more", "any", "free", "much", "first", "last", "next", "every", "each", "good", "great", "long", "hard", "some", "a") && !at(x, "is") || at(x, "to") && at(p, "it", "'s", "is", "was") ? "the time on a clock" : null;
    case "look": return at(x, ADJ, "like") || (at(x, "so", "very", "really", "too") && at(i + 2, ADJ)) ? "looking with the eyes" : null;
    case "can": return at(p, ARTICLE, "trash", "garbage", "soda") || (at(x, "of") && !at(p, SUBJECT)) ? "being able to" : null;
    case "like": other = be && !at(p, "not", "really") || at(p, "look", "looks", "looked", "sound", "sounds", "feel", "feels", "smell", "smells", "taste", "tastes", "something", "just", "more", "acts") || (at(x, "that", "this") && i === W.length - 2 && p >= 0 && !at(p, SUBJECT, DO, NEGATIVE, "to", "really", "not") && (VERB.has(W[p]) || !!verbOf(W[p]))) || (at(0, "what") && (end || at(x, "today", "now", "tomorrow", "in", "at")) && !W.some((y) => DO.has(y) || y === "would")) || (p > 0 && !at(p, SUBJECT, DO, NEGATIVE, BE, WAS, "to") && !!verbOf(W[p]) && verbOf(W[p])!.how !== "ing" && at(x, ARTICLE, POSSESSIVE, "this", "that", "me", "him")); break;
    case "right": other = at(x, "now", "here", "there", "side", "hand", "after", "before", "away", "turn", "foot", "arm", "leg", "eye") || at(p, "turn", "the", "your", "my", "on", "go") && !at(x, "answer", "word", "way", "one", "sign", "time") || w === "rights"; break;
    case "light": other = at(x, "blue", "green", "brown", "pink", "gray", "grey", "red", "yellow", "purple", "lunch", "breakfast", "dinner", "meal", "rain", "bag", "box", "jacket") || at(p, "very", "so", "too", "really", "not") || (at(p, BE, WAS, "'s") && end) || (verb && w !== "lights"); break;
    case "kind": other = at(x, "of") && !(at(i + 2, "you", "him", "her", "them") && at(p, BE, WAS, "very", "so", "really", "'s")) || w === "kinds" || at(p, "what", "which", "any", "some", "this") ; break;
    case "mean": other = !(be && !at(p - 1, "what")) && (verb || w === "means" || w === "meant" || (end && !be) || !at(p, ARTICLE, "so", "very", "really", "too")); if (at(p, ARTICLE, "so", "very", "really", "too") || (be && !verb)) other = false; if (at(p, "not") && !at(p - 1, BE, WAS, "'s")) other = true; break;
    case "watch": other = verb || w === "watched" || w === "watching" || (i === 0 && !at(x, BE)); break;
    case "run": other = W.slice(0, i).some((y, k) => /^(bus|buses|train|trains|car|engine|machine|motor|water|nose)$/.test(y) && !W.slice(k + 1, i).some((z) => SUBJECT.has(z) && z !== "it")) || at(x, "out", "late") || (at(x, "into") && at(i + 2, POSSESSIVE, "him", "her", "them", "you", "someone", "an", "a") || at(x, "into") && !!cap[i + 2]) && !W.slice(i + 3, i + 6).some((y) => /^(house|room|store|school|wall|street|kitchen|car|tree)$/.test(y)) || at(x, "a") && at(i + 2, "business", "company", "store", "school", "restaurant", "small", "big") || at(x, "into", "the") && at(i + 2, "company", "business", "store", "office", "program"); break;
    case "park": other = verb || w === "parked" || w === "parking" && !at(x, "lot"); break;
    case "present": other = det && !at(x, "time", "moment") && !(at(p, "the") && W.some((y) => y === "past" || y === "future")) || w === "presents" || w === "presented" || at(p, "birthday", "christmas", "nice", "wedding") || verb; break;
    case "fall": other = at(x, "from", "off", "down", "on") && !at(p, "last", "next", "this", "the", "every", "in") || at(p, "leaves", "prices", "things") || verb && !at(p, "and") || w === "fell" || w === "falling" || w === "fallen" || w === "falls" || at(x, "down", "asleep", "off", "in", "over") && !at(p, "last", "next", "this", "the", "every"); break;
    case "may": return null;
    case "call": other = !(at(x, "over") || at(i + 2, "over")); break;
    case "hard": other = p >= 0 && !be && (VERB.has(W[p]) || !!verbOf(W[p])) && !at(p, "be", "become", "look", "looks", "get", "gets", "got", "find", "found", "feel", "feels") || at(p, "so", "too", "very", "really") && i > 1 && (VERB.has(W[p - 1]) || !!verbOf(W[p - 1])) && !at(p - 1, BE, WAS, "'s"); break;
    case "play": other = at(p, ARTICLE) || at(x, MUSIC) || at(x, ARTICLE, POSSESSIVE) && at(i + 2, MUSIC); break;
    case "break": other = det || at(p, "lunch", "spring", "coffee", "winter", "take"); break;
    case "leave": other = /^(leave|left|leaving)$/.test(w) && at(x, "my", "your", "his", "her", "their", "our", "the", "it", "me", "them", "a") && (W.slice(x).some((y) => ["at", "in", "on", "alone", "there", "here", "open", "by", "under", "next", "outside", "inside", "behind", "home"].includes(y))) || (w === "left" && (at(p, "turn", "the", "my", "your", "on", "go") || at(x, "hand", "side", "foot", "arm"))) || w === "left" && !at(p, SUBJECT, "have", "has", "already", "just") && (end || at(x, "until", "till", "before", "in", "on", "for")) && W.slice(0, p).some((y, k) => NUMBER.has(y) || /^\d+$/.test(y) || (k > 0 && (y === "have" || y === "has")) || ["there", "any", "no", "some", "much", "many"].includes(y)) || w === "leaves" && (at(p, ARTICLE, POSSESSIVE, "many", "some", "of", "the", ADJ) || end && !at(p, SUBJECT)); break;
    case "cold": other = at(p, ARTICLE) && (end || at(x, "and", "today", "so", "because", "this", "last")); break;
    case "book": other = verb && !at(p, "and") && at(x, ARTICLE, POSSESSIVE) || w === "booked" || w === "booking"; break;
    case "fine": other = at(p, ARTICLE, "parking", "library"); break;
    case "free": other = at(p, "for") || at(x, "food", "pizza", "coffee", "wifi", "ticket", "tickets", "parking", "class", "shipping", "lunch", "drinks", "sample", "samples", "gift", "time") || (at(p, BE, "'s") && at(p - 1, "it", "admission", "parking", "class", "coffee", "ticket", "wifi", "entry", "lunch", "food")); break;
    case "rock": other = verb; break;
    case "spring": other = verb; break;
    case "train": other = verb || w === "trained" || w === "training"; break;
    case "date": other = at(p, "the", "what", "due", "today's", "birth", "'s") || at(x, "of"); break;
    case "order": other = at(p, "in", "alphabetical", "out"); break;
    case "check": other = at(p, "the", "a") && W.some((y) => /^(have|get|bring|pay|cash|write|split|deposit)$/.test(y)); break;
    case "match": other = at(p, "a", "the", "tennis", "soccer", "football", "boxing"); break;
    case "second": other = at(p, "the", "my", "your", "his", "her", "a") && at(x, "time", "floor", "day", "one", "grade", "place", "language", "child", "week"); break;
    case "trip": other = verb || w === "tripped"; break;
    case "work": other = !det && W.slice(0, i).some((y, k) => THINGS.has(y) && !W.slice(k + 1, i).some((z) => SUBJECT.has(z) && z !== "it")) && (w !== "work" || [i - 1, i - 2, i - 3].some((k) => at(k, THINGS))); break;
    case "get": other = at(x, "a") && at(i + 2, "divorce", "divorced", "haircut") || at(x, POSSESSIVE) && i + 3 < W.length && W.slice(i + 3, i + 5).some((y) => verbOf(y)?.how === "past") || at(x, "up", "to", "home", "there", "here", "out", "in", "on", "off", "along", "married", "better", "ready", "dressed", "lost", "back", "sick", "tired", "it", "a") && !at(x, "a", "it") || at(x, ADJ) || at(x, "so", "too", "very", "really", "pretty", "a") && (at(i + 2, ADJ) && (!at(x, "a") || end) || at(i + 2, "bit", "little") && at(i + 3, ADJ) && i + 4 >= W.length) && !at(i + 3, "one"); break;
    case "bat": other = at(p, "baseball"); break;
    case "fly": other = at(p, "a") ; break;
  }
  return other ? s : null;
}
