/** Rejilla de pulsos (M02): un solo reloj, y cada cuadro cuenta para la letra que tocaba al capturarlo, no al llegar. */
import { describe, expect, it } from "vitest";
import { Beats, COUNT_IN, type Tempo, TEMPO } from "@/lib/beats";

const RITMOS = Object.keys(TEMPO) as Tempo[], FPS = [15, 24, 30], T0 = 12_345.678;
const CASOS = RITMOS.flatMap((ritmo) => FPS.map((fps) => ({ ritmo, fps })));

/**
 * Simula la cámara: un cuadro cada 1000/fps ms desde `desde`, que llega `demora(i)` ms después. `bien(t)` dice qué letra hace la
 * persona en ese momento. Los cuadros se entregan por orden de llegada, como en la app.
 */
function camara(b: Beats, fps: number, hasta: number, bien: (t: number) => number, demora: (i: number) => number, desde = T0 + 1.7) {
  const cuadros = Array.from({ length: Math.floor(((hasta - desde) * fps) / 1000) + 1 }, (_, i) => { const t = desde + (i * 1000) / fps; return { t, llega: t + demora(i) }; });
  for (const { t, llega } of cuadros.sort((x, y) => x.llega - y.llega)) b.push(t, llega, bien(t) === b.letter(t));
  return cuadros;
}

describe("un solo reloj", () => {
  it("los ritmos son 30, 60 y 106 letras por minuto; el rápido, 17 cuadros a 30 fps", () => {
    expect(RITMOS.map((r) => Math.round(new Beats(0, r, 1).period))).toEqual([2000, 1000, 566]);
    expect(new Beats(0, "fast", 1).period * 0.03).toBeCloseTo(17, 1);
  });
  it.each(RITMOS)("%s: tres pulsos de cuenta y una letra por pulso, sin atraso tras 60 letras", (ritmo) => {
    const b = new Beats(T0, ritmo, 60);
    expect(b.beat(T0 - 1)).toBe(-1); expect(b.letter(T0 - 1)).toBe(-1);
    for (let k = 0; k < COUNT_IN + 60; k++) {
      expect(b.time(k)).toBeCloseTo(T0 + (k * 60_000) / TEMPO[ritmo], 6);
      expect(b.beat(b.time(k))).toBe(k); expect(b.beat(b.time(k + 1) - 0.01)).toBe(k);
      expect(b.letter(b.time(k))).toBe(Math.max(-1, k - COUNT_IN));                       // la letra cambia en el pulso
    }
    expect(b.letter(b.time(COUNT_IN + 60))).toBe(60);
  });
});

describe("qué letra juzga cada cuadro", () => {
  it.each(CASOS)("$ritmo a $fps fps, con cuadros que tardan de 60 a 240 ms: cada letra acierta en su pulso", ({ ritmo, fps }) => {
    const n = 8, b = new Beats(T0, ritmo, n), fin = b.time(COUNT_IN + n);
    // cambia de letra 150 ms después del pulso y la sostiene hasta el siguiente
    camara(b, fps, fin + 500, (t) => Math.floor((t - 150 - T0) / b.period) - COUNT_IN, (i) => 60 + ((i * 67) % 180));
    expect(Array.from({ length: n }, (_, i) => b.state(i, fin + 250))).toEqual(new Array(n).fill("ok"));
    expect(b.finished(fin - 1)).toBe(false); expect(b.finished(fin)).toBe(true);
  });
  it.each(CASOS)("$ritmo a $fps fps: si solo sale bien una letra, sus cuadros tardíos no aprueban la siguiente", ({ ritmo, fps }) => {
    const n = 6, b = new Beats(T0, ritmo, n), fin = b.time(COUNT_IN + n), buena = (t: number) => t >= b.time(COUNT_IN + 2) && t < b.time(COUNT_IN + 3);
    const cuadros = camara(b, fps, fin + 500, (t) => (buena(t) ? 2 : 99), () => 240);
    expect(cuadros.some((c) => buena(c.t) && !buena(c.llega))).toBe(true);                 // hay cuadros buenos que llegan con la siguiente
    expect(Array.from({ length: n }, (_, i) => b.state(i, fin + 250))).toEqual(["missed", "missed", "ok", "missed", "missed", "missed"]);
  });
  it.each(CASOS)("$ritmo a $fps fps: vale el último cuadro de la letra aunque llegue cuando ya suena la siguiente", ({ ritmo, fps }) => {
    const b = new Beats(T0, ritmo, 3), pulso = b.time(COUNT_IN + 1), t = pulso - 500 / fps, llega = t + 240;
    expect(b.letter(llega)).toBe(1);                                                       // por hora de llegada sería otra letra
    b.push(t, llega, true);
    expect(b.state(0, llega)).toBe("ok"); expect(b.state(1, llega)).toBe("open");
  });
  it("la letra se cierra 250 ms después de su pulso, y un cuadro que llega más tarde ya no la cambia", () => {
    const b = new Beats(T0, "medium", 2), pulso = b.time(COUNT_IN + 1);
    expect(b.state(0, pulso + 249)).toBe("open"); expect(b.state(0, pulso + 250)).toBe("missed");
    b.push(pulso - 5, pulso + 251, true); expect(b.state(0, pulso + 251)).toBe("missed");
    b.push(pulso - 5, pulso + 249, true); expect(b.state(0, pulso + 251)).toBe("ok");
  });
  it("la cuenta previa y lo que sigue a la palabra no cuentan", () => {
    const b = new Beats(T0, "medium", 1);
    b.push(b.time(COUNT_IN) - 5, b.time(COUNT_IN) + 90, true); b.push(b.time(COUNT_IN + 1) + 5, b.time(COUNT_IN + 1) + 90, true);
    expect(b.state(0, b.time(COUNT_IN + 1) + 100)).toBe("open");
    expect(b.finished(b.time(COUNT_IN + 1) + 249)).toBe(false); expect(b.finished(b.time(COUNT_IN + 1) + 250)).toBe(true);
  });
});

describe("pausa", () => {
  it("detiene el pulso, y al seguir cuenta tres pulsos y repite la misma letra", () => {
    const b = new Beats(T0, "medium", 4), en = b.time(COUNT_IN + 2) + 300;                  // a mitad de la tercera letra
    b.push(b.time(COUNT_IN) + 200, b.time(COUNT_IN) + 300, true); b.push(en - 50, en - 10, true);
    expect(b.state(2, en - 5)).toBe("ok");
    b.pause(en);
    expect(b.beat(en + 60_000)).toBe(COUNT_IN + 2); expect(b.letter(en + 60_000)).toBe(2); expect(b.state(2, en + 60_000)).toBe("open"); expect(b.finished(en + 60_000)).toBe(false);
    const sigue = en + 60_000; b.resume(sigue);
    expect([0, 1, 2, 3].map((i) => b.state(i, sigue))).toEqual(["ok", "missed", "open", "open"]);   // la que se repite empieza de cero
    expect([0, 1, 2, 3, 4, 5].map((k) => b.letter(b.time(k)))).toEqual([-1, -1, -1, 2, 3, 4]);
    expect(b.time(0)).toBe(sigue);
    b.push(b.time(3) + 100, b.time(3) + 200, true); b.push(b.time(4) + 100, b.time(4) + 200, true);
    expect(b.finished(b.time(5))).toBe(true); expect([0, 1, 2, 3].map((i) => b.state(i, b.time(5)))).toEqual(["ok", "missed", "ok", "ok"]);
  });
  it("si se pausa con la mano, se vuelve a la letra en que se abrió, no a las que pasaron mientras tanto", () => {
    const b = new Beats(T0, "fast", 6), abrio = b.time(COUNT_IN + 1) + 100, ahora = abrio + 1500;   // casi tres letras después
    b.push(b.time(COUNT_IN) + 100, b.time(COUNT_IN) + 200, true);
    expect(b.letter(ahora)).toBe(3); expect(b.state(1, ahora)).toBe("missed");
    b.pause(abrio); b.resume(ahora + 5000);
    expect([0, 1, 2, 3].map((i) => b.state(i, ahora + 5000))).toEqual(["ok", "open", "open", "open"]);
    expect(b.letter(b.time(COUNT_IN))).toBe(1);
  });
  it("los cuadros que venían en camino valen para la letra anterior, no para la que se repite", () => {
    const b = new Beats(T0, "medium", 3), en = b.time(COUNT_IN + 1) + 80;
    b.pause(en);
    b.push(b.time(COUNT_IN + 1) - 20, en + 60, true); expect(b.state(0, en + 60)).toBe("ok");
    b.push(en - 10, en + 90, true); b.push(en + 10, en + 110, true); expect(b.state(1, en + 110)).toBe("open");
  });
  it("en la cuenta previa, vuelve a contar para la misma letra; pausar dos veces no cambia nada", () => {
    const b = new Beats(T0, "slow", 2);
    b.pause(T0 + 100); b.pause(T0 + 9000); b.resume(T0 + 20_000); b.resume(T0 + 30_000);
    expect(b.time(0)).toBe(T0 + 20_000); expect(b.letter(b.time(2))).toBe(-1); expect(b.letter(b.time(3))).toBe(0);
    b.pause(b.time(4) + 1); b.resume(T0 + 90_000); b.pause(b.time(1)); b.resume(T0 + 120_000);
    expect(b.letter(b.time(3))).toBe(1);
  });
});

it("el último pulso es el que cierra la última letra, también después de una pausa", () => {
  const b = new Beats(T0, "fast", 5), cierra = () => { expect(b.letter(b.time(b.lastBeat))).toBe(5); expect(b.letter(b.time(b.lastBeat) - 1)).toBe(4); };
  expect(b.from).toBe(0); cierra(); b.pause(b.time(COUNT_IN + 2) + 10); b.resume(T0 + 60_000); expect(b.from).toBe(2); cierra();
});
