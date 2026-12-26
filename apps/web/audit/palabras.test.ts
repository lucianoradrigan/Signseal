import { GANA_EL_OBJETIVO, practiceDecisionV4 } from "@signseal/asl-core";
import { describe, expect, it } from "vitest";
import { aceptaCualquiera, aceptaParecidas, causa, diferencia, type Fila, hoy, media, medidas, parecidas, puesto } from "./palabras_medidas";
import { azar, CLASES, elegidos, flujo, manoDe, NADA, reposo } from "./palabras_motor";

const probs = (o: Record<number, number>) => { const p = new Float32Array(CLASES); for (const [i, v] of Object.entries(o)) p[+i] = v; return p; };
const fila = (i: number, persona: string, y: number, p: Float32Array | null, mitad = "elige"): Fila => ({ i, persona, mitad, y, estado: p ? "ok" : "sin_sena", mano: "right", probs: p });

describe("banco de palabras: medidas", () => {
  it("la regla de hoy es la de la app, también con empates y con NADA", () => {
    const r = azar("regla");
    for (let n = 0; n < 400; n++) {
      const p = new Float32Array(CLASES).map(() => Math.round(r() * 4) / 4 * (r() < 0.05 ? 1 : 0.2)), t = Math.floor(r() * NADA);
      if (n % 3 === 0) p[NADA] = Math.max(...p);
      expect(hoy(p, t), `caso ${n}`).toBe(practiceDecisionV4(1, p, t, NADA, 0, 0, GANA_EL_OBJETIVO).resultado === "correcto");
    }
  });
  it("puesto no cuenta NADA", () => { expect(puesto(probs({ 3: 0.2, 7: 0.3, [NADA]: 0.5 }), 3)).toBe(2); });
  it("el intervalo remuestrea personas: con una sola no hay ancho, con dos es el rango", () => {
    expect(media([1, 0, 1].map((x) => ({ persona: "a", x }))).ic).toEqual([2 / 3, 2 / 3]);
    const v = media([...Array(10)].flatMap((_, i) => [{ persona: "a", x: 1 }, { persona: "b", x: +(i < 5) }]));
    expect(v.v).toBe(0.75); expect(v.ic).toEqual([0.5, 1]); expect(v.personas).toEqual({ a: 1, b: 0.5 });
  });
  it("con promedio por seña, una seña con muchos intentos no pesa más", () => {
    expect(media([{ persona: "a", x: 1, grupo: 0 }, ...Array(9).fill({ persona: "a", x: 0, grupo: 1 })]).v).toBe(0.5);
  });
  it("la aceptación equivocada cuenta señas que no son la pedida", () => {
    const f = fila(0, "a", 3, probs({ 7: 0.6, 3: 0.3 }));
    expect(aceptaCualquiera(f)).toBeCloseTo(1 / 204); expect(aceptaParecidas(f, () => [7, 8, 9])).toBeCloseTo(1 / 3);
    expect(aceptaCualquiera(fila(1, "a", 7, probs({ 7: 0.6 })))).toBe(0); expect(aceptaCualquiera(fila(2, "a", 7, null))).toBe(0);
  });
  it("las parecidas salen de lo que M2 confunde, sin la propia ni NADA", () => {
    expect(parecidas([fila(0, "a", 3, probs({ 3: 0.5, 7: 0.3, 9: 0.1, [NADA]: 0.4 }))], 2)[3]).toEqual([7, 9]);
  });
  it("diferencia pareada: solo los intentos que están en las dos", () => {
    const si = probs({ 3: 1 }), no = probs({ 4: 1 });
    expect(diferencia([fila(0, "a", 3, no), fila(1, "a", 3, si)], [fila(0, "a", 3, si), fila(1, "a", 3, si), fila(2, "a", 3, no)]).v).toBe(0.5);
  });
  it("un intento sin seña es un fallo, no un hueco", () => {
    const m = medidas([fila(0, "a", 3, null), fila(1, "a", 3, probs({ 3: 1 }))], () => [4]);
    expect([m.acierto.v, m.top5.v, m.sin_sena]).toEqual([0.5, 0.5, 0.5]);
  });
  it("cada fallo va a la primera causa que se cumple", () => {
    const si = fila(0, "a", 3, probs({ 3: 1 })), no = fila(0, "a", 3, probs({ 7: 0.5, 3: 0.45 })), lejos = fila(0, "a", 3, probs({ 7: 0.9 })), nadie = fila(0, "a", 3, null);
    expect(causa(no, si, si, 1, [7])).toBe("pocos_cuadros"); expect(causa(no, no, si, 1, [7])).toBe("recorte");
    expect(causa(no, no, no, 0.3, [7])).toBe("mano_perdida"); expect(causa(no, no, no, 0, [7])).toBe("regla");
    expect(causa(lejos, lejos, lejos, 0, [7])).toBe("confusion"); expect(causa(lejos, lejos, lejos, 0, [8])).toBe("modelo");
    expect(causa(nadie, nadie, lejos, 0, [7])).toBe("confusion");
  });
});

describe("banco de palabras: el intento que ve el motor", () => {
  const cuerpo = (y: number) => { const f = new Float32Array(132 * 4).fill(NaN); const p = (k: number, x: number, yy: number) => f.set([x, yy, 0, 1], k * 4);
    p(53, 0.7, 0.5); p(54, 0.3, 0.5); p(57, 0.7, y); p(58, 0.3, y); for (let k = 21; k < 42; k++) p(k, 0.3 + k / 1000, y); return f; };
  it("el reposo no tiene manos y deja las muñecas bajo la zona del segmentador", () => {
    const r = reposo(cuerpo(0.4), 9 / 16); expect(r[21 * 4]).toBeNaN(); expect(r[57 * 4 + 1]).toBeGreaterThan(0.5 + 0.4 * (9 / 16));
  });
  it("1 s antes y 1 s después; con transición, la mano sube y baja sin saltos", () => {
    const x = Array(10).fill(cuerpo(0.4)); expect(flujo(x, 9 / 16).length).toBe(70); expect(flujo(x, 9 / 16, "nada").length).toBe(40);
    const t = flujo(x, 9 / 16, "transicion").map((f) => f[21 * 4 + 1]).filter((v) => v === v); expect(t.length).toBe(28);
    for (let i = 1; i < t.length; i++) expect(Math.abs(t[i] - t[i - 1])).toBeLessThan(0.06);
  });
  it("a 15 y a 8 cuadros por segundo se toman los de la cámara, sin repetir", () => {
    expect(elegidos(6, 15)).toEqual([0, 2, 4]); expect(elegidos(6, 30)).toEqual([0, 1, 2, 3, 4, 5]);
    const o = elegidos(300, 8, 0.4); expect(o.length).toBe(80); expect(new Set(o).size).toBe(80);
  });
  it("la mano es la que más se mueve", () => { expect(manoDe([cuerpo(0.4), cuerpo(0.5)])).toBe("right"); });
});
