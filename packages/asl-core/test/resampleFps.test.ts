import { describe, expect, it } from "vitest";
import { buildTimeline, FR, type Frames, nFrames, PLAYER_FPS, resampleFps } from "../src/sequence";

/** H1 (I8 T03): un clip de video se ve a su velocidad real sea cual sea su fps. */
const NTSC = 30000 / 1001;
/** clip sintético: el punto 0 avanza 1 unidad por segundo en x; `n` cuadros a `fps` */
const clip = (n: number, fps: number): Frames => {
  const f = new Float32Array(n * FR).fill(0.5);
  for (let t = 0; t < n; t++) f[t * FR] = t / fps;
  return f;
};
const dur = (n: number, fps: number) => (n - 1) / fps;          // del primer al último cuadro

describe("resampleFps", () => {
  for (const fps of [24, 25, NTSC, 60, 60000 / 1001, 15]) for (const s of [0.5, 2, 9, 30]) {
    it(`${fps.toFixed(2)} fps, ${s} s: dura lo mismo que el video (±1 cuadro)`, () => {
      const n = Math.round(s * fps) + 1, r = resampleFps(clip(n, fps), fps);
      expect(Math.abs(dur(nFrames(r), PLAYER_FPS) - dur(n, fps)) * PLAYER_FPS).toBeLessThanOrEqual(1);
    });
    it(`${fps.toFixed(2)} fps, ${s} s: cada cuadro muestra el instante que le toca (±1 cuadro)`, () => {
      const n = Math.round(s * fps) + 1, r = resampleFps(clip(n, fps), fps);
      let worst = 0;
      for (let i = 0; i < nFrames(r); i++) worst = Math.max(worst, Math.abs(r[i * FR] - i / PLAYER_FPS));
      expect(worst * PLAYER_FPS).toBeLessThanOrEqual(1);
    });
  }

  it("a 30 fps, sin fps o con un fps no válido, el clip queda igual", () => {
    const c = clip(40, 30);
    for (const fps of [30, undefined, 0, -5, NaN, Infinity]) expect(resampleFps(c, fps)).toBe(c);
  });
  it("29,97 fps: no interpola si el desfase total es menor que medio cuadro", () => {
    const corto = clip(258, NTSC), largo = clip(1200, NTSC);
    expect(resampleFps(corto, NTSC)).toBe(corto);
    expect(nFrames(resampleFps(largo, NTSC))).toBe(1201);
  });
  it("60 fps: toma un cuadro de cada dos, sin mezclar", () => {
    const c = clip(61, 60), r = resampleFps(c, 60);
    expect(nFrames(r)).toBe(31);
    for (let i = 0; i < 31; i++) expect(r[i * FR]).toBe(c[2 * i * FR]);
  });
  it("conserva el primer y el último cuadro, y no cambia el original", () => {
    const c = clip(49, 24), antes = c.slice(), r = resampleFps(c, 24);
    expect(r[0]).toBe(c[0]);
    expect(r[(nFrames(r) - 1) * FR]).toBeCloseTo(c[48 * FR], 5);
    expect(c).toEqual(antes);
  });
  it("una mano que falta en un cuadro no se vuelve NaN en el vecino, y si falta en ambos sigue faltando", () => {
    const c = clip(25, 24);
    c.fill(NaN, 0, 12 * FR);
    const r = resampleFps(c, 24);
    expect(r[0]).toBeNaN();
    expect(r[(nFrames(r) - 1) * FR]).not.toBeNaN();
  });
  it("clips de 0 y 1 cuadros no fallan", () => {
    expect(nFrames(resampleFps(new Float32Array(0), 60))).toBe(0);
    expect(nFrames(resampleFps(clip(1, 60), 60))).toBe(1);
  });
  it("en una frase, cada seña conserva su duración aunque los videos tengan fps distintos", () => {
    const src: [number, number][] = [[49, 24], [51, 25], [60, NTSC], [121, 60]];
    const tl = buildTimeline(src.map(([n, fps]) => resampleFps(clip(n, fps), fps)), 8);
    const segs = tl.segments.filter((s) => !s.transition);
    src.forEach(([n, fps], i) => expect(Math.abs(dur(segs[i].end - segs[i].start, PLAYER_FPS) - dur(n, fps)) * PLAYER_FPS).toBeLessThanOrEqual(1));
  });
});
