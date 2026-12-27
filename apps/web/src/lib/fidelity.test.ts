import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import flags from "./avatarFlags.json";
import tabla from "./fidelity.json";
import { fidelityOf, type FidelityTable, notShown } from "./fidelity";

const docs = path.resolve(import.meta.dirname, "../../../../docs/audit");
const ESTADOS = ["ROJA", "AMARILLA", "VERDE", "VALIDADA"], FUERA = ["DELETREADA", "TITULO"];
const T: FidelityTable = { letters: { B: "ROJA", A: "VERDE" }, signs: { "LP:clouds": "ROJA", "LP:cat": "AMARILLA", "LP:hello": "VERDE", "LP:dog": "VALIDADA", "LP:x": "roja" } };
const sign = (id?: string) => ({ kind: "sign" as const, label: "x", id });

describe("fidelidad de lo que muestra el avatar (H5)", () => {
  it("una ROJA avisa siempre, también si es de video (LP:) o si tiene clip limpio", () => {
    for (const clean of [true, false]) {
      expect(fidelityOf(sign("LP:clouds"), clean, false, T)).toBe("low");
      expect(fidelityOf({ kind: "letter", label: "b" }, clean, false, T)).toBe("low");
    }
  });
  it("sin revisar no es lo mismo que baja fidelidad", () => {
    expect(fidelityOf(sign("LP:nunca-medida"), false, false, T)).toBe("unreviewed");
    expect(fidelityOf(sign("LP:cat"), false, false, T)).toBe("unreviewed");
    expect(fidelityOf(sign("LP:hello"), false, false, T)).toBe("reviewed");
    expect(fidelityOf(sign("LP:dog"), false, false, T)).toBe("reviewed");
  });
  it("un estado mal escrito avisa en vez de ocultar el problema", () => expect(fidelityOf(sign("LP:x"), false, false, T)).toBe("low"));
  it("la lista de I3 vale para el solver en vivo, no para un clip horneado", () => {
    expect(fidelityOf(sign(flags.signs[0]), false, false, T)).toBe("low");
    expect(fidelityOf(sign(flags.signs[0]), true, false, T)).toBe("unreviewed");
  });
  it("la versión nueva de una letra tiene su propio estado; sin el manifiesto vuelve el de antes (I8)", () => {
    const t: FidelityTable = { letters: { B: "ROJA", D: "ROJA" }, letters_i8: { B: "AMARILLA" }, signs: {} }, b = { kind: "letter" as const, label: "b" };
    expect(fidelityOf(b, true, true, t)).toBe("unreviewed");
    expect(fidelityOf(b, true, false, t)).toBe("low");
    expect(fidelityOf({ kind: "letter", label: "d" }, true, true, t)).toBe("unreviewed");   // versión nueva sin medir: no hereda el estado de otra animación
  });
  it("lo mismo con una palabra: cada versión tiene su estado (T10)", () => {
    const t: FidelityTable = { letters: {}, signs: { "LP:deposit": "ROJA", "LP:cat": "ROJA" }, signs_i8: { "LP:deposit": "AMARILLA" } };
    expect([fidelityOf(sign("LP:deposit"), false, true, t), fidelityOf(sign("LP:deposit"), false, false, t), fidelityOf(sign("LP:cat"), false, true, t)]).toEqual(["unreviewed", "low", "unreviewed"]);
  });
  it("una palabra deletreada o un título no se muestran; cada versión por separado (P-21)", () => {
    const t: FidelityTable = { letters: {}, signs: { "LP:wow": "DELETREADA", "LP:tips": "TITULO", "LP:clean": "DELETREADA", "LP:cat": "ROJA" }, signs_i8: { "LP:clean": "AMARILLA" } };
    expect(["LP:wow", "LP:tips", "LP:clean", "LP:cat", "LP:otra"].map((id) => notShown(id, false, t))).toEqual(["spelled", "title", "spelled", null, null]);
    expect(notShown("LP:clean", true, t)).toBeNull();
    expect(fidelityOf(sign("LP:wow"), false, false, t)).toBe("low");                    // si alguien la mostrara, avisaría
  });
  it("un intento propio (sin id) no es una referencia: sin aviso", () => expect(fidelityOf(sign(undefined), false, false, T)).toBeNull());
});

describe("fidelity.json", () => {
  const inv = JSON.parse(readFileSync(path.join(docs, "inventario_visible.json"), "utf8")) as { palabras: { glosa: string; id: string; fuente: string }[] };
  // id del clip que se reproduce: el del video si lo hay, si no el del diccionario. BEFORE usa el video de PAST
  const ids = new Set(inv.palabras.map((p) => (/^(lifeprint|lhts|aasd|deafining)$/.test(p.fuente) ? (p.glosa === "before" ? "LP:past" : `LP:${p.glosa}`) : p.id)));
  const letras = Object.entries(tabla.letters as Record<string, string>), nuevas = Object.entries((tabla as FidelityTable).letters_i8 ?? {}), senas = Object.entries(tabla.signs as Record<string, string>), senasI8 = Object.entries((tabla as FidelityTable).signs_i8 ?? {});
  it("estados válidos y claves que existen", () => {
    for (const [k, e] of [...letras, ...nuevas]) { expect(k).toMatch(/^[A-Z]$/); expect(ESTADOS).toContain(e); }
    for (const [k, e] of [...senas, ...senasI8]) { expect([...ESTADOS, ...FUERA]).toContain(e); expect(ids.has(k) || k.startsWith("ASLLEX:"), k).toBe(true); }
  });
  it("cada letra y cada palabra visible tiene estado (puerta de la Fase 2)", () => {
    expect(letras.map(([k]) => k).sort().join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    expect([...ids].filter((k) => !(k in tabla.signs) && !(k in ((tabla as FidelityTable).signs_i8 ?? {})))).toEqual([]);
    // toda versión nueva reemplaza a una que también tiene estado, salvo las palabras que antes se deletreaban (T10; HOW MANY y HOW MUCH, N06; los números de N07) y WHO, que era una plantilla con otro id
    const u = "one two three four five six seven eight nine".split(" "), numeros = ["zero", "one thousand", "one million", "eighty", ..."fifty sixty".split(" "), ..."thirty forty fifty sixty seventy eighty ninety".split(" ").flatMap((t) => u.map((x) => `${t} ${x}`))].filter((x) => x !== "fifty five");
    expect(numeros).toHaveLength(68);
    expect(senasI8.map(([k]) => k).filter((k) => !(k in tabla.signs)).sort()).toEqual(["how many", "how much", "thank you", "who", ...numeros].map((x) => `LP:${x}`).sort()); expect(tabla.signs).toHaveProperty(["ASLLEX:C_01_041"], "ROJA");
  });
  it("estados, tabla y avisos salen de las medidas guardadas", () => {
    expect(() => execFileSync("node", [path.resolve(docs, "../../tools/audit/estados.mjs"), "--comprobar"], { stdio: "pipe" })).not.toThrow();
  });
  it("mismos totales que la tabla de FIDELIDAD.md", () => {
    const md = readFileSync(path.join(docs, "FIDELIDAD.md"), "utf8");
    for (const [fila, xs] of [["Letras", Object.entries({ ...tabla.letters, ...(tabla as FidelityTable).letters_i8 })], ["Palabras", Object.entries({ ...tabla.signs, ...(tabla as FidelityTable).signs_i8 }).filter(([k]) => ids.has(k))]] as const) {
      const c = md.match(new RegExp(`^\\| ${fila} \\|(.+)\\|$`, "m"))![1].split("|").map((x) => Number(x.replace(/[\s\u202f\u00a0]/g, "").replace("—", "0")));
      const de = (e: string) => xs.filter(([, v]) => v === e).length;
      expect(c.slice(2), fila).toEqual([...ESTADOS, "DELETREADA"].map(de));       // total | sin medir | ROJA | AMARILLA | VERDE | VALIDADA | deletreadas
      expect(c[0], `${fila}: la suma da el total`).toBe(c.slice(1).reduce((a, b) => a + b, 0)); expect(c[0]).toBe(xs.length - de("TITULO"));
    }
  });
});
