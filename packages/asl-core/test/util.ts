import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";

export const DATA_ROOT = process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset";
export const PKG = process.env.SIGNSEAL_MODELS_DIR ?? join(DATA_ROOT, "release", "modelos-v1.0.1");
export const SPEC = join(PKG, "spec");
export const GOLD = join(SPEC, "golden");
export const hasPkg = existsSync(join(PKG, "manifest.json"));

export function load(rel: string): any {
  return JSON.parse(readFileSync(join(GOLD, rel), "utf8"));
}
export function nan(x: any): any {
  if (x === null) return NaN;
  if (Array.isArray(x)) return x.map(nan);
  return x;
}
/** compara arreglos anidados con NaN = null y tolerancia absoluta */
export function close(actual: any, expected: any, atol: number, path = "") {
  if (Array.isArray(expected)) {
    expect(Array.isArray(actual), `${path}: no es arreglo`).toBe(true);
    expect(actual.length, `${path}: largo`).toBe(expected.length);
    for (let i = 0; i < expected.length; i++) close(actual[i], expected[i], atol, `${path}[${i}]`);
    return;
  }
  const e = expected === null ? NaN : expected;
  const a = actual === null ? NaN : actual;
  if (e !== e || a !== a) { expect(a !== a && e !== e, `${path}: NaN ${a} vs ${e}`).toBe(true); return; }
  if (Math.abs(a - e) > atol) throw new Error(`${path}: |${a} − ${e}| = ${Math.abs(a - e)} > ${atol}`);
}
export function maxAbs(a: ArrayLike<number>, b: ArrayLike<number>) {
  let m = 0;
  for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d > m || d !== d) m = d !== d ? Infinity : d; }
  return m;
}
