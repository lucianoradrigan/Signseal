/** Utilidades numéricas mínimas con la semántica de numpy (NaN = ausente). */
export type Frame = number[][];          // [K, C]
export type Seq = number[][][];          // [T, K, C]

export const isNaNv = (v: number) => v !== v;

/** numpy.median: media de los dos centrales si n es par; NaN si vacío. */
export function median(a: number[]): number {
  const n = a.length;
  if (!n) return NaN;
  const s = Float64Array.from(a).sort();
  const m = n >> 1;
  return n % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function nanmedian(a: number[]): number {
  return median(a.filter((v) => v === v));
}

export function mean(a: number[]): number {
  let s = 0;
  for (const v of a) s += v;
  return a.length ? s / a.length : NaN;
}

export function clone(x: Seq): Seq {
  return x.map((f) => f.map((p) => p.slice()));
}

export function zerosBool(n: number, m: number): boolean[][] {
  return Array.from({ length: n }, () => new Array(m).fill(false));
}

export function hypot2(ax: number, ay: number): number {
  return Math.sqrt(ax * ax + ay * ay);
}

export const f32 = Math.fround;

/** argmax con el primer máximo (numpy.argmax). */
export function argmax(a: ArrayLike<number>): number {
  let b = 0;
  for (let i = 1; i < a.length; i++) if (a[i] > a[b]) b = i;
  return b;
}

/** convierte null → NaN en arreglos anidados de JSON */
export function fromJson(x: unknown): any {
  if (x === null) return NaN;
  if (Array.isArray(x)) return x.map(fromJson);
  return x;
}
