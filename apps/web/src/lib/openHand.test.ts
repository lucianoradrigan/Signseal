/** Mano abierta (M02): la "5" empieza; ninguna letra, en ninguna de las bibliotecas ni en manos reales. Y su sostén dispara una sola vez. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { applyHandshape, avatarHandPoints, type Handshape, type HandLib, type HandOrient, handIso, letterPose, setHandOrient, type Side, solveLetter } from "@signseal/asl-core";
import { describe, expect, it } from "vitest";
import { isOpenHand, OpenHandHold, PAUSE_MS, START_MS } from "@/lib/openHand";

const leer = (f: string) => JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../../../tools/avatars", f), "utf8")) as HandLib;
const PUBLICA = leer("handshapes.json"), I8 = leer("letras_i8.json");
const LADOS: Side[] = ["right", "left"];
const letra = (lib: HandLib, L: string, side: Side) => avatarHandPoints(letterPose({ letters: { X: lib.letters[L] }, shapes: {} }, "X", side), side);
const forma = (shape: Handshape, side: Side, orient: HandOrient = { fingers: [0, 1, 0.06], palm: [0, -0.06, 1] }) => {
  const p = solveLetter(null, 1, side); setHandOrient(p, side, orient); applyHandshape(p, side, shape); return avatarHandPoints(p, side);
};
const CINCO = PUBLICA.shapes["5"].shape;
const DATOS = path.join(process.env.SIGNSEAL_MODELS_DIR ?? path.join(process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset", "release", "modelos-v1.0.1"), "datos/alfabeto.json");

describe.each(LADOS)("mano %s", (side) => {
  it("la 5 es mano abierta, de frente, inclinada, de lado, lejos, cerca y aunque falte la profundidad", () => {
    expect(isOpenHand(forma(CINCO, side))).toBe(true);
    for (const o of [{ fingers: [0.5, 0.85, 0.1], palm: [0, -0.1, 1] }, { fingers: [-0.5, 0.85, 0.1], palm: [0, -0.1, 1] }, { fingers: [0, 1, 0], palm: [1, 0, 0.2] }] as HandOrient[]) expect(isOpenHand(forma(CINCO, side, o))).toBe(true);
    const H = forma(CINCO, side);
    for (const k of [0.1, 8]) expect(isOpenHand(H.map((p) => p.map((v) => 3 + v * k)))).toBe(true);
    expect(isOpenHand(H.map(([x, y]) => [x, y, 0]))).toBe(true);
  });
  it.each(Object.keys(PUBLICA.letters))("%s de handshapes.json no lo es", (L) => { expect(isOpenHand(letra(PUBLICA, L, side))).toBe(false); });
  it.each(Object.keys(I8.letters))("%s de letras_i8.json no lo es", (L) => { expect(isOpenHand(letra(I8, L, side))).toBe(false); });
  it("la B pública solo se distingue por el pulgar: con el de la 5, sería mano abierta", () => {
    const B = PUBLICA.letters.B.shape;
    expect(isOpenHand(forma(B, side))).toBe(false);
    expect(isOpenHand(forma({ ...B, thumb: CINCO.thumb }, side))).toBe(true);
  });
  it("tampoco la mano plana, con los dedos juntos", () => { for (const s of ["open-B", "flat-B", "bent-B"]) {
    expect(isOpenHand(forma(PUBLICA.shapes[s].shape, side)), s).toBe(false);
    expect(isOpenHand(forma({ ...PUBLICA.shapes[s].shape, thumb: CINCO.thumb }, side)), `${s} con el pulgar afuera`).toBe(false);
  } });
});
it("las dos bibliotecas cubren las 24 letras quietas", () => {
  const quietas = [..."ABCDEFGHIKLMNOPQRSTUVWXY"];
  expect(Object.keys(PUBLICA.letters).sort()).toEqual(quietas);
  expect(quietas.filter((L) => !I8.letters[L])).toEqual(["C"]);          // la C de I8 sigue siendo la pública
});
it("sin mano, o con una mano sin puntos, no", () => {
  expect(isOpenHand(null)).toBe(false);
  for (const v of [NaN, 0]) expect(isOpenHand(Array.from({ length: 21 }, () => [v, v, v]))).toBe(false);
});
it.skipIf(!existsSync(DATOS))("ninguna de las 26 manos reales del alfabeto (ASL-HG)", () => {
  const manos = JSON.parse(readFileSync(DATOS, "utf8")) as { letra: string; mano: number[][]; ancho: number; alto: number }[];
  expect(manos).toHaveLength(26);
  expect(manos.filter((m) => isOpenHand(handIso(m.mano, m.ancho, m.alto))).map((m) => m.letra)).toEqual([]);
});

describe("sostén", () => {
  /** cuadros a `fps`; `abierta(i)` dice qué se ve. Devuelve la hora (ms) de cada disparo. */
  const correr = (h: OpenHandHold, fps: number, ms: number, abierta: (i: number) => boolean, hold = START_MS, desde = 0) => {
    const out: number[] = [];
    for (let i = 0; i * (1000 / fps) <= ms + 1e-6; i++) if (h.push(desde + i * (1000 / fps), abierta(i), hold)) out.push(i * (1000 / fps));
    return out;
  };
  it.each([15, 24, 30])("a %i fps dispara a los 0,8 s, una sola vez aunque la mano siga abierta 10 s", (fps) => {
    const t = correr(new OpenHandHold(), fps, 10_000, () => true);
    expect(t).toHaveLength(1);
    expect(t[0]).toBeGreaterThanOrEqual(START_MS - 1e-6); expect(t[0]).toBeLessThan(START_MS + 1000 / fps);
  });
  it.each([15, 24, 30])("a %i fps, para pausar pide 1,5 s", (fps) => {
    const [t] = correr(new OpenHandHold(), fps, 3000, () => true, PAUSE_MS);
    expect(t).toBeGreaterThanOrEqual(PAUSE_MS - 1e-6); expect(t).toBeLessThan(PAUSE_MS + 1000 / fps);
  });
  it("admite un 20 % de cuadros perdidos, juntos o repartidos, y no más", () => {
    expect(correr(new OpenHandHold(), 30, 840, (i) => i % 5 !== 3)).toHaveLength(1);
    expect(correr(new OpenHandHold(), 30, 840, (i) => i < 9 || i > 12)).toHaveLength(1);
    expect(correr(new OpenHandHold(), 30, 10_000, (i) => i % 4 !== 3)).toEqual([]);
    expect(correr(new OpenHandHold(), 30, 10_000, (i) => i % 30 < 20)).toEqual([]);        // 0,67 s abierta y 0,33 s cerrada, sin parar
  });
  it("no dispara con la mano ya cerrada, aunque el 80 % estuviera abierto", () => {
    expect(correr(new OpenHandHold(), 30, 3000, (i) => i < 22)).toEqual([]);
  });
  it("no se rearma hasta 0,5 s seguidos sin mano abierta: la que empezó la sesión no la pausa", () => {
    const h = new OpenHandHold();
    expect(correr(h, 30, 800, () => true)).toHaveLength(1);
    expect(correr(h, 30, 5000, () => true, PAUSE_MS, 833)).toEqual([]);
    expect(correr(h, 30, 5000, (i) => i % 15 !== 14, START_MS, 5867)).toEqual([]);          // parpadeos sueltos no la sueltan
    expect(correr(h, 30, 433, () => false, START_MS, 10_900)).toEqual([]);                  // 0,43 s no bastan
    expect(correr(h, 30, 2000, () => true, START_MS, 11_367)).toEqual([]);
    expect(correr(h, 30, 500, () => false, START_MS, 13_400)).toEqual([]);
    expect(correr(h, 30, 2000, () => true, START_MS, 13_933)).toHaveLength(1);
  });
  it("`restart` olvida lo sostenido, pero no rearma: la mano que ya disparó sigue teniendo que cerrarse", () => {
    const h = new OpenHandHold();
    expect(correr(h, 30, 700, () => true)).toEqual([]); h.restart(); expect(h.progress).toBe(0);
    expect(correr(h, 30, 767, () => true, START_MS, 733)).toEqual([]); expect(h.push(1533, true)).toBe(true);
    h.restart(); expect(correr(h, 30, 3000, () => true, START_MS, 1567)).toEqual([]);
  });
  it("un hueco sin cuadros no cuenta como mano abierta, ni como mano retirada", () => {
    const h = new OpenHandHold();
    expect(h.push(0, true)).toBe(false); expect(h.push(5000, true)).toBe(false); expect(h.progress).toBe(0);
    const g = new OpenHandHold(); correr(g, 30, 800, () => true);
    g.push(900, false); g.push(6000, false);
    expect(correr(g, 30, 2000, () => true, START_MS, 6033)).toEqual([]);
  });
  it("si el reloj vuelve a empezar, el sostén también", () => {
    const h = new OpenHandHold();
    expect(correr(h, 30, 700, () => true, START_MS, 90_000)).toEqual([]);
    expect(correr(h, 30, 780, () => true)).toEqual([]);
    expect(h.push(800, true)).toBe(true);
  });
  it("el avance va de 0 a 1 sin retroceder, y vuelve a 0 al cerrar la mano", () => {
    const h = new OpenHandHold(), p: number[] = [];
    for (let i = 0; i < 24; i++) { h.push((i * 1000) / 30, true); p.push(h.progress); }
    expect(p[0]).toBe(0); expect(p[12]).toBeCloseTo(0.5, 6); expect(p).toEqual([...p].sort((a, b) => a - b)); expect(p[23]).toBeLessThan(1);
    for (let i = 24; i < 40; i++) h.push((i * 1000) / 30, false);
    expect(h.progress).toBe(0);
  });
});
