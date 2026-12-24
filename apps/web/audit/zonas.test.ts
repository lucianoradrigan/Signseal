import { describe, expect, it } from "vitest";
import type { Cuadro } from "./avatar";
import type { P3 } from "./geom";
import type { Serie } from "./proyeccion";
import { lugarDe, puntosEn, rachas, sale, salidaDe, zonaDelVideo } from "./zonas";

const MENTON = 0.27, cara = { c: [0, 0.55] as [number, number], rx: 0.2, ry: 0.28 };
/** una mano con todos sus puntos en (x, y), en anchos de hombro, durante `n` cuadros */
const serie = (x: number, y: number, n = 6): Serie => ({ T: n, razon: 0.33, mano: { left: Array(n).fill(null), right: Array.from({ length: n }, () => ({ w: [x, y] as [number, number], dedos: Array(21).fill([0, 0]), ok: Array(21).fill(true), area: 0, cara: null })) } });
const cuadro = (y: number): Cuadro => { const p: P3 = [0, y, 0.1], b = (s: number) => ({ hombro: [s / 2, 0, 0] as P3, codo: [s / 2, -0.5, 0] as P3 }); return { mano: { left: Array(21).fill(p), right: Array(21).fill(p) }, brazo: { left: b(1), right: b(-1) }, nariz: [0, 0.4, 0.1] }; };

describe("zonas del cuerpo (P-28, D-I8-53)", () => {
  it("cada altura del video cae en una sola zona, y a los lados del cuerpo en ninguna", () => {
    for (const [x, y, z] of [[0, 0.5, "cara"], [0, 0.1, "cuello"], [0.1, -0.3, "pecho"]] as const) for (const w of ["cara", "cuello", "pecho"] as const) expect(puntosEn(serie(x, y), cara, 1, "right", 0, w).length, `${y} en ${w}`).toBe(w === z ? 21 : 0);
    for (const w of ["cara", "cuello", "pecho"] as const) expect(puntosEn(serie(0.9, 0.1), cara, 1, "right", 0, w)).toEqual([]);
  });
  it("mide cuánto se sale por arriba o por abajo, según el mentón de cada cuerpo", () => {
    expect(sale("cuello", 0.1, MENTON)).toBe(0); expect(sale("cuello", 0.1, 0.04)).toBeCloseTo(0.06); expect(sale("cuello", -0.1, 0.04)).toBeCloseTo(0.1);
    expect(sale("cara", -0.1, 0.04)).toBeCloseTo(0.14); expect(sale("cara", 0.5, 0.04)).toBe(0); expect(sale("pecho", -0.8, 0.04)).toBeCloseTo(0.1); expect(sale("pecho", 0.2, 0.04)).toBeCloseTo(0.2);
  });
  it("la zona del video es la que más cuadros ocupa; si casi siempre está fuera, ninguna (D-I8-59)", () => {
    const une = (...x: [number, number, number][]): Serie => { const p = x.map(([a, b, n]) => serie(a, b, n)); return { T: p.reduce((s, q) => s + q.T, 0), razon: 0.33, mano: { left: p.flatMap((q) => q.mano.left), right: p.flatMap((q) => q.mano.right) } }; }, z = (s: Serie) => zonaDelVideo(s, () => cara, 1, { a: 0, b: s.T });
    expect(z(une([0, 0.5, 6], [0.1, -0.3, 4]))).toBe("cara"); expect(z(une([0, 0.5, 4], [0.1, -0.3, 6]))).toBe("pecho"); expect(z(une([0, 0.5, 4], [0.9, 0.1, 6]))).toBeNull(); expect(zonaDelVideo(serie(0, 0.1, 0), () => cara, 1, { a: 0, b: 0 })).toBeNull();
  });
  it("hacen falta tres cuadros seguidos en la misma zona", () => {
    const r = (z: string) => rachas({ a: 0, b: z.length }, "right", (t) => (z[t] === "." ? null : { z: z[t] === "c" ? "cara" : "pecho", J: [8] })).map((q) => [q.a, q.b, q.z]);
    expect(r("cc.ccc.pp")).toEqual([[3, 6, "cara"]]); expect(r("cccppp")).toEqual([[0, 3, "cara"], [3, 6, "pecho"]]);
  });
  it("una mano que baja del cuello al pecho se sale; una que se queda, no", () => {
    const q = rachas({ a: 0, b: 6 }, "right", () => ({ z: "cuello", J: [4, 8, 12] }))[0], C = (y: number) => Array.from({ length: 6 }, () => cuadro(y));
    expect(salidaDe(q, C(0.02), -0.36)).toBe(0); expect(salidaDe(q, C(-0.15), -0.36)).toBeCloseTo(0.15);
  });
  it.skipIf(!lugarDe("mother"))("ASL-LEX da el lugar de las palabras que conoce y nada de las demás", () => {
    expect(lugarDe("mother")?.zona).toBe("cara"); expect(lugarDe("please")).toEqual({ zona: "pecho", toca: true }); expect(lugarDe("curious")?.zona).toBe("cuello"); expect(lugarDe("no existe")).toBeNull();
  });
});
