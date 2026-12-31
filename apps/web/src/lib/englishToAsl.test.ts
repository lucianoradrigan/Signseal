import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buscador, fallos, leer, sinPerder } from "../../audit/gramatica";
import { type AslSentence, englishToAsl, RULES, splitSentences, translate } from "./englishToAsl";

const find = buscador(), tr = (t: string) => englishToAsl(t, find), glosa = (s: AslSentence) => s.gloss.map((g) => g.label).join(" "), est = (s: AslSentence) => s.words.map((w) => `${w.text}:${w.states.join("+")}`).join(" ");

describe("las seis oraciones del piloto", () => {
  it.each([
    ["My son is hungry.", "description", "MY SON HUNGRY", "My:signed son:signed is:simplified hungry:signed"],
    ["My name is Sara.", "name", "ME NAME S-A-R-A ME", "My:replaced name:signed is:simplified Sara:spelled"],
    ["Are you learning ASL?", "yes-no", "YOU ASL LEARN YOU", "Are:face you:signed learning:simplified ASL:signed+moved"],
    ["Do you want help?", "yes-no", "YOU HELP WANT YOU", "Do:face you:signed want:signed help:signed+moved"],
    ["Last Saturday I went to the movies.", "time-first", "PAST SATURDAY I / ME GO MOVIE", "Last:replaced Saturday:signed I:signed went:changed to:inside the:skipped movies:simplified"],
    ["I'm going to the movies tomorrow.", "time-first", "TOMORROW I / ME GO MOVIE", "I:signed 'm:simplified going:simplified to:inside the:skipped movies:simplified tomorrow:signed+moved"],
  ])("%s", (t, pattern, g, e) => { const s = tr(t); expect(sinPerder(t, s)).toEqual([]); expect(s.pattern).toBe(pattern); expect(glosa(s)).toBe(g); expect(est(s)).toBe(e); });
  it("las preguntas llevan la cara toda la oración y se sostienen; el tiempo y el tema, solo su tramo", () => {
    expect(tr("Do you want help?")).toMatchObject({ marks: [{ preset: "nmm_yes_no_question", from: 0, to: 3 }], hold: true });
    expect(tr("Last Saturday I went to the movies.")).toMatchObject({ marks: [{ preset: "nmm_topic", from: 0, to: 1 }], hold: false });
    expect(tr("My son is hungry.").marks).toEqual([{ preset: "nmm_topic", from: 0, to: 1 }]);
  });
  it("el YOU del final también es del “do”", () => { const s = tr("Do you want help?"); expect(s.words[0].gloss).toEqual([3]); expect(s.words[1].gloss).toEqual([0, 3]); });
});

describe("banco de trabajo", () => {
  const casos = leer("trabajo.json");
  it("tiene al menos 140 oraciones y siete por categoría", () => { expect(casos.length).toBeGreaterThanOrEqual(140); for (let k = 1; k <= 16; k++) expect(casos.filter((c) => c.cats.includes(k)).length, `categoría ${k}`).toBeGreaterThanOrEqual(7); });
  it.each(casos.map((c) => [c.id, c.text, c] as const))("%s %s", (_, __, c) => expect(fallos(c, find)).toEqual([]));
});

describe("mensajes", () => {
  it("ninguna palabra se pierde, ni sin diccionario", () => { for (const { text } of leer("trabajo.json")) { const s = englishToAsl(text, () => null); expect(sinPerder(text, s), text).toEqual([]); for (const w of s.words) if (w.states.includes("missing")) expect(w.states).not.toContain("skipped"); } });
  it("una frase corta, en inglés; y no dice que algo va en la cara si la cara no hace nada", () => {
    for (const { text } of leer("trabajo.json")) { const s = tr(text); for (const w of s.words) { if (w.tip) expect(w.tip.length, w.tip).toBeLessThanOrEqual(230); if (/goes in the face/.test(w.tip ?? "")) expect(s.marks.some((m) => m.preset === "nmm_yes_no_question"), text).toBe(true); } }
  });
  it("las guías de la oración entera", () => {
    const k = (t: string) => tr(t).guides.map((g) => g.kind);
    expect(tr("Do you want help").guides).toEqual([{ kind: "question", text: expect.stringContaining("looks like a question"), try: "Do you want help?" }]);
    expect(k("I bought milk and bread and cheese and apples and bananas at the store because my mom asked.")).toEqual(expect.arrayContaining(["long", "order"]));
    expect(k("I like the light.")).toContain("sense"); expect(k("My son is hungry.")).toEqual([]);
    const s = tr("I am tired and I want to sleep."); expect(s.guides.find((g) => g.kind === "order")?.try).toBe("I am tired. I want to sleep.");
  });
  it("lo que se sugiere calza con una regla y no pierde palabras", () => { for (const { text } of leer("trabajo.json")) for (const g of tr(text).guides) if (g.try) { for (const x of splitSentences(g.try).list) expect(tr(x).pattern, x).not.toBeNull(); expect(g.try.toLowerCase().replace(/[^a-z']/g, "")).toBe(text.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z' ]/g, "").replace(g.kind === "order" ? /\band\b/ : /$^/, "").replace(/ /g, "")); } });
});

describe("texto", () => {
  it("hasta 3 oraciones y 200 caracteres, y avisa", () => {
    expect(splitSentences("One. Two! Three? Four.")).toEqual({ list: ["One.", "Two!", "Three?"], cut: true });
    expect(splitSentences("x".repeat(250)).cut).toBe(true); expect(splitSentences("  ...  ")).toEqual({ list: [], cut: false }); expect(splitSentences("Dr. Lee is here.").list).toEqual(["Dr Lee is here."]);
    expect(translate("My son is hungry. Do you want help?", find).sentences.map((s) => s.pattern)).toEqual(["description", "yes-no"]);
  });
  it("la vocal del diccionario no se confunde: “I'll” no es ILL, “we'll” no es WELL y “saw” no es CUT", () => { expect(glosa(tr("I'll help you."))).toBe("I / ME FUTURE HELP YOU"); expect(glosa(tr("I saw a dog."))).toBe("I / ME SEE DOG"); });
  it("cada regla es una fila de la tabla, con fuente y su mismo “por confirmar”", () => {
    const filas = Object.fromEntries(readFileSync(new URL("../../../../docs/GRAMATICA_ASL.md", import.meta.url), "utf8").split("\n").filter((l) => /^\| G\d\d /.test(l)).map((l) => { const c = l.split("|").map((x) => x.trim()); return [c[1], c]; }));
    for (const [r, { ok, src, more }] of Object.entries(RULES)) { expect(filas[r], r).toBeDefined(); expect(filas[r][4], `${r} sin fuente`).toMatch(/L|S|H|`/); expect(/^No/.test(filas[r][6]), r).toBe(ok); expect(src).toMatch(/^https:\/\//); expect(more.length).toBeGreaterThan(20); }
  });
  it("una regla sin “por confirmar” tiene dos autores distintos", () => {
    for (const l of readFileSync(new URL("../../../../docs/GRAMATICA_ASL.md", import.meta.url), "utf8").split("\n").filter((x) => /^\| G\d\d /.test(x))) {
      const c = l.split("|").map((x) => x.trim()); if (!/^No/.test(c[6])) continue;
      const autores = [/\bL\w*\d*\b/.test(c[4].replace(/`[^`]*`/g, "").replace(/\(https[^)]*\)/g, "")), /\bS \d/.test(c[4]), /\bH\d+/.test(c[4]), /`[\w-]{11}`/.test(c[4]), /\bF\b/.test(c[4])].filter(Boolean).length; expect(autores, c[1]).toBeGreaterThanOrEqual(2);
    }
  });
});

/** la secuencia exacta: el banco solo mira estados y caras */
describe("la secuencia de señas", () => {
  it.each([
    ["Where do you live?", "WHERE YOU LIVE"], ["I will help you tomorrow.", "TOMORROW I / ME FUTURE HELP YOU"], ["I need a new bed.", "I / ME NEED NEW B-E-D"], ["I am a bit tired.", "I / ME B-I-T TIRED"],
    ["I've never seen that.", "I / ME NEVER SEE THAT"], ["I have lived here for ten years.", "I / ME LIVE HERE UP TO NOW TEN YEAR"], ["I studied for two hours.", "I / ME STUDY FOR TWO HOUR"], ["Has the bus never left?", "BUS NEVER LEAVE"],
    ["How long have you lived here?", "YOU LIVE HERE HOW LONG (TIME)"], ["This morning I ate.", "THIS MORNING I / ME EAT"], ["This evening I work.", "TONIGHT I / ME WORK"], ["Could you help me?", "YOU CAN HELP I / ME"], ["Could I have some water?", "I / ME CAN HAVE SOME WATER"], ["He could be sick.", "HE/SHE/IT C-O-U-L-D SICK"], ["It could rain.", "C-O-U-L-D RAIN"],
    ["I couldn't sleep.", "I / ME CAN'T SLEEP"], ["Would you help me?", "YOU HELP I / ME"], ["I wouldn't go.", "I / ME WON'T GO"], ["It won't rain.", "W-O-N-T RAIN"], ["I won't forget.", "I / ME W-O-N-T FORGET"], ["Here is your book.", "H-E-R-E YOUR BOOK"],
    ["Turn left at the light.", "T-U-R-N L-E-F-T L-I-G-H-T"], ["Is she five?", "HE/SHE/IT OLD FIVE"], ["You must be tired.", "YOU M-U-S-T TIRED"], ["You must not smoke here.", "YOU M-U-S-T NOT S-M-O-K-E HERE"],
    ["I've got to go.", "I / ME NEED GO"], ["Has the bus left?", "BUS FINISH LEAVE"], ["I wasn't hungry.", "I / ME PAST NOT HUNGRY"], ["The food was eaten by the dog.", "FOOD PAST EAT B-Y DOG"],
    ["I'm hungry, do you want pizza?", "I / ME HUNGRY YOU WANT PIZZA YOU"], ["Can you help me, I'm lost.", "YOU CAN HELP I / ME I / ME LOST"], ["If it rains, do you want to stay home?", "IF RAIN YOU WANT STAY HOME"],
    ["My train leaves at 8.", "MY TRAIN LEAVE EIGHT"], ["Is the party on Friday or Saturday?", "PARTY FRIDAY O-R SATURDAY"], ["We're about to leave.", "WE A-B-O-U-T LEAVE"],
    ["Can you and your sister come to dinner?", "YOU YOUR SISTER CAN COME DINNER"], ["My train was two hours late.", "PAST MY TRAIN TWO HOUR LATE"], ["There was a storm, so school is closed tomorrow.", "PAST HAVE STORM TOMORROW SCHOOL C-L-O-S-E-D"], ["I was sick, so I will see you tomorrow.", "I / ME PAST SICK TOMORROW I / ME FUTURE SEE YOU"], ["When will you and your wife visit us?", "YOU YOUR WIFE FUTURE VISIT WE WHEN"], ["I'll see you the day after tomorrow.", "DAY A-F-T-E-R TOMORROW I / ME FUTURE SEE YOU"],
  ])("%s", (text, gloss) => { expect(englishToAsl(text, find).gloss.map((g) => g.label).join(" ")).toBe(gloss); });
});
