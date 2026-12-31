import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type AslSentence, englishToAsl, RULES, splitSentences, translate } from "./englishToAsl";

const SIGNS = new Set("me you your we my he/she/it name son daughter hungry tired asl learn help want like water ice_cream past saturday go movie store tomorrow yesterday dog cat book books_x eat not thank_you run fast teacher work school deaf book".split(" ").map((x) => x.replace("_", " ")));
const find = (w: string) => (SIGNS.has(w) ? w : null);
const tr = (t: string) => englishToAsl(t, find), glosa = (s: AslSentence) => s.gloss.map((g) => g.label).join(" "), est = (s: AslSentence) => s.words.map((w) => `${w.text}:${w.status}`).join(" ");
/** ninguna palabra desaparece y ninguna queda sin explicación */
function entera(t: string, s: AslSentence) {
  expect(s.words.map((w) => w.text).join("").toLowerCase()).toBe(t.replace(/[’]/g, "'").replace(/[^\p{L}\p{N}']/gu, "").toLowerCase());
  for (const w of s.words) {
    expect(w.rules.every((r) => r in RULES)).toBe(true);
    if (w.status === "skipped" || w.status === "simplified") { expect(w.rules.length, `${w.text} sin regla`).toBeGreaterThan(0); expect(w.why).toBeTruthy(); }
    if (w.status === "missing" || w.status === "skipped") expect(w.gloss).toEqual([]);
    if (["signed", "changed", "moved", "spelled"].includes(w.status)) expect(w.gloss.length, `${w.text} sin seña`).toBeGreaterThan(0);
    for (const g of w.gloss) expect(s.gloss[g]).toBeDefined();
  }
}

describe("las seis oraciones del piloto", () => {
  it.each([
    ["My son is hungry.", "description", "MY SON HUNGRY", "My:signed son:signed is:simplified hungry:signed"],
    ["My name is Sara.", "name", "ME NAME S-A-R-A ME", "My:changed name:signed is:simplified Sara:spelled"],
    ["Are you learning ASL?", "yes-no", "YOU ASL LEARN YOU", "Are:changed you:signed learning:simplified ASL:moved"],
    ["Do you want help?", "yes-no", "YOU HELP WANT YOU", "Do:changed you:signed want:signed help:moved"],
    ["Last Saturday I went to the movies.", "time-first", "PAST SATURDAY I / ME GO MOVIE", "Last:changed Saturday:signed I:signed went:changed to:skipped the:skipped movies:simplified"],
    ["I'm going to the movies tomorrow.", "time-first", "TOMORROW I / ME GO MOVIE", "I:signed 'm:simplified going:simplified to:skipped the:skipped movies:simplified tomorrow:moved"],
  ])("%s", (t, pattern, g, e) => { const s = tr(t); entera(t, s); expect(s.pattern).toBe(pattern); expect(glosa(s)).toBe(g); expect(est(s)).toBe(e); });
  it("las preguntas llevan las cejas toda la oración y se sostienen; el tiempo y el tema, solo su tramo", () => {
    expect(tr("Do you want help?")).toMatchObject({ marks: [{ preset: "nmm_yes_no_question", from: 0, to: 3 }], hold: true });
    expect(tr("Last Saturday I went to the movies.")).toMatchObject({ marks: [{ preset: "nmm_topic", from: 0, to: 1 }], hold: false });
  });
  it("el YOU del final también es del “do”", () => { const s = tr("Do you want help?"); expect(s.words[0].gloss).toEqual([3]); expect(s.words[1].gloss).toEqual([0, 3]); });
});

describe("lo que no calza se muestra palabra por palabra", () => {
  it.each([
    ["The dog runs fast.", "The:skipped dog:signed runs:missing fast:signed"],
    ["I like ice cream.", "I:signed like:signed ice:signed cream:signed"],
    ["My dog ate the book.", "My:signed dog:signed ate:simplified the:skipped book:signed"],
    ["Where is my cat?", "Where:missing is:simplified my:signed cat:signed"],
    ["I do not want help.", "I:signed do:missing not:signed want:signed help:signed"],
    ["Do you want to go?", "Do:missing you:signed want:signed to:missing go:signed"],
    ["A cup of water", "A:skipped cup:missing of:missing water:signed"],
    ["She is tired.", "She:signed is:simplified tired:signed"],
    ["My son is tall.", "My:signed son:signed is:simplified tall:missing"],
    ["My uncle is hungry.", "My:signed uncle:missing is:simplified hungry:signed"],
    ["Is my son hungry?", "Is:simplified my:signed son:signed hungry:signed"],
    ["My son is hungry?", "My:signed son:signed is:simplified hungry:signed"],
    ["Do you want a spaceship?", "Do:missing you:signed want:signed a:skipped spaceship:missing"],
    ["Are you flying to Texas?", "Are:simplified you:signed flying:missing to:missing Texas:spelled"],
    ["Last night I went to the store.", "Last:missing night:missing I:signed went:simplified to:missing the:skipped store:signed"],
    ["Tomorrow I went to the store.", "Tomorrow:signed I:signed went:simplified to:missing the:skipped store:signed"],
    ["Yesterday I'm going to the store.", "Yesterday:signed I:signed 'm:simplified going:simplified to:missing the:skipped store:signed"],
    ["I went to the store.", "I:signed went:simplified to:missing the:skipped store:signed"],
    ["Tomorrow I go to the moon.", "Tomorrow:signed I:signed go:signed to:missing the:skipped moon:missing"],
    ["Thank you, Maria!", "Thank:signed you:signed Maria:spelled"],
    ["Xylophones", "Xylophones:missing"],
    ["I have 25 dogs", "I:signed have:missing 25:missing dogs:simplified"],
  ])("%s", (t, e) => { const s = tr(t); entera(t, s); expect(s.pattern).toBeNull(); expect(s.marks).toEqual([]); expect(est(s)).toBe(e); });
  it("si falta una seña de una forma conocida, tampoco se usa esa forma", () => {
    for (const t of ["My son is hungry.", "Are you learning ASL?", "Tomorrow I'm going to the movies.", "My name is Sara."]) { const s = englishToAsl(t, (w) => (["son", "asl", "go", "name"].includes(w) ? null : find(w))); expect(s.pattern).toBeNull(); expect(s.words.some((w) => w.status === "missing")).toBe(true); entera(t, s); }
  });
  it("sin diccionario nada se da por omitido salvo los artículos", () => { const s = englishToAsl("I went to the store of a friend", () => null); expect(s.words.filter((w) => w.status === "skipped").map((w) => w.text)).toEqual(["the", "a"]); });
});

describe("texto", () => {
  it("hasta 3 oraciones y 200 caracteres, y avisa", () => {
    expect(splitSentences("One. Two! Three? Four.")).toEqual({ list: ["One.", "Two!", "Three?"], cut: true });
    expect(splitSentences("x".repeat(250)).cut).toBe(true); expect(splitSentences("  ...  ")).toEqual({ list: [], cut: false });
    expect(translate("My son is hungry. Do you want help?", find).sentences.map((s) => s.pattern)).toEqual(["description", "yes-no"]);
  });
  it("apóstrofo curvo", () => { expect(est(tr("I’m tired."))).toBe("I:signed 'm:simplified tired:signed"); });
  it("cada regla es una fila de la tabla, con su mismo “por confirmar”", () => {
    const filas = Object.fromEntries(readFileSync(new URL("../../../../docs/GRAMATICA_ASL.md", import.meta.url), "utf8").split("\n").filter((l) => /^\| G\d\d /.test(l)).map((l) => { const c = l.split("|").map((x) => x.trim()); return [c[1], c]; }));
    for (const [r, { ok }] of Object.entries(RULES)) { expect(filas[r], r).toBeDefined(); expect(filas[r][4], `${r} sin fuente`).toMatch(/L|`/); expect(/^No/.test(filas[r][6]), r).toBe(ok); }
  });
});
