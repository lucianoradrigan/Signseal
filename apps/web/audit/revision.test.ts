import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error: programa de línea de comandos, sin tipos
import { porPoco, senales } from "../../../tools/audit/revision.mjs";

describe("comprobación independiente de las 60 (D-I8-57)", () => {
  const av = { mp_error: 0.15, mp_deteccion: 1, contacto_cara: null, contacto_manos: null, amplitud: 1, temblor: 0.02, temblor_video: 0.02 }, f = (mas = {}, video = 1) => ({ mp_video: video, woman: av, man: { ...av, ...mas } });
  const falla = (x: unknown, j = 0) => Object.entries(senales(x, j)).filter(([, v]) => v === false).map(([k]) => k);
  it("manda el peor avatar y cada señal tiene su límite", () => {
    expect(falla(f())).toEqual([]);
    expect(falla(f({ mp_error: 0.23 }))).toEqual(["mediapipe"]); expect(falla(f({ mp_error: 0.22 }))).toEqual([]);
    expect(falla(f({ mp_deteccion: 6 / 9 }))).toEqual(["deteccion"]); expect(falla(f({ mp_deteccion: 7 / 9 }))).toEqual([]); expect(falla(f({ mp_deteccion: 0 }, 1 / 9))).toEqual(["deteccion"]);
    expect(falla(f({ contacto_manos: 0.03 }))).toEqual(["contactos"]); expect(falla(f({ amplitud: 0.8 }))).toEqual(["amplitud"]); expect(falla(f({ temblor: 0.05 }))).toEqual(["temblor"]);
    expect(falla(f(), 1)).toEqual([]); expect(falla(f(), 2)).toEqual(["imagen"]);
  });
  it("lo que no se puede medir no cuenta como falla y se sabe cuál es", () => {
    const x = senales({ mp_video: 0.5, woman: { ...av, mp_error: null, amplitud: null }, man: { ...av, mp_error: null, amplitud: null } }, 0); expect([x.mediapipe, x.amplitud, x.contactos]).toEqual([null, null, null]);
  });
});
describe('"por poco" (D-I8-56)', () => {
  it.each([["recorrido 1.00 → 1.09 (W)", true], ["recorrido 1.00 → 1.12 (W)", false], ["recorrido 0.976 → 0.9 (M); los dedos se atraviesan -0.02 → 0.07", true], ["los dedos se atraviesan 0.10 → 0.21", false], ["temblor 0.02 → 0.059 (M)", true], ["la mano salta 0.03 → 0.17 m en un cuadro (W)", false], ["el codo salta 0.03 → 0.17 m en un cuadro (W)", true],
    ["la mano se mueve 0.31 m en un cuadro (W)", false], ["la mano se hunde en el cuerpo en más cuadros: 0.10 → 0.19 (M)", true], ["fallan las mismas y la forma no mejora un 20 %", false], ["deja de pasar: palma (W); recorrido 1.00 → 1.06 (W)", false], ["a la vista: el puño se abre", false], [undefined, false]])("%s → %s", (m, ok) => expect(porPoco(m)).toBe(ok));
});
describe("lista de revisión (P-22 a P-24)", () => {
  const json = (f: string) => JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../../docs/audit", f), "utf8"));
  const L = json("revision_p22.json") as { palabras: { orden: number; grupo: string; glosa: string; estado: string }[]; regla_aparte: { palabras: string[]; ROJA: number; AMARILLA: number; DELETREADA: number } };
  const lotes = (json("lotes.json") as { lotes: { regla?: string; palabras: { glosa: string; resultado: string; desde?: string }[] }[] }).lotes;
  it("va en el orden pedido, sin repetir, con las 60 completas", () => {
    expect([...new Set(L.palabras.map((p) => p.grupo))]).toEqual(["fallan sin contar MediaPipe", "cambió de tramo de video", "60 al azar", "más comunes", "por poco"]);
    const G = L.palabras.map((p) => p.glosa); expect(new Set(G).size).toBe(G.length); expect(L.palabras.map((p) => p.orden)).toEqual(G.map((_, i) => i + 1));
    const c60 = json("comprobacion_60.json").palabras as { glosa: string }[]; expect(c60).toHaveLength(60); expect(c60.filter((p) => !G.includes(p.glosa))).toEqual([]);
  });
  it("empieza por las 25 de las 60 que fallan sin contar MediaPipe (P-32)", () => {
    const c = (json("comprobacion_60.json").palabras as { glosa: string; falla: string[] }[]).filter((p) => p.falla.some((k) => k !== "mediapipe" && k !== "deteccion")).map((p) => p.glosa); expect(c).toHaveLength(25); expect(new Set(L.palabras.slice(0, 25).map((p) => p.glosa))).toEqual(new Set(c));
  });
  it('las "por poco" siguen ROJA', () => { const p = L.palabras.filter((x) => x.grupo === "por poco"); expect(p.length).toBeGreaterThan(0); expect(p.filter((x) => x.estado !== "ROJA")).toEqual([]); });
  it("la regla aparte cuenta solo los clips que estaban cortados", () => {
    const w = new Set(lotes.filter((l) => l.regla === "D-I8-33").flatMap((l) => l.palabras.filter((p) => p.resultado === "activada" && p.desde === "rehecho").map((p) => p.glosa)));
    expect(new Set(L.regla_aparte.palabras)).toEqual(w); expect(L.regla_aparte.ROJA + L.regla_aparte.AMARILLA + L.regla_aparte.DELETREADA).toBe(w.size);
  });
});
