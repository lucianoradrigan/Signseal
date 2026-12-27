/** N05 (§4.2): ninguna palabra visible sin categoría, ninguna categoría casi vacía y "Other" para casi nada. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CATEGORIES, categoriesOf, categoryOf, countByCategory, QUESTIONS, searchWords, wordsIn } from "./categories";
import table from "./categories.json";
import fidelity from "./fidelity.json";
import { loadLifeprint, WH, withLifeprint } from "./lifeprint";
import type { Sign } from "./signs";

const T: Record<string, string[]> = table, w = (glosa: string, variantes_de_glosa = [glosa]) => ({ glosa, variantes_de_glosa });
/** las reglas de §4.2, sobre las palabras que se ven */
function rules(words: string[]) {
  expect(words.filter((x) => !T[x]), "sin categoría").toEqual([]);
  const main = words.map((x) => categoriesOf(x)[0].id), n = (id: string) => main.filter((x) => x === id).length;
  // "Other" vacía no se muestra; con pocas palabras, tampoco es un defecto: solo se limita por arriba
  for (const c of CATEGORIES) if (c.id !== "question-words" && c.id !== "other") expect(n(c.id), c.name).toBeGreaterThanOrEqual(5);
  expect(n("other") / words.length).toBeLessThanOrEqual(0.03);
}

describe("categorías de Words (D-PN-16)", () => {
  it("el orden es el de §4.2; ids y nombres no se repiten", () => {
    expect(CATEGORIES.map((c) => c.name).join(" · ")).toBe("Question words · Greetings & basics · People & family · Feelings · Time & calendar · Numbers & money · Colors & shapes · Food & drink · Home & objects · Clothing & looks · Body & health · Actions · Describing · School & learning · Work & jobs · Places & travel · Animals · Nature & weather · Sports & hobbies · Technology & media · Holidays & religion · Society & law · Deaf culture & ASL · Names & brands · Other");
    expect(new Set(CATEGORIES.map((c) => c.id)).size).toBe(CATEGORIES.length); expect(categoryOf("food-drink")!.name).toBe("Food & drink"); expect(categoryOf("nope")).toBeUndefined();
  });
  it("cada palabra tiene de una a tres categorías que existen, sin repetir", () => {
    for (const [k, c] of Object.entries(T)) { expect(k).toBe(k.toLowerCase()); expect(c.length, k).toBeGreaterThan(0); expect(c.length, k).toBeLessThanOrEqual(3); expect(new Set(c).size, k).toBe(c.length); for (const x of c) expect(categoryOf(x), `${k}: ${x}`).toBeDefined(); }
  });
  it("toda palabra con video registrada cumple las reglas (sin archivos privados)", () => {
    const now: Record<string, string> = { ...fidelity.signs, ...fidelity.signs_i8 };
    const words = Object.entries(now).filter(([k, v]) => k.startsWith("LP:") && v !== "TITULO").map(([k]) => k.slice(3));
    expect(words.length).toBeGreaterThan(1900); rules(words);
  });
  it("la regla nota una palabra nueva; la página la pone en Other", () => {
    expect(() => rules([...Object.keys(T), "zznueva"])).toThrow(); expect(categoriesOf("zznueva").map((c) => c.id)).toEqual(["other"]);
    expect(categoriesOf("Good_Morning")[0].id).toBe("greetings-basics");
    expect(countByCategory([w("zznueva"), w("apple")]).map((x) => [x.category.id, x.n])).toEqual([["food-drink", 1], ["names-brands", 1], ["other", 1]]);
  });
  it("dos sentidos: vale el del video", () => {
    for (const [word, id] of [["fall", "nature-weather"], ["orange", "colors-shapes"], ["watch", "clothing-looks"], ["wave", "nature-weather"], ["second", "time-calendar"], ["cast", "body-health"], ["bat", "animals"]]) expect(categoriesOf(word)[0].id, word).toBe(id);
  });
  it("las preguntas son las siete WH, HOW MANY y HOW MUCH (N06), en su orden", () => {
    const all = QUESTIONS.map((q) => q.word as string); expect(all).toEqual(["who", "what", "where", "when", "why", "which", "how", "how many", "how much"]); expect(new Set(all.slice(0, 7))).toEqual(WH);
    expect(Object.keys(T).filter((k) => T[k].includes("question-words")).sort()).toEqual([...all].sort()); for (const x of all) expect(T[x][0], x).toBe("question-words");
    expect(wordsIn("question-words", ["how much", "how", "what", "apple", "which", "who", "how many"].map((x) => w(x))).map((x) => x.glosa)).toEqual(["who", "what", "which", "how", "how many", "how much"]);
  });
  it("la búsqueda mira en todas: primero la igual, después las que empiezan así", () => {
    const words = [w("a good day"), w("again"), w("good"), w("good night"), w("feelgood"), w("nice", ["nice", "good"])];
    expect(searchWords(" Good ", words).map((x) => x.glosa)).toEqual(["good", "nice", "good night", "a good day", "feelgood"]);
    expect(searchWords("  ", words)).toEqual([]); expect(searchWords("zz", words)).toEqual([]);
  });
});

const PUB = path.resolve(import.meta.dirname, "../../public"), REL = process.env.SIGNSEAL_MODELS_DIR ?? "/mnt/datos/asl-datset/release/modelos-v1.0.1", LEX = path.join(REL, "datos/lexico.json");
describe.skipIf(!existsSync(LEX))("con el diccionario de verdad", () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const signs = () => (JSON.parse(readFileSync(LEX, "utf8")) as { senas: Sign[] }).senas;
  it.skipIf(!existsSync(path.join(PUB, "avatars/private/lhts/index.json")))("todas las palabras que se ven en esta máquina cumplen las reglas", async () => {
    vi.stubGlobal("fetch", async (u: string) => { const f = path.join(PUB, u); return existsSync(f) ? new Response(readFileSync(f), { headers: { "content-type": "application/json" } }) : new Response(null, { status: 404 }); });
    const all = withLifeprint(signs(), await loadLifeprint()).all; expect(all.length).toBeGreaterThan(1900); rules(all.map((s) => s.glosa.toLowerCase().replace(/_/g, " ")));
  });
  it("sin los videos, las 205 del diccionario tienen categoría", () => { expect(signs().filter((s) => categoriesOf(s.glosa)[0].id === "other").map((s) => s.glosa)).toEqual([]); });
});
