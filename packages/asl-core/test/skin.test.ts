/** I8 (T12, D-I8-37): contacto con la piel de la cara, leído de los landmarks del video. Landmarks sintéticos: sin datos de nadie. */
import { describe, expect, it } from "vitest";
import { clonePose, faceTrack, type FaceTouch, mirrorPose, restPose, slerpPose, VIDEO_STEPS, videoPoses } from "../src";

const K = 132, T = 40;
/** persona de frente; la mano derecha sube, apoya la yema del índice en la mejilla (cuadros 15 a 25) y baja. `lejos`: se queda junto a la cara. `vuelta`: óvalo con arriba y abajo en el otro orden */
function frames(lejos = 0, vuelta = false): Float32Array {
  const f = new Float32Array(T * K * 4).fill(NaN);
  for (let t = 0; t < T; t++) {
    const put = (k: number, x: number, y: number) => f.set([x, y, 0, 1], (t * K + k) * 4), w = t < 15 ? t / 15 : t > 25 ? (40 - t) / 15 : 1;
    put(42, 0.5, 0.25); put(49, 0.55, 0.24); put(50, 0.45, 0.24); put(53, 0.65, 0.45); put(54, 0.35, 0.45); put(55, 0.7, 0.65); put(56, 0.3, 0.65); put(65, 0.6, 0.9); put(66, 0.4, 0.9);
    for (let j = 0; j < 65; j++) put(67 + j, 0.5, 0.25);
    put(67 + (vuelta ? 62 : 61), 0.5, 0.13); put(67 + (vuelta ? 61 : 62), 0.5, 0.33); put(67 + 63, 0.43, 0.23); put(67 + 64, 0.57, 0.23);
    // el índice estirado llega a (0,465; 0,27); los otros dedos, cerrados, quedan debajo de la cara
    const x0 = 0.465 - lejos, y0 = 0.72 - 0.25 * w; put(58, x0, y0);
    for (let j = 0; j < 21; j++) { const d = j ? Math.ceil(j / 4) : 0, s = j ? ((j - 1) % 4) + 1 : 0; put(21 + j, x0 + (d === 2 || !j ? 0 : 0.012 * (d - 2)), y0 - (j ? 0.08 + (d === 2 ? 0.03 * s : 0.005 * s) : 0)); }
  }
  return f;
}

describe("contacto con la piel de la cara", () => {
  it("dice qué yema toca, dónde y cuándo, venga como venga el óvalo de la cara", () => {
    for (const vuelta of [false, true]) {
      const c = faceTrack(frames(0, vuelta), 1, "right"), x = c[20]!;
      expect(x.tips).toEqual([8]); expect(x.w).toBe(1);
      expect(x.at[0]).toBeCloseTo(-0.035 / 0.07, 1); expect(x.at[1]).toBeCloseTo(-0.02 / 0.08, 1);              // a medio camino de su mejilla derecha, algo por debajo de la nariz
      expect(c[0]).toBeNull(); expect(c[T - 1]).toBeNull();
      const w = c.map((q) => q?.w ?? 0), i = w.indexOf(1); expect(w.slice(i - 5, i).every((v, k, a) => v > 0 && v < 1 && (!k || v > a[k - 1]))).toBe(true);   // entra poco a poco
    }
  });
  it("puede entrar más despacio, sin cambiar el contacto (D-I8-43)", () => {
    const a = faceTrack(frames(), 1, "right"), b = faceTrack(frames(), 1, "right", 13), w = (c: typeof a) => c.map((q) => q?.w ?? 0), n = (c: typeof a) => w(c).filter((x) => x > 0 && x < 1).length;
    expect(b.flatMap((q, t) => (q?.w === 1 ? [t] : []))).toEqual(a.flatMap((q, t) => (q?.w === 1 ? [t] : []))); expect(b[20]).toEqual(a[20]); expect(n(b)).toBeGreaterThan(n(a));
  });
  it("junto a la cara, o con la otra mano, no hay contacto", () => { expect(faceTrack(frames(0.12), 1, "right")).toEqual([]); expect(faceTrack(frames(), 1, "left")).toEqual([]); });
  it("solo se usa con su paso, y no toca los huesos", () => {
    const f = frames(), skin = { right: faceTrack(f, 1, "right") }, a = videoPoses(f, 1), b = videoPoses(f, 1, VIDEO_STEPS, [], undefined, skin), c = videoPoses(f, 1, { ...VIDEO_STEPS, skin: true }, [], undefined, skin);
    expect(b).toEqual(a); expect(c.map((p) => p.rot)).toEqual(a.map((p) => p.rot)); expect(c[20].skin).toEqual({ right: skin.right[20] }); expect(c[0].skin).toBeUndefined();
    expect(videoPoses(f, 1, { ...VIDEO_STEPS, skin: true })).toEqual(a);
  });
  it("el hombro solo puede ceder con su paso y durante el contacto, y viaja con la pose (D-I8-51)", () => {
    const f = frames(), skin = { right: faceTrack(f, 1, "right") }, on = { ...VIDEO_STEPS, skin: true, shoulder: true }, a = videoPoses(f, 1, { ...VIDEO_STEPS, skin: true }, [], undefined, skin), b = videoPoses(f, 1, on, [], undefined, skin);
    expect(b.map((p) => !!p.shoulder)).toEqual(a.map((p) => !!p.skin)); expect(b.map(({ shoulder: _, ...p }) => p)).toEqual(a); expect(videoPoses(f, 1, on).some((p) => p.shoulder)).toBe(false);
    const p = b[20], r = restPose(); expect(clonePose(p).shoulder).toBe(1); expect(mirrorPose(p).shoulder).toBe(1); expect(slerpPose(p, r, 0.25).shoulder).toBe(0.75); expect(slerpPose(r, p, 0.25).shoulder).toBe(0.25);
    for (const q of [clonePose(r), mirrorPose(r), slerpPose(r, r, 0.5)]) expect("shoulder" in q).toBe(false);
  });
  it("se copia, se espeja con la mano y se mezcla poco a poco", () => {
    const s: FaceTouch = { tips: [8, 12], at: [0.5, -0.4], w: 1 }, p = { ...restPose(), skin: { right: s } }, r = restPose();
    expect(clonePose(p).skin).toEqual({ right: s }); expect(mirrorPose(p).skin).toEqual({ left: { ...s, at: [-0.5, -0.4] }, right: undefined }); expect(mirrorPose(mirrorPose(p)).skin?.right).toEqual(s);
    expect(slerpPose(p, r, 0.25).skin?.right).toEqual({ ...s, w: 0.75 }); expect(slerpPose(r, p, 0.25).skin?.right).toEqual({ ...s, w: 0.25 });
    expect(slerpPose(p, { ...r, skin: { right: { ...s, at: [0.1, 0] } } }, 0.5).skin?.right?.at.map((x) => +x.toFixed(3))).toEqual([0.3, -0.2]);
    for (const q of [clonePose(r), mirrorPose(r), slerpPose(r, r, 0.5)]) expect("skin" in q).toBe(false);
  });
});
