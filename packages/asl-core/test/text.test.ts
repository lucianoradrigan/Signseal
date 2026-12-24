import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { lexIndex, numberToWords, resolveText, tokenize } from "../src";
import { buildTimeline, FR, holdClip, keyframes, letterFrame, lerpFrame, nFrames } from "../src";

const LEX = [
  { sign_id: "S:thank", glosa: "thank you", variantes_de_glosa: ["THANK_YOU"] },
  { sign_id: "S:dog", glosa: "dog", variantes_de_glosa: ["DOG1", "dog"] },
  { sign_id: "S:look", glosa: "look at", variantes_de_glosa: [] },
  { sign_id: "S:look1", glosa: "look", variantes_de_glosa: [] },
  { sign_id: "S:two", glosa: "two", variantes_de_glosa: [] },
];

describe("resolución de texto (I2.2)", () => {
  it("tokeniza: minúsculas, sin puntuación, apóstrofos fuera", () => {
    expect(tokenize("Hello, my DOG! Don't-stop.")).toEqual(["hello", "my", "dog", "dont", "stop"]);
  });
  it("seña si está en el léxico (glosa o variante sin número), deletreo si no", () => {
    const c = resolveText("My dog!", LEX);
    expect(c.map((x) => x.kind)).toEqual(["spell", "sign"]);
    expect(c[0]).toMatchObject({ kind: "spell", letters: ["M", "Y"], reason: "not_in_lexicon" });
    expect(c[1]).toMatchObject({ kind: "sign", sign_id: "S:dog", gloss: "dog" });
  });
  it("frases de varias palabras por coincidencia voraz", () => {
    expect(resolveText("thank you, look at me; look", LEX).map((x) => (x.kind === "sign" ? x.sign_id : x.letters.join("")))).toEqual(["S:thank", "S:look", "ME", "S:look1"]);
  });
  it("J y Z marcadas como letras con movimiento", () => {
    const c = resolveText("jazz", LEX)[0];
    expect(c).toMatchObject({ kind: "spell", letters: ["J", "A", "Z", "Z"], moving: ["J", "Z", "Z"] });
  });
  it("números → palabras inglesas (seña si existe, si no deletreo, motivo number)", () => {
    expect(numberToWords(0)).toEqual(["zero"]);
    expect(numberToWords(42)).toEqual(["forty", "two"]);
    expect(numberToWords(1905)).toEqual(["one", "thousand", "nine", "hundred", "five"]);
    const c = resolveText("2 dogs 12", LEX);
    expect(c[0]).toMatchObject({ kind: "sign", sign_id: "S:two" });
    expect(c[1]).toMatchObject({ kind: "spell", letters: "DOGS".split(""), reason: "not_in_lexicon" });
    expect(c[2]).toMatchObject({ kind: "spell", letters: "TWELVE".split(""), reason: "number" });
  });
  it("una sola letra es la letra de Spelling, no la entrada del diccionario (I8, P-05)", () => {
    const lex = [{ sign_id: "LP:c", glosa: "c", variantes_de_glosa: ["c"] }, { sign_id: "LP:j", glosa: "J" }, { sign_id: "LP:me", glosa: "me", variantes_de_glosa: ["i", "me"] }, ...LEX];
    for (const q of ["c", " C! ", "i"]) expect(resolveText(q, lex), q).toEqual([{ kind: "spell", text: q.toLowerCase().replace(/[^a-z]/g, ""), letters: [q.toUpperCase().replace(/[^A-Z]/g, "")], reason: "not_in_lexicon", moving: [] }]);
    expect(resolveText("j", lex)[0]).toMatchObject({ kind: "spell", letters: ["J"], moving: ["J"] });
    // dentro de una frase, la letra también se deletrea; "I" es la variante de ME
    expect(resolveText("I look c", lex).map((x) => (x.kind === "sign" ? x.sign_id : x.letters.join("")))).toEqual(["LP:me", "S:look1", "C"]);
  });
  it("una palabra sin seña que mostrar se deletrea entera, aunque otra la tenga como variante (I8, P-21)", () => {
    const lex = [{ sign_id: "S:play", glosa: "play", variantes_de_glosa: ["game"] }, { sign_id: "S:good", glosa: "good" }, { sign_id: "LP:game", glosa: "game", variantes_de_glosa: ["match"], spell: true }, { sign_id: "LP:ga", glosa: "good afternoon", spell: true }];
    expect(resolveText("game", lex)).toEqual([{ kind: "spell", text: "game", letters: [..."GAME"], reason: "no_sign", moving: [] }]);
    expect(resolveText("good afternoon match", lex).map((x) => (x.kind === "sign" ? x.sign_id : `${x.letters.join("")} ${x.reason}`))).toEqual(["GOODAFTERNOON no_sign", "MATCH not_in_lexicon"]);
    expect(resolveText("play good", lex).map((x) => x.kind)).toEqual(["sign", "sign"]);
  });
  it("texto vacío o solo puntuación → nada", () => { expect(resolveText(" ?!. ", LEX)).toEqual([]); });
  it("léxico real del paquete: 'thank you' y variantes", () => {
    const p = "/mnt/datos/asl-datset/release/modelos-v1.0.1/datos/lexico.json";
    if (!fs.existsSync(p)) return;
    const idx = lexIndex(JSON.parse(fs.readFileSync(p, "utf8")).senas);
    const c = resolveText("Thank you, mother. I like pizza!", idx);
    expect(c.map((x) => x.kind === "sign" ? x.gloss : `#${x.letters.join("")}`)).toEqual(["thank you", "mother", "#I", "like", "pizza"]);
  });
});

describe("secuencias y keyframes (I2.2)", () => {
  const hand = Array.from({ length: 21 }, (_, j) => [0.5 + 0.01 * j, 0.8 - 0.02 * j, 0]);
  it("letterFrame: cuerpo neutro + mano en posición de deletreo con tamaño típico", () => {
    const f = letterFrame(hand);
    expect(f.length).toBe(FR);
    expect(Number.isNaN(f[0])).toBe(true);                    // mano izquierda ausente
    const w = [f[21 * 4], f[21 * 4 + 1]], m = [f[30 * 4], f[30 * 4 + 1]];
    expect(Math.hypot(m[0] - w[0], m[1] - w[1])).toBeCloseTo(0.14, 5);
    expect(Number.isNaN(f[(67 + 10) * 4])).toBe(false);        // cara presente
  });
  it("lerpFrame usa el lado presente si falta el otro", () => {
    const a = new Float32Array(FR).fill(NaN), b = new Float32Array(FR).fill(1);
    a[0] = 0; a[1] = 0;
    const o = lerpFrame(a, b, 0.25);
    expect(o[0]).toBeCloseTo(0.25); expect(o[4]).toBe(1);
  });
  it("buildTimeline: con `rest`, sube y baja en tramos aparte y los clips no pierden ningún frame", () => {
    const c1 = holdClip(letterFrame(hand), 10), c2 = holdClip(letterFrame(hand), 12);
    const { frames, segments } = buildTimeline([c1, c2], 8, { in: 5, out: 6 });
    expect(segments).toEqual([
      { start: 0, end: 5, clip: 0, transition: true }, { start: 5, end: 15, clip: 0, transition: false }, { start: 15, end: 23, clip: 1, transition: true },
      { start: 23, end: 35, clip: 1, transition: false }, { start: 35, end: 41, clip: 1, transition: true },
    ]);
    expect(nFrames(frames)).toBe(41);
    expect(frames.subarray(0, FR)).toEqual(c1.subarray(0, FR)); expect(frames.subarray(40 * FR)).toEqual(c2.subarray(11 * FR));
    expect(buildTimeline([], 8, { in: 5, out: 6 }).segments).toEqual([]);
  });
  it("buildTimeline: clips + transiciones de n frames", () => {
    const c1 = holdClip(letterFrame(hand), 10), c2 = holdClip(letterFrame(null), 5);
    const { frames, segments } = buildTimeline([c1, c2], 8);
    expect(nFrames(frames)).toBe(23);
    expect(segments.map((s) => [s.start, s.end, s.clip, s.transition])).toEqual([[0, 10, 0, false], [10, 18, 1, true], [18, 23, 1, false]]);
  });
  it("keyframes: 5/50/95 % del recorrido de las manos; quieto → 0, medio, fin", () => {
    expect(keyframes(holdClip(letterFrame(hand), 9))).toEqual([0, 4, 8]);
    const T = 21, f = new Float32Array(T * FR).fill(NaN);
    for (let t = 0; t < T; t++) { const x = t < 5 ? 0 : t > 15 ? 1 : (t - 5) / 10; f[(t * 132 + 21) * 4] = x; f[(t * 132 + 21) * 4 + 1] = 0; }
    const [s, m, e] = keyframes(f);
    expect(s).toBe(6); expect(m).toBe(10); expect(e).toBe(15);
  });
});
