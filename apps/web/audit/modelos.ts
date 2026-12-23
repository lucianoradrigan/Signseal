/** S4: M1 (letras) y M2 (palabras) leen al avatar. Alarma de regresión, nunca prueba de que la seña es correcta (§5). */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { FR, type Frames, nFrames, wordAttemptFeatures } from "@signseal/asl-core";
import type { Cuadro } from "./avatar";
import { RELEASE, WEB } from "./catalogo";
import { dist, type P3 } from "./geom";

// onnxruntime-node es dependencia de asl-core, no de la app: se declara aquí lo poco que se usa
interface Sesion { run(e: Record<string, unknown>, salidas: string[]): Promise<Record<string, { data: Float32Array }>> }
interface Ort { Tensor: new (tipo: string, datos: unknown, forma: number[]) => unknown; InferenceSession: { create(f: string, o: object): Promise<Sesion> } }
export interface Lectura { top1: string; ok: boolean; puesto: number; p: number }
interface Manif { modelos: Record<string, { file: string; classes: string[]; none_index: number | null }> }

export async function cargarModelos() {
  const req = createRequire(path.join(WEB, "../../packages/asl-core/package.json")), ort = req("onnxruntime-node") as Ort;
  const man = JSON.parse(readFileSync(path.join(RELEASE, "manifest.json"), "utf8")) as Manif, o = { intraOpNumThreads: 1, interOpNumThreads: 1 };
  const m1 = man.modelos.m1_letras_v4, m2 = man.modelos.m2_palabras_v4;
  const s1 = await ort.InferenceSession.create(path.join(RELEASE, m1.file), o), s2 = await ort.InferenceSession.create(path.join(RELEASE, m2.file), o);
  const leer = (p: Float32Array, C: string[], i: number): Lectura => { let w = 0; p.forEach((x, k) => { if (x > p[w]) w = k; }); return { top1: C[w].replace("LETTER:", ""), ok: w === i, puesto: p.filter((x) => x > p[i]).length + 1, p: Math.round(p[i] * 1000) / 1000 }; };
  return {
    /** null: J y Z no están en M1 */
    async letra(L: string, H: P3[]): Promise<Lectura | null> {
      const i = m1.classes.indexOf(`LETTER:${L}`); if (i < 0) return null;
      const r = await s1.run({ hand: new ort.Tensor("float32", Float32Array.from(H.flatMap((p) => [p[0], -p[1], -p[2]])), [1, 21, 3]), mirror: new ort.Tensor("float32", Float32Array.of(0), [1]) }, ["probs"]);
      return leer(r.probs.data, m1.classes, i);
    },
    clase: (id: string, glosa: string) => { const i = m2.classes.indexOf(id); return i >= 0 ? i : m2.classes.indexOf(glosa); },
    async palabra(i: number, f: Frames, aspect: number): Promise<Lectura> {
      const seq = Array.from({ length: nFrames(f) }, (_, t) => Array.from({ length: FR / 4 }, (_, k) => Array.from(f.subarray(t * FR + k * 4, t * FR + k * 4 + 4))));
      const a = wordAttemptFeatures(seq, { fps: 30, width: aspect * 1000, height: 1000, source: "app" } as never).sample;
      const r = await s2.run({ features: new ort.Tensor("float32", a.features, [1, 96, 174, 3]), valid: new ort.Tensor("bool", a.valid, [1, 96]) }, ["probs"]);
      return leer(r.probs.data, m2.classes, i);
    },
  };
}
export type Modelos = Awaited<ReturnType<typeof cargarModelos>>;

/** los landmarks que daría el avatar: manos y brazos salen del GLB; el resto del cuerpo y la cara, del clip */
export function landmarksDe(C: Cuadro[], f: Frames, aspect: number): Frames {
  const o = new Float32Array(f), S = dist(C[0].brazo.left.hombro, C[0].brazo.right.hombro);
  for (let t = 0; t < Math.min(C.length, nFrames(f)); t++) {
    const b = t * FR, g = (k: number) => [o[b + k * 4] * aspect, o[b + k * 4 + 1]], a = g(53), d = g(54);
    if (![...a, ...d].every(Number.isFinite)) continue;
    const u = Math.hypot(a[0] - d[0], a[1] - d[1]) / S, c = C[t], m = [0, 1, 2].map((k) => (c.brazo.left.hombro[k] + c.brazo.right.hombro[k]) / 2), z0 = (a[0] + d[0]) / 2, z1 = (a[1] + d[1]) / 2;
    const pon = (k: number, p: P3, zr: number) => o.set([(z0 + (p[0] - m[0]) * u) / aspect, z1 - (p[1] - m[1]) * u, (-(p[2] - zr) * u) / aspect, 1], b + k * 4);
    (["left", "right"] as const).forEach((h, s) => {
      const q = c.mano[h], w = q[0];
      pon(53 + s, c.brazo[h].hombro, m[2]); pon(55 + s, c.brazo[h].codo, m[2]); pon(57 + s, w, m[2]); pon(59 + s, q[17], m[2]); pon(61 + s, q[5], m[2]); pon(63 + s, q[2], m[2]);
      if (Number.isFinite(f[b + s * 21 * 4])) q.forEach((p, j) => pon(s * 21 + j, p, w[2]));
    });
    const n = g(42), dx = (z0 + (c.nariz[0] - m[0]) * u - n[0]) / aspect, dy = z1 - (c.nariz[1] - m[1]) * u - n[1];
    if (Number.isFinite(dx)) for (let k = 42; k < 132; k++) if (k < 53 || k >= 67) { o[b + k * 4] += dx; o[b + k * 4 + 1] += dy; }
  }
  return o as Frames;
}
