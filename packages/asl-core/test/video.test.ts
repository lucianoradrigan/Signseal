/** I8 (T10, D-I8-24): pasos de limpieza de las señas de video, apagados en la app. Landmarks sintéticos: sin datos de nadie. */
import { describe, expect, it } from "vitest";
import { avatarHandPoints, BONE_INDEX as BI, faceSurface, fk, HEAD_NOSE, type RigPose, solveSequence, VIDEO_STEPS, videoPoses, type VideoSteps } from "../src";

const K = 132, T = 40, OFF: VideoSteps = { filter: false, contact: false, shapes: false, soft: false, depth: false, face: false, skin: false, shoulder: false, hands: false, entry: false, high: false };
/** persona de frente; la mano derecha, plana, sube al mentón, se queda quieta (cuadros 15 a 25) y baja. `lejos`: se queda junto a la cara */
function frames(lejos = 0): Float32Array {
  const f = new Float32Array(T * K * 4).fill(NaN);
  for (let t = 0; t < T; t++) {
    const put = (k: number, x: number, y: number, z = 0) => f.set([x, y, z, 1], (t * K + k) * 4), w = t < 15 ? t / 15 : t > 25 ? (40 - t) / 15 : 1;
    put(42, 0.5, 0.25, -0.1); put(49, 0.55, 0.24); put(50, 0.45, 0.24); put(53, 0.65, 0.45); put(54, 0.35, 0.45); put(55, 0.7, 0.65); put(56, 0.3, 0.65); put(65, 0.6, 0.9); put(66, 0.4, 0.9);
    for (let j = 0; j < 65; j++) put(67 + j, 0.5 + 0.03 * Math.cos(j), 0.25 + 0.03 * Math.sin(j));
    put(67 + 61, 0.5, 0.13); put(67 + 62, 0.5, 0.33); put(67 + 63, 0.43, 0.23); put(67 + 64, 0.57, 0.23);                       // óvalo de la cara
    const x0 = 0.47 - lejos, y0 = 0.7 - 0.28 * w; put(58, x0, y0);
    for (let j = 0; j < 21; j++) { const d = j ? Math.ceil(j / 4) : 0, s = j ? ((j - 1) % 4) + 1 : 0; put(21 + j, x0 + (j ? 0.015 * (d - 1) + 0.008 * s : 0), y0 - (j ? 0.06 + 0.026 * s : 0), -0.002 * s); }
  }
  return f;
}
const hand = (p: RigPose) => avatarHandPoints(p, "right"), nose = (p: RigPose) => { const F = fk(p); return F.pos[BI.head].map((x, i) => x + HEAD_NOSE[i]); };

describe("señas de video: camino único detrás de una opción", () => {
  it("la app lo tiene apagado y así las poses son las de siempre", () => {
    expect(VIDEO_STEPS).toEqual(OFF);
    expect(videoPoses(frames(), 1)).toEqual(solveSequence(frames(), 1));
  });
  it("el contacto en profundidad acerca la mano a la cara sin moverla en el plano ni cambiar sus dedos", () => {
    const a = videoPoses(frames(), 1, OFF), b = videoPoses(frames(), 1, { ...OFF, depth: true }), t = 20, A = hand(a[t]), B = hand(b[t]), n = nose(b[t]);
    expect(Math.abs(A[0][2] - B[0][2])).toBeGreaterThan(0.005);                                                                // en esta postura el solver ya queda a 2 cm
    for (const k of [0, 1]) expect(B[0][k]).toBeCloseTo(A[0][k], 3);
    A.forEach((p, j) => p.forEach((x, k) => expect(B[j][k] - B[0][k]).toBeCloseTo(x - A[0][k], 3)));                          // la misma mano, corrida
    const gap = Math.min(...B.filter((p) => Math.abs(p[0] - n[0]) < 0.085 && p[1] - n[1] > -0.09).map((p) => p[2] - n[2] - faceSurface(p[0] - n[0], p[1] - n[1])));
    expect(gap).toBeGreaterThan(0.004); expect(gap).toBeLessThan(0.016);
    for (const u of [0, 5, 39]) expect(b[u].rot).toEqual(a[u].rot);                                                              // lejos del contacto no cambia nada
  });
  it("si la mano no está sobre la cara, no hace nada", () => {
    const f = frames(0.25);
    expect(videoPoses(f, 1, { ...OFF, depth: true })).toEqual(videoPoses(f, 1, OFF));
  });
  it("el filtro sin desfase no retrasa el movimiento", () => {
    const y = (ps: RigPose[]) => ps.map((p) => hand(p)[0][1]), raw = y(solveSequence(frames(), 1, 0)), err = (ps: RigPose[]) => y(ps).reduce((s, v, t) => s + (t > 2 && t < 15 ? raw[t] - v : 0), 0) / 12;
    expect(err(videoPoses(frames(), 1, OFF))).toBeGreaterThan(0.002);                                                            // hoy va detrás al subir
    expect(Math.abs(err(videoPoses(frames(), 1, { ...OFF, soft: true })))).toBeLessThan(0.001);
  });
});
