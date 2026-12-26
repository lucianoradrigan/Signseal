/**
 * Banco de palabras (D-PN-13): corre el `WordsEngine` de la app en Node, sin copiar nada de él. Solo se reemplazan la cámara, el reloj
 * (`performance.now` va con la hora del cuadro) y el proceso que corre M2, que aquí es onnxruntime-node.
 */
import { closeSync, openSync, readFileSync, readSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fromJson, type Manifest, ONLINE_CONFIG, preprocess, sample96, segmentActivity } from "@signseal/asl-core";
import { type CameraHandle, type Runtime, TimeResampler, WordsEngine, type WordResultEv } from "@signseal/vision";

export const RAIZ = process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset";
export const PAQUETE = process.env.SIGNSEAL_MODELS_DIR ?? path.join(RAIZ, "release", "modelos-v1.0.1");
export const DATOS = path.join(RAIZ, "derived", "palabras_n02");
export const manifiesto = (): Manifest => JSON.parse(readFileSync(path.join(PAQUETE, "manifest.json"), "utf8"));
export const NADA = 205, CLASES = 206, K = 132;

/** `off` y `T`: dónde empieza y cuántos cuadros tiene, en el archivo de puntos */
export interface Intento { id: string; persona: string; mitad: "elige" | "comprueba"; y: number; off: number; T: number; /** qué cuadros de la cámara, a 30 por segundo, son los que hay; sin él, todos */ idx?: number[] }
export interface Fuente { w: number; h: number; items: Intento[] }
export type Cuadro = Float32Array;

// ------------------------------------------------------------------ datos
export const fuente = (nombre: string): Fuente => JSON.parse(readFileSync(path.join(DATOS, `${nombre}.json`), "utf8"));
/** Lector de un archivo de puntos en float16 (x, y, z), sin cargarlo entero. */
export function lector(nombre: string) {
  const fd = openSync(path.join(DATOS, `${nombre}.f16`), "r"), B = K * 3 * 2;
  return {
    leer(it: Pick<Intento, "off" | "T">): Cuadro[] {
      const buf = Buffer.alloc(it.T * B); readSync(fd, buf, 0, buf.length, it.off * B);
      const v = new Float16Array(buf.buffer, buf.byteOffset, it.T * K * 3);
      return Array.from({ length: it.T }, (_, t) => {
        const f = new Float32Array(K * 4);
        for (let k = 0; k < K; k++) { for (let c = 0; c < 3; c++) f[k * 4 + c] = v[(t * K + k) * 3 + c]; f[k * 4 + 3] = f[k * 4] === f[k * 4] ? 1 : NaN; }
        return f;
      });
    },
    cerrar: () => closeSync(fd),
  };
}

/** Azar reproducible (mulberry32), con semilla de texto. */
export function azar(semilla: string): () => number {
  let a = 2166136261;
  for (const c of semilla) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------------ manos y reposo
const hay = (f: Cuadro, k: number) => f[k * 4] === f[k * 4];
export const conMano = (f: Cuadro) => hay(f, 0) || hay(f, 21);
/** La mano que más se mueve en el intento; a igual movimiento, la que más se ve. Es la regla de `assignHandedness`. */
export function manoDe(x: Cuadro[]): "left" | "right" {
  const m = [0, 0], n = [0, 0];
  [0, 21].forEach((k, i) => x.forEach((f, t) => {
    if (!hay(f, k)) return;
    n[i]++;
    if (t && hay(x[t - 1], k)) m[i] += Math.hypot(f[k * 4] - x[t - 1][k * 4], f[k * 4 + 1] - x[t - 1][k * 4 + 1]);
  }));
  return m[0] === m[1] ? (n[0] > n[1] ? "left" : "right") : m[0] > m[1] ? "left" : "right";
}
/** Hombros en unidades de alto de imagen: altura media y ancho. */
function hombros(f: Cuadro, a: number) {
  const l = 53 * 4, r = 54 * 4;
  return { y: (f[l + 1] + f[r + 1]) / 2, w: Math.hypot((f[l] - f[r]) * a, f[l + 1] - f[r + 1]) };
}
/** El mismo cuerpo con los brazos abajo: sin manos y con las muñecas de la pose bajo la zona del segmentador. */
export function reposo(f: Cuadro, a: number): Cuadro {
  const g = f.slice(), s = hombros(f, a);
  g.fill(NaN, 0, 42 * 4);
  for (let p = 15; p <= 22; p++) g[(42 + p) * 4 + 1] = s.y + 1.8 * s.w;
  return g;
}
/** El cuadro con las manos (y las muñecas de la pose) bajadas una fracción `u` del camino hasta el reposo. */
function bajada(f: Cuadro, a: number, u: number): Cuadro {
  const g = f.slice(), s = hombros(f, a), ys = [0, 21].filter((k) => hay(f, k)).map((k) => f[k * 4 + 1]);
  const d = u * Math.max(0, s.y + 1.3 * s.w - Math.min(...ys, Infinity));
  if (!(d > 0) || d === Infinity) return g;
  for (const k of [...Array(42).keys(), ...Array.from({ length: 8 }, (_, p) => 57 + p)]) g[k * 4 + 1] += d;
  return g;
}

/** Lo mismo que `flujo` cuando el video ya se extrajo a menos de 30 cuadros por segundo: el reposo va al mismo paso. Devuelve también qué cuadro de la cámara es cada uno. */
export function flujoLento(x: Cuadro[], idx: number[], a: number): { cuadros: Cuadro[]; camara: number[] } {
  const paso = idx.length > 1 ? (idx.at(-1)! - idx[0]) / (idx.length - 1) : 1, n = Math.round(30 / paso);
  const antes = Array.from({ length: n }, (_, i) => Math.round(30 - (n - i) * paso)), despues = Array.from({ length: n }, (_, i) => Math.round(30 + idx.at(-1)! + (i + 1) * paso));
  return { cuadros: [...antes.map(() => reposo(x[0], a)), ...x, ...despues.map(() => reposo(x.at(-1)!, a))], camara: [...antes, ...idx.map((i) => 30 + i), ...despues] };
}

export type Entrada = "reposo" | "transicion" | "nada";
/** Lo que vería la cámara a 30 cuadros por segundo: 1 s de reposo, el intento y 1 s de reposo (D-PN-13.5). */
export function flujo(x: Cuadro[], a: number, entrada: Entrada = "reposo"): Cuadro[] {
  const ultimo = x.at(-1)!, R = 30, S = 9;
  const antes = entrada === "nada" ? [] : Array(R).fill(reposo(x[0], a)), despues = Array(R).fill(reposo(ultimo, a));
  if (entrada !== "transicion") return [...antes, ...x, ...despues];
  const sube = Array.from({ length: S }, (_, i) => bajada(x[0], a, 1 - i / S)), baja = Array.from({ length: S }, (_, i) => bajada(ultimo, a, (i + 1) / S));
  return [...antes, ...sube, ...x, ...baja, ...despues];
}
/** Qué cuadros de una cámara a 30 alcanza a procesar una máquina de `fps`: el más cercano a cada instante. `fase`, de 0 a 1. */
export function elegidos(n: number, fps: number, fase = 0): number[] {
  if (fps >= 30) return Array.from({ length: n }, (_, i) => i);
  const paso = 30 / fps, out: number[] = [];
  for (let t = fase * paso; ; t += paso) { const i = Math.round(t); if (i >= n) return out; if (i !== out.at(-1)) out.push(i); }
}

// ------------------------------------------------------------------ motor
export interface Lectura { estado: "ok" | "sin_sena" | "sin_cara"; probs: Float32Array | null; alt: Float32Array | null; seg: [number, number] | null; cuadros: number; cara: number }
type Sesion = { run: (f: Record<string, unknown>) => Promise<Record<string, { data: Float32Array }>> };

export async function abrirM2(modelo = path.join(PAQUETE, "modelos", "m2_palabras_v4.onnx")) {
  const ort = createRequire(path.resolve(process.env.SIGNSEAL_WEB ?? ".", "../../packages/asl-core/package.json"))("onnxruntime-node");
  const s: Sesion = await ort.InferenceSession.create(modelo, { intraOpNumThreads: 1, interOpNumThreads: 1 });
  return async (features: Float32Array, valid: Uint8Array) =>
    (await s.run({ features: new ort.Tensor("float32", features, [1, 96, 174, 3]), valid: new ort.Tensor("bool", valid, [1, 96]) })).probs.data;
}
export type M2 = Awaited<ReturnType<typeof abrirM2>>;

/** Rasgos sin la mano que no firma, que tras el espejo siempre es la izquierda (`--mask-left` de v4). null si no aparece. */
function sinOtraMano(f: Float32Array): Float32Array | null {
  let vista = false; const g = f.slice();
  for (let t = 0; t < 96; t++) for (const o of [0, K]) for (let k = o; k < o + 21; k++) {
    const b = (t * 174 + k) * 3;
    if (g[b] === g[b]) vista = true;
    g[b] = g[b + 1] = g[b + 2] = NaN;
  }
  return vista ? g : null;
}

/**
 * Dos rejillas que la app no tiene, para saber cuánto pesa la suya (`TimeResampler`), que borra un punto si falta en alguno de los dos cuadros vecinos.
 * `identidad`: cada cuadro pasa tal cual (solo a 30 por segundo). `guarda`: si falta en uno, vale el del cuadro más cercano.
 */
class Identidad extends TimeResampler { private n = 0; override push(_: number, f: Float32Array) { this.n++; return [f.slice()]; } override get t() { return ((this.n - 1) * 1000) / 30; } }
class Guarda extends TimeResampler {
  private ant: { ts: number; f: Float32Array } | null = null; private cero = 0; private m = 0;
  override push(ts: number, f: Float32Array) {
    const a = this.ant; this.ant = { ts, f };
    if (!a) { this.cero = ts; this.m = 1; return [f.slice()]; }
    const out: Float32Array[] = [];
    for (; this.cero + (this.m * 1000) / 30 <= ts + 1e-6; this.m++) {
      const w = Math.min(1, Math.max(0, (this.cero + (this.m * 1000) / 30 - a.ts) / (ts - a.ts)));
      out.push(ts - a.ts > 250 ? new Float32Array(f.length).fill(NaN) : f.map((v, i) => { const u = a.f[i], hu = u === u, hv = v === v; return hu && hv ? (1 - w) * u + w * v : w < 0.5 ? u : v; }));
    }
    return out;
  }
  override get t() { return this.cero + ((this.m - 1) * 1000) / 30; }
}
export type Rejilla = "app" | "identidad" | "guarda";

export interface Opciones { rejilla?: Rejilla; w: number; h: number; mano: "left" | "right"; objetivo?: number; ts?: number[]; segunda?: boolean; /** el tiempo se agota en el último cuadro, sin añadir ninguno */ corte?: boolean }
/** Un intento, del primer cuadro al resultado, como en la app. `ts`: hora de cada cuadro en ms; por defecto, a 30 por segundo. */
export async function intento(man: Manifest, m2: M2, cuadros: Cuadro[], o: Opciones): Promise<Lectura> {
  let reloj = 0, alt: Float32Array | null = null;
  const antes = Object.getOwnPropertyDescriptor(globalThis.performance, "now");
  Object.defineProperty(globalThis.performance, "now", { value: () => reloj, configurable: true, writable: true });
  try {
    const nada = () => {}, meter = { frame: nada, sample: nada, set: nada, drop: nada, t: { fps: 30 } };
    const rt = { manifest: man, meter, vision: { onLandmarks: nada, busy: 0, send: nada }, infer: {
      run: async (_: string, f: Record<string, { data: Float32Array | Uint8Array }>) => {
        const x = f.features.data as Float32Array, v = f.valid.data as Uint8Array;
        if (o.segunda) { const y = sinOtraMano(x); if (y) alt = Float32Array.from(await m2(y, v)); }
        return { ms: 0, outputs: { probs: { data: Float32Array.from(await m2(x, v)) } } };
      } } } as unknown as Runtime;
    const e = new WordsEngine(rt, { width: o.w, height: o.h, video: {} } as CameraHandle, { dominant: o.mano });
    if (o.rejilla && o.rejilla !== "app") (e as unknown as { res: TimeResampler }).res = o.rejilla === "guarda" ? new Guarda(30) : new Identidad(30);
    let r: WordResultEv | null = null, oye = true, listo = nada;
    const fin = new Promise<void>((f) => { listo = f; });
    e.onResult((x) => { r = x; listo(); }); e.onFrame((f) => { oye = f.listening; });
    e.begin(o.objetivo ?? 0, 1);
    const dar = (f: Cuadro, ts: number) => e.receive({ type: "landmarks", seq: 0, ts, w: o.w, h: o.h, ms: 0, frame: f });
    let ts = 0;
    for (let i = 0; i < cuadros.length && oye; i++) { ts = o.ts?.[i] ?? (i * 1000) / 30; reloj = o.corte && i === cuadros.length - 1 ? 1e5 : ts; dar(cuadros[i], ts); }
    // la seña no se cerró: la app sigue esperando hasta su límite
    if (oye) { reloj = ts + 1e5; dar(cuadros.at(-1)!, ts + 34); }
    await fin;
    const q = r! as WordResultEv;
    return { estado: q.probs ? "ok" : q.segment ? "sin_cara" : "sin_sena", probs: q.probs, alt, seg: q.segment ? [q.segment[0], q.segment[1]] : null, cuadros: q.frames, cara: q.faceRate };
  } finally { if (antes) Object.defineProperty(globalThis.performance, "now", antes); else delete (globalThis.performance as { now?: unknown }).now; }
}

/** El intento entero, sin segmentar ni reposo: lo más que M2 puede dar con ese clip. Con `recorte`, el tramo del segmentador, como al entrenar. */
export async function entero(m2: M2, x: Cuadro[], o: Opciones, recorte = false): Promise<Lectura> {
  const seq = x.map((f) => Array.from({ length: K }, (_, k) => [f[k * 4], f[k * 4 + 1], f[k * 4 + 2], f[k * 4 + 3]]));
  const pre = preprocess(seq, { fps: 30, width: o.w, height: o.h, dominant_hand: o.mano }, ONLINE_CONFIG), n = pre.features.length;
  let [a, b] = recorte ? segmentActivity(pre.features, 30) : [0, n];
  if (b <= a) [a, b] = [0, n];
  const s = sample96(pre.features.slice(a, b));
  return { estado: "ok", probs: Float32Array.from(await m2(s.features, s.valid)), alt: null, seg: [a, b], cuadros: pre.features.length, cara: 1 };
}

/** Casos dorados del paquete por el mismo camino que un intento (D-PN-13.14): diferencia de segmento y de probabilidades contra Python. */
export async function dorados(man: Manifest, m2: M2) {
  const g = JSON.parse(readFileSync(path.join(PAQUETE, "spec/golden/golden_v101/palabras_e2e.json"), "utf8"));
  const out: { caso: string; segmento: boolean; dif: number }[] = [];
  for (const c of g.cases) {
    const m = c.meta, x = (fromJson(c.input) as number[][][]).map((f) => Float32Array.from(f.flat()));
    const o = { w: m.width ?? 540, h: m.height ?? 960, mano: m.dominant_hand ?? "right", objetivo: c.expected.target } as Opciones;
    const q = await intento(man, m2, x, { ...o, corte: true, rejilla: "identidad" });
    const dif = q.probs ? Math.max(...q.probs.map((v, i) => Math.abs(v - c.expected.probs[i]))) : Infinity;
    out.push({ caso: c.name, segmento: q.seg?.[0] === c.expected.segment[0] && q.seg?.[1] === c.expected.segment[1], dif });
  }
  return out;
}
