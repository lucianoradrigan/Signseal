/** Mejora (M02): contra la mediana de los últimos 5 aciertos de la misma letra, modo y mano; un fallo no tiene tiempo. */
import { describe, expect, it } from "vitest";
import { bestMark, change, type Hit, hitRate, improvement, median, standing, type Timing } from "@/lib/improvement";

let n = 0;
const at = () => new Date(Date.UTC(2026, 11, 26, 12, 0, n++)).toISOString();
const acierto = (latency_ms: number, mas: Partial<Hit> = {}): Hit => ({ letter: "F", mode: "letters", hand: "right", at: at(), avatar: true, ok: true, latency_ms, ...mas });
const fallo = (): Timing => ({ letter: "F", mode: "letters", hand: "right", at: at(), avatar: true, ok: false, latency_ms: null });

it("mediana", () => {
  expect(median([])).toBeNull(); expect(median([4])).toBe(4); expect(median([9, 1, 5])).toBe(5); expect(median([10, 2, 4, 100])).toBe(7);
  const xs = [3, 1, 2]; median(xs); expect(xs).toEqual([3, 1, 2]);
});
describe("comparación", () => {
  it("con menos de 3 aciertos anteriores no hay línea base", () => {
    const h: Timing[] = [];
    for (const esperado of [null, null, null, 2000]) {
      const x = acierto(2000), r = improvement(h, x);
      expect(r.usual_ms).toBe(esperado); expect(r.faster_ms).toBe(esperado === null ? null : 0);
      h.push(x, fallo());                                                          // los fallos no completan la línea base
    }
  });
  it("usa solo los 5 últimos aciertos", () => {
    const h = [9000, 9000, 9000, 1800, 2600, 2200, 2000, 2400].map((x) => acierto(x));
    expect(improvement(h, acierto(1800))).toEqual({ usual_ms: 2200, faster_ms: 400, best_ms: 1800, isBest: false });
    expect(improvement([...h].reverse(), acierto(2500)).faster_ms).toBe(-300);     // el orden en que llegan no importa
  });
  it("no mezcla letra, modo ni mano, y sí el avatar visible o no", () => {
    const h = [acierto(2000), acierto(2000, { avatar: false }), acierto(2000), acierto(100, { letter: "E" }), acierto(100, { mode: "speed" }), acierto(100, { hand: "left" })];
    expect(improvement(h, acierto(1500))).toEqual({ usual_ms: 2000, faster_ms: 500, best_ms: 2000, isBest: true });
  });
  it("si el acierto ya está guardado, no se compara consigo mismo", () => {
    const h = [acierto(2000), acierto(2000), acierto(2000)], x = acierto(1000);
    expect(improvement([...h, x], x)).toEqual(improvement(h, x));
    expect(improvement([...h, x, acierto(1)], x).best_ms).toBe(2000);
  });
});
describe("mejor marca", () => {
  it("es de siempre, no de los 5 últimos, y hay que bajarla", () => {
    const h = [900, 2000, 2000, 2000, 2000, 2000].map((x) => acierto(x));
    expect(improvement(h, acierto(1000))).toMatchObject({ usual_ms: 2000, best_ms: 900, isBest: false });
    expect(improvement(h, acierto(900)).isBest).toBe(false); expect(improvement(h, acierto(899)).isBest).toBe(true);
  });
  it("el primer acierto no mejora ninguna", () => { expect(improvement([fallo()], acierto(1000))).toEqual({ usual_ms: null, faster_ms: null, best_ms: null, isBest: false }); });
});
it("los fallos bajan el porcentaje y no tocan los tiempos", () => {
  const h = [acierto(2000), acierto(2000), acierto(2000)], con = [...h, fallo(), fallo(), fallo()];
  expect(hitRate([])).toBeNull(); expect(hitRate(h)).toBe(1); expect(hitRate(con)).toBe(0.5);
  const x = acierto(1500); expect(improvement(con, x)).toEqual(improvement(h, x));
});
it("un acierto sin tiempo cuenta en el porcentaje, y ni en la mediana ni en la mejor marca", () => {
  const sin: Timing = { ...acierto(0), latency_ms: null }, h = [acierto(2000), sin, acierto(2200), sin];
  expect(hitRate(h)).toBe(1); expect(improvement(h, acierto(100)).usual_ms).toBeNull();
  expect(improvement([...h, acierto(2400)], acierto(1200))).toEqual({ usual_ms: 2200, faster_ms: 1000, best_ms: 2000, isBest: true });
});
it("lo guardado de una letra: habitual, mejor marca y porcentaje, de su modo y su mano", () => {
  const h = [acierto(900), fallo(), ...[3000, 2000, 2600, 2400, 2200].map((x) => acierto(x)), acierto(1, { mode: "speed" }), acierto(1, { hand: "left" }), acierto(1, { letter: "E" })];
  expect(standing(h, { letter: "F", mode: "letters", hand: "right" })).toEqual({ usual_ms: 2400, best_ms: 900, attempts: 7, hits: 6, rate: 6 / 7 });
  expect(standing(h, { letter: "A", mode: "letters", hand: "right" })).toEqual({ usual_ms: null, best_ms: null, attempts: 0, hits: 0, rate: null });
});
it("la diferencia se lee con los decimales del tiempo, y la que se redondea a cero es lo de siempre", () => {
  expect(change(400, 1)).toEqual({ key: "faster", s: "0.4" }); expect(change(-1260, 1)).toEqual({ key: "slower", s: "1.3" });
  expect(change(40, 1).key).toBe("same"); expect(change(-40, 1).key).toBe("same"); expect(change(-40, 2)).toEqual({ key: "slower", s: "0.04" }); expect(change(0, 2).key).toBe("same");
});
it("la mejor marca de los ajustes y la de los tiempos: la menor", () => {
  expect(bestMark(null)).toBeNull(); expect(bestMark(900)).toBe(900); expect(bestMark(null, 0.8)).toBe(800); expect(bestMark(900, 0.8)).toBe(800); expect(bestMark(700, 0.8)).toBe(700);
});
