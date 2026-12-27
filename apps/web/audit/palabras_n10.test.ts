/** N10: la regla con que se decide si conviene el modelo candidato (D-PN-21.12 a .14). */
import { expect, it } from "vitest";
import type { Valor } from "./palabras_medidas";
import type { Comparada } from "./palabras_n03";
import { veredicto } from "./palabras_n10";

const v = (x: number, lo = x, hi = x): Valor => ({ v: x, ic: [lo, hi], n: 100, personas: {} });
const c = (o: Partial<Comparada> = {}): Comparada => ({ acierto: v(0.02, 0.01, 0.03), largos: v(0.015, 0.01, 0.02), parecidas: v(0.001), cualquiera: v(0), peor: { y: 3, n: 20, dif: -0.05 }, v: 0.65, sin_sena: 0.03, ...o });
const todo = (o: Record<string, Comparada> = {}, propias = v(0), otras = [v(0.01), v(0.02)]) => veredicto({ "15": c(), "30": c(), "8": c(), popsign: c(), ...o }, propias, otras);
const falla = (r: ReturnType<typeof todo>) => r.filter((p) => !p.cumple).map((p) => p.que);

it("cumple si sube en todo y no empeora nada", () => { expect(todo()).toHaveLength(10); expect(falla(todo())).toEqual([]); });
it("una subida cuyo intervalo toca el cero no es una subida", () => {
  expect(falla(todo({ "15": c({ acierto: v(0.02, -0.001, 0.04) }) }))).toEqual(["sube a 15"]);
  expect(falla(todo({ "15": c({ largos: v(0.01, 0, 0.02) }) }))).toEqual(["sube en los intentos de 0,5 s o más"]);
});
it("las parecidas cuentan con las dos listas, y una seña que se hunde lo impide", () => {
  expect(falla(todo({ "15": c({ parecidas: v(0.011) }) }))).toEqual(["parecidas (las de M2), +1 como mucho"]); expect(falla(todo({}, v(0.02)))).toEqual(["parecidas (las del candidato), +1 como mucho"]);
  expect(falla(todo({ "15": c({ cualquiera: v(0.02), peor: { y: 1, n: 12, dif: -0.16 } }) }))).toHaveLength(2);
});
it("no puede bajar a 30, a 8 ni en PopSign, y las otras semillas tienen que estar y subir", () => {
  for (const k of ["30", "8", "popsign"]) expect(falla(todo({ [k]: c({ acierto: v(-0.011) }) }))).toEqual([`a ${k} no baja más de 1`]);
  expect(falla(todo({}, v(0), [v(0.01)]))).toHaveLength(1); expect(falla(todo({}, v(0), [v(0.01), v(-0.001)]))).toHaveLength(1);
});
