import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import flags from "./avatarFlags.json";
import tabla from "./fidelity.json";
import { fidelityOf, type FidelityTable } from "./fidelity";

const docs = path.resolve(import.meta.dirname, "../../../../docs/audit");
const ESTADOS = ["ROJA", "AMARILLA", "VERDE", "VALIDADA"];
const T: FidelityTable = { letters: { B: "ROJA", A: "VERDE" }, signs: { "LP:clouds": "ROJA", "LP:cat": "AMARILLA", "LP:hello": "VERDE", "LP:dog": "VALIDADA", "LP:x": "roja" } };
const sign = (id?: string) => ({ kind: "sign" as const, label: "x", id });

describe("fidelidad de lo que muestra el avatar (H5)", () => {
  it("una ROJA avisa siempre, también si es de video (LP:) o si tiene clip limpio", () => {
    for (const clean of [true, false]) {
      expect(fidelityOf(sign("LP:clouds"), clean, T)).toBe("low");
      expect(fidelityOf({ kind: "letter", label: "b" }, clean, T)).toBe("low");
    }
  });
  it("sin revisar no es lo mismo que baja fidelidad", () => {
    expect(fidelityOf(sign("LP:nunca-medida"), false, T)).toBe("unreviewed");
    expect(fidelityOf(sign("LP:cat"), false, T)).toBe("unreviewed");
    expect(fidelityOf(sign("LP:hello"), false, T)).toBe("reviewed");
    expect(fidelityOf(sign("LP:dog"), false, T)).toBe("reviewed");
  });
  it("un estado mal escrito avisa en vez de ocultar el problema", () => expect(fidelityOf(sign("LP:x"), false, T)).toBe("low"));
  it("la lista de I3 vale para el solver en vivo, no para un clip horneado", () => {
    expect(fidelityOf(sign(flags.signs[0]), false, T)).toBe("low");
    expect(fidelityOf(sign(flags.signs[0]), true, T)).toBe("unreviewed");
  });
  it("un intento propio (sin id) no es una referencia: sin aviso", () => expect(fidelityOf(sign(undefined), false, T)).toBeNull());
});

describe("fidelity.json", () => {
  const letras = Object.entries(tabla.letters as Record<string, string>), senas = Object.entries(tabla.signs as Record<string, string>);
  it("estados válidos y claves que existen", () => {
    const inv = JSON.parse(readFileSync(path.join(docs, "inventario_visible.json"), "utf8")) as { palabras: { glosa: string; id: string; fuente: string }[] };
    // id del clip que se reproduce: el del video si lo hay, si no el del diccionario. BEFORE usa el video de PAST
    const ids = new Set(inv.palabras.map((p) => (/^(lifeprint|lhts)$/.test(p.fuente) ? `LP:${p.glosa}` : p.id)));
    for (const [k, e] of letras) { expect(k).toMatch(/^[A-Z]$/); expect(ESTADOS).toContain(e); }
    for (const [k, e] of senas) { expect(ESTADOS).toContain(e); expect(ids.has(k) || (k.startsWith("ASLLEX:") || k === "LP:past"), k).toBe(true); }
  });
  it("mismos totales que la tabla de FIDELIDAD.md", () => {
    const md = readFileSync(path.join(docs, "FIDELIDAD.md"), "utf8");
    for (const [fila, xs] of [["Letras", letras], ["Palabras", senas.filter(([k]) => k.startsWith("LP:"))]] as const) {
      const c = md.match(new RegExp(`^\\| ${fila} \\|(.+)\\|$`, "m"))![1].split("|").map((x) => Number(x.replace(/[\s\u202f\u00a0]/g, "").replace("—", "0")));
      expect(c.slice(2), fila).toEqual(ESTADOS.map((e) => xs.filter(([, v]) => v === e).length));       // total | sin medir | ROJA | AMARILLA | VERDE | VALIDADA
    }
  });
});
