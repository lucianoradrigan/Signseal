/** I8 (T12, D-I8-39): contacto entre las dos manos, leído de los landmarks del video. Landmarks sintéticos: sin datos de nadie. */
import { describe, expect, it } from "vitest";
import { clonePose, handTrack, type HandTouch, mirrorPose, restPose, slerpPose, VIDEO_STEPS, videoPoses } from "../src";

const K = 132, T = 40;
/** las dos manos abiertas, con los dedos hacia el centro; entre los cuadros 15 y 25 las yemas del medio se juntan. `lejos`: cuánto les falta; `resbala`: la izquierda sube mientras se tocan */
function frames(lejos = 0, resbala = 0): Float32Array {
  const f = new Float32Array(T * K * 4).fill(NaN);
  for (let t = 0; t < T; t++) {
    const put = (k: number, x: number, y: number) => f.set([x, y, 0, 1], (t * K + k) * 4), w = t < 15 ? t / 15 : t > 25 ? (40 - t) / 15 : 1, abre = 0.12 * (1 - w) + lejos / 2;
    put(42, 0.5, 0.25); put(49, 0.55, 0.24); put(50, 0.45, 0.24); put(53, 0.65, 0.45); put(54, 0.35, 0.45); put(55, 0.75, 0.65); put(56, 0.25, 0.65); put(65, 0.6, 0.9); put(66, 0.4, 0.9);
    for (let j = 0; j < 65; j++) put(67 + j, 0.5, 0.25);
    // palma de 0,08; la yema del medio, a 0,15 de la muñeca, y las de los otros dedos, algo más atrás y separadas en vertical
    for (const [from, s] of [[0, 1], [21, -1]] as const) for (let j = 0; j < 21; j++) {
      const d = j ? Math.ceil(j / 4) : 3, k = j ? ((j - 1) % 4) + 1 : 0, largo = j ? 0.08 + (k - 1) * (d === 3 ? 0.0233 : 0.018) : 0, y = 0.6 + (d - 3) * 0.02 - (from ? 0 : (resbala * Math.max(0, Math.min(10, t - 15))) / 10);
      put(from + j, 0.5 + s * (abre + 0.151 - largo), y); if (!j) put(from ? 58 : 57, 0.5 + s * (abre + 0.151), y);
    }
  }
  return f;
}

describe("contacto entre las manos", () => {
  it("dice qué puntos se tocan, cómo quedan y cuándo", () => {
    const c = handTrack(frames(), 1), x = c[20]!;
    expect([x.l, x.r, x.w]).toEqual([12, 12, 1]); expect(Math.hypot(...x.d)).toBeLessThan(0.1); expect(c[0]).toBeNull(); expect(c[T - 1]).toBeNull();
    const w = c.map((q) => q?.w ?? 0), i = w.indexOf(1); expect(w.slice(i - 5, i).every((v, k, a) => v > 0 && v < 1 && (!k || v > a[k - 1]))).toBe(true);          // entra poco a poco
    expect(c.filter(Boolean).every((q) => q!.l === 12 && q!.r === 12)).toBe(true); expect(c[i - 4]!.d[0]).toBeGreaterThan(0.2);                                      // antes de tocar, la izquierda está a su izquierda
  });
  it("si una mano resbala sobre la otra, el punto va con ella", () => { const c = handTrack(frames(0, 0.007), 1), a = c[16]!, b = c[24]!; expect([a.l, a.r]).toEqual([b.l, b.r]); expect(b.d[1] - a.d[1]).toBeGreaterThan(0.04); });
  it("manos separadas, o una sola mano: no hay contacto", () => {
    expect(handTrack(frames(0.05), 1)).toEqual([]); const f = frames(); for (let t = 0; t < T; t++) for (let j = 0; j < 21; j++) f.fill(NaN, (t * K + j) * 4, (t * K + j) * 4 + 4); expect(handTrack(f, 1)).toEqual([]);
  });
  it("solo se usa con su paso, y no toca los huesos", () => {
    const f = frames(), h = handTrack(f, 1), a = videoPoses(f, 1), b = videoPoses(f, 1, VIDEO_STEPS, [], undefined, undefined, h), c = videoPoses(f, 1, { ...VIDEO_STEPS, hands: true }, [], undefined, undefined, h);
    expect(b).toEqual(a); expect(c.map((p) => p.rot)).toEqual(a.map((p) => p.rot)); expect(c[20].hands).toEqual(h[20]); expect(c[0].hands).toBeUndefined(); expect(videoPoses(f, 1, { ...VIDEO_STEPS, hands: true })).toEqual(a);
  });
  it("se copia, se espeja con las manos y se mezcla poco a poco", () => {
    const h: HandTouch = { l: 8, r: 5, d: [0.3, -0.2], w: 1 }, p = { ...restPose(), hands: h }, r = restPose();
    expect(clonePose(p).hands).toEqual(h); expect(mirrorPose(p).hands).toEqual({ l: 5, r: 8, d: [0.3, 0.2], w: 1 }); expect(mirrorPose(mirrorPose(p)).hands).toEqual(h);
    expect(slerpPose(p, r, 0.25).hands).toEqual({ ...h, w: 0.75 }); expect(slerpPose(r, p, 0.25).hands).toEqual({ ...h, w: 0.25 });
    expect(slerpPose(p, { ...r, hands: { ...h, d: [0.1, 0] } }, 0.5).hands?.d.map((x) => +x.toFixed(3))).toEqual([0.2, -0.1]); expect(slerpPose(p, { ...r, hands: { ...h, l: 12, w: 0 } }, 0.6).hands).toMatchObject({ l: 12, w: 0.4 });
    for (const q of [clonePose(r), mirrorPose(r), slerpPose(r, r, 0.5)]) expect("hands" in q).toBe(false);
  });
});
