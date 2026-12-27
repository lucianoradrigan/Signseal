/**
 * Categorías de Words (§4.2 de CLAUDE_SIGNSEAL_PALABRAS_Y_NUMEROS.md; criterios en D-PN-16). `categories.json` dice las de cada palabra: la
 * primera es la principal y puede haber hasta dos más. Se asignaron leyendo cada palabra, según la seña que muestra su video (FALL es el otoño y
 * WATCH, el reloj), y no con datos de ASL-LEX. `past` es el clip que se ve como BEFORE. Una palabra que no esté ahí cae en "Other" y no rompe la página; `categories.test.ts` avisa.
 */
import {
  BadgeCheck, Briefcase, CalendarDays, CircleQuestionMark, CloudSun, Coins, Volleyball, Ellipsis, GraduationCap, Hand, HeartPulse, House, Landmark, type LucideIcon,
  MessageCircle, Palette, PartyPopper, PawPrint, Plane, Shirt, SlidersHorizontal, Smartphone, Smile, Users, Utensils, Zap,
} from "lucide-react";
import table from "./categories.json" with { type: "json" };       // Playwright también carga este archivo, y sin esto Node no lo admite

export const CATEGORIES = [
  { id: "question-words", name: "Question words", icon: CircleQuestionMark },
  { id: "greetings-basics", name: "Greetings & basics", icon: MessageCircle },
  { id: "people-family", name: "People & family", icon: Users },
  { id: "feelings", name: "Feelings", icon: Smile },
  { id: "time-calendar", name: "Time & calendar", icon: CalendarDays },
  { id: "numbers-money", name: "Numbers & money", icon: Coins },
  { id: "colors-shapes", name: "Colors & shapes", icon: Palette },
  { id: "food-drink", name: "Food & drink", icon: Utensils },
  { id: "home-objects", name: "Home & objects", icon: House },
  { id: "clothing-looks", name: "Clothing & looks", icon: Shirt },
  { id: "body-health", name: "Body & health", icon: HeartPulse },
  { id: "actions", name: "Actions", icon: Zap },
  { id: "describing", name: "Describing", icon: SlidersHorizontal },
  { id: "school-learning", name: "School & learning", icon: GraduationCap },
  { id: "work-jobs", name: "Work & jobs", icon: Briefcase },
  { id: "places-travel", name: "Places & travel", icon: Plane },
  { id: "animals", name: "Animals", icon: PawPrint },
  { id: "nature-weather", name: "Nature & weather", icon: CloudSun },
  { id: "sports-hobbies", name: "Sports & hobbies", icon: Volleyball },
  { id: "technology-media", name: "Technology & media", icon: Smartphone },
  { id: "holidays-religion", name: "Holidays & religion", icon: PartyPopper },
  { id: "society-law", name: "Society & law", icon: Landmark },
  { id: "deaf-culture-asl", name: "Deaf culture & ASL", icon: Hand },
  { id: "names-brands", name: "Names & brands", icon: BadgeCheck },
  { id: "other", name: "Other", icon: Ellipsis },
] as const satisfies readonly { id: string; name: string; icon: LucideIcon }[];
export type CategoryId = (typeof CATEGORIES)[number]["id"];
export type Category = (typeof CATEGORIES)[number];

const BY_ID = new Map<string, Category>(CATEGORIES.map((c) => [c.id, c])), TABLE = new Map(Object.entries(table));
export const categoryOf = (id?: string): Category | undefined => (id ? BY_ID.get(id) : undefined);
/** las categorías de una palabra, la principal primero; nunca vacío */
export function categoriesOf(gloss: string): Category[] {
  const c = (TABLE.get(gloss.toLowerCase().replace(/_/g, " ")) ?? []).flatMap((id) => BY_ID.get(id) ?? []);
  return c.length ? c : [BY_ID.get("other")!];
}

/** las preguntas, en el orden en que se muestran. Una sin seña en esta máquina no sale */
export const QUESTIONS = [
  { word: "who", meaning: "Which person", example: "Who is that?" },
  { word: "what", meaning: "Which thing", example: "What is your name?" },
  { word: "where", meaning: "In which place", example: "Where do you live?" },
  { word: "when", meaning: "At what time", example: "When is the party?" },
  { word: "why", meaning: "For what reason", example: "Why are you late?" },
  { word: "which", meaning: "One or the other", example: "Which one do you want?" },
  { word: "how", meaning: "In what way", example: "How do you spell it?" },
  // N06: en el video de Lifeprint, HOW MUCH con las dos manos es la misma seña que HOW MANY; se dice para que no parezca un error
  { word: "how many", meaning: "What number", example: "How many people are there?" },
  { word: "how much", meaning: "What amount or price. Same sign as HOW MANY.", example: "How much is it?" },
] as const;
const ORDER = new Map<string, number>(QUESTIONS.map((q, i) => [q.word, i]));

interface Word { glosa: string; variantes_de_glosa: string[] }
/** las palabras de una categoría, también las que la tienen como segunda o tercera: por abecedario, y las preguntas en su orden */
export function wordsIn<W extends Word>(id: CategoryId, words: readonly W[]): W[] {
  const own = words.filter((w) => categoriesOf(w.glosa).some((c) => c.id === id));
  return id === "question-words" ? own.sort((a, b) => (ORDER.get(a.glosa.toLowerCase()) ?? 99) - (ORDER.get(b.glosa.toLowerCase()) ?? 99)) : own;
}
/** cuántas palabras tiene cada categoría que no está vacía, en el orden de `CATEGORIES` */
export function countByCategory(words: readonly Word[]): { category: Category; n: number }[] {
  const n = new Map<string, number>();
  for (const w of words) for (const c of categoriesOf(w.glosa)) n.set(c.id, (n.get(c.id) ?? 0) + 1);
  return CATEGORIES.flatMap((category) => (n.has(category.id) ? [{ category, n: n.get(category.id)! }] : []));
}
/** busca en todas las palabras y en sus otros nombres: primero la que es igual, después las que empiezan así y al final las que lo contienen */
export function searchWords<W extends Word>(text: string, words: readonly W[]): W[] {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const rank = (s: string) => { const x = s.toLowerCase(); return x === q ? 0 : x.startsWith(q) ? 1 : x.includes(` ${q}`) ? 2 : x.includes(q) ? 3 : 9; };
  return words.map((w) => ({ w, r: Math.min(rank(w.glosa), ...w.variantes_de_glosa.map((v) => rank(v) + 0.5)) })).filter((x) => x.r < 9).sort((a, b) => a.r - b.r).map((x) => x.w);
}
