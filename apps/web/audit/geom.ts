/** Geometría del banco de medición (I8 T05). Sin dependencias y aparte de la de asl-core: no hereda sus errores. */
export type P3 = [number, number, number];
export type Tri = [number, number, number];
export type Lado = "left" | "right";
/** piel de una mano ya deformada; `parte` = dedo × 4 + falange (dedo 0 = palma, 1–5 = pulgar…meñique) */
export interface Malla { pos: P3[]; parte: ArrayLike<number>; tris: Tri[] }

export const DEG = 180 / Math.PI;
export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: P3, b: P3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: P3, k: number): P3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: P3) => Math.hypot(a[0], a[1], a[2]);
export const uni = (a: P3): P3 => { const l = len(a); return l > 1e-12 ? mul(a, 1 / l) : [0, 0, 0]; };
export const dist = (a: P3, b: P3) => len(sub(a, b));
/** ángulo entre dos direcciones, en grados */
export const ang = (a: P3, b: P3) => Math.acos(Math.max(-1, Math.min(1, dot(uni(a), uni(b))))) * DEG;

export const mediana = (xs: number[]) => cuantil(xs, 0.5);
export function cuantil(xs: number[], q: number): number {
  const s = xs.filter(Number.isFinite).sort((a, b) => a - b);
  if (!s.length) return NaN;
  const i = (s.length - 1) * q, a = Math.floor(i);
  return s[a] + (s[Math.min(s.length - 1, a + 1)] - s[a]) * (i - a);
}

/** marco de la palma: y = muñeca → nudillo del medio, x = hacia el índice, n = hacia donde mira la palma. L = largo */
export interface Marco { o: P3; x: P3; y: P3; n: P3; L: number }
export function marcoPalma(H: P3[], lado: Lado): Marco {
  const y0 = sub(H[9], H[0]), L = len(y0), y = uni(y0), t = sub(H[5], H[17]);
  const x = uni(sub(t, mul(y, dot(t, y)))), z = cross(x, y);
  return { o: H[0], x, y, n: lado === "right" ? z : mul(z, -1), L };
}
/** coordenadas de un punto en el marco de la palma, en largos de palma */
export const enPalma = (m: Marco, p: P3): P3 => { const d = sub(p, m.o); return [dot(d, m.x) / m.L, dot(d, m.y) / m.L, dot(d, m.n) / m.L]; };

/** distancia mínima entre dos nubes de vértices (piel contra piel); la separación entre vértices vecinos es ≈ 2 mm */
export function distNubes(A: P3[], B: P3[]): number {
  if (!A.length || !B.length) return NaN;
  let m = Infinity;
  for (const a of A) for (const b of B) { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2], d = x * x + y * y + z * z; if (d < m) m = d; }
  return Math.sqrt(m);
}

/** qué parte de la mano se ve en cada píxel, mirando desde `hacia` (dirección de la mano a la cámara), sin perspectiva */
export interface Vista { W: number; parte: Int16Array; z: Float32Array; capas: Float32Array[]; px: number }
/**
 * Dibuja la mano por partes. `parte`: la más cercana (−1 = fondo). `capas[d]`: profundidad del dedo d en cada píxel aunque
 * otro lo tape (−Infinity si no está). `px`: tamaño del píxel en metros.
 */
export function dibujar(M: Malla, hacia: P3, arriba: P3, W = 220): Vista {
  const f = uni(hacia), r = uni(cross(arriba, f)), u = cross(f, r);
  const Q = M.pos.map((p): P3 => [dot(p, r), dot(p, u), dot(p, f)]);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const q of Q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const px = Math.max(x1 - x0, y1 - y0) / (W - 4);
  const parte = new Int16Array(W * W).fill(-1), z = new Float32Array(W * W).fill(-Infinity);
  const capas = Array.from({ length: 6 }, () => new Float32Array(W * W).fill(-Infinity));
  const P = Q.map((q): P3 => [(q[0] - x0) / px + 2, (y1 - q[1]) / px + 2, q[2]]);
  for (const [a, b, c] of M.tris) {
    const A = P[a], B = P[b], C = P[c], den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
    if (Math.abs(den) < 1e-9) continue;
    const pt = M.parte[a], capa = capas[pt >> 2];
    for (let y = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))); y <= Math.min(W - 1, Math.max(A[1], B[1], C[1])); y++)
      for (let x = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))); x <= Math.min(W - 1, Math.max(A[0], B[0], C[0])); x++) {
        const i = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (y - C[1])) / den, j = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (y - C[1])) / den, k = 1 - i - j;
        if (i < -1e-6 || j < -1e-6 || k < -1e-6) continue;
        const d = i * A[2] + j * B[2] + k * C[2], n = y * W + x;
        if (d > capa[n]) capa[n] = d;
        if (d > z[n]) { z[n] = d; parte[n] = pt; }
      }
  }
  return { W, parte, z, capas, px };
}
/** píxel [columna, fila] y profundidad de un punto en una vista ya dibujada con los mismos `hacia` y `arriba` */
export function enVista(v: Vista, M: Malla, p: P3, hacia: P3, arriba: P3): [number, number, number] {
  const f = uni(hacia), r = uni(cross(arriba, f)), u = cross(f, r);
  const o = (origen.get(v) ?? origen.set(v, [Math.min(...M.pos.map((q) => dot(q, r))), Math.max(...M.pos.map((q) => dot(q, u)))]).get(v)!);
  const lim = (x: number) => Math.max(0, Math.min(v.W - 1, Math.round(x)));
  return [lim((dot(p, r) - o[0]) / v.px + 2), lim((o[1] - dot(p, u)) / v.px + 2), dot(p, f)];
}
const origen = new WeakMap<Vista, [number, number]>();
/** distancia mínima entre dos segmentos */
export function entreSegmentos(p1: P3, q1: P3, p2: P3, q2: P3): number {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b, lim = (x: number) => Math.max(0, Math.min(1, x));
  let s = den > 1e-12 ? lim((b * f - c * e) / den) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = lim(-c / a); } else if (t > 1) { t = 1; s = lim((b - c) / a); }
  return dist(add(p1, mul(d1, s)), add(p2, mul(d2, t)));
}
/** de la silueta del dedo `d` (falanges desde `desde`), cuánto se ve (0–1); NaN si no hay silueta */
export function visible(M: Malla, v: Vista, d: number, hacia: P3, arriba: P3, desde = 1): number {
  const solo = dibujarParte(M, v, hacia, arriba, (p) => p >> 2 === d && (p & 3) >= desde);
  let t = 0, k = 0;
  for (let n = 0; n < solo.length; n++) if (solo[n]) { t++; if (v.parte[n] >> 2 === d && (v.parte[n] & 3) >= desde) k++; }
  return t ? k / t : NaN;
}
function dibujarParte(M: Malla, v: Vista, hacia: P3, arriba: P3, si: (p: number) => boolean): Uint8Array {
  const f = uni(hacia), r = uni(cross(arriba, f)), u = cross(f, r), W = v.W, out = new Uint8Array(W * W);
  let x0 = Infinity, y1 = -Infinity;
  for (const p of M.pos) { x0 = Math.min(x0, dot(p, r)); y1 = Math.max(y1, dot(p, u)); }
  const P = (i: number) => [(dot(M.pos[i], r) - x0) / v.px + 2, (y1 - dot(M.pos[i], u)) / v.px + 2];
  for (const [a, b, c] of M.tris) {
    if (!si(M.parte[a])) continue;
    const A = P(a), B = P(b), C = P(c), den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
    if (Math.abs(den) < 1e-9) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))); y <= Math.min(W - 1, Math.max(A[1], B[1], C[1])); y++)
      for (let x = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))); x <= Math.min(W - 1, Math.max(A[0], B[0], C[0])); x++) {
        const i = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (y - C[1])) / den, j = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (y - C[1])) / den;
        if (i >= -1e-6 && j >= -1e-6 && 1 - i - j >= -1e-6) out[y * W + x] = 1;
      }
  }
  return out;
}
/** píxeles donde el dedo `a` tapa al dedo `b` (los dos están y `a` queda delante), en largos de palma al cuadrado × 100 */
export function tapa(v: Vista, a: number, b: number, L: number): number {
  let k = 0;
  const A = v.capas[a], B = v.capas[b];
  for (let n = 0; n < A.length; n++) if (A[n] > -Infinity && B[n] > -Infinity && A[n] > B[n]) k++;
  return (k * v.px * v.px * 100) / (L * L);
}
