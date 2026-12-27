/**
 * Lo que se ve en el video de referencia, en 2D. Cada mano tiene dos detecciones hechas por separado: MediaPipe Holistic
 * sobre el cuadro entero (la extracción original) y HandLandmarker sobre un recorte ampliado (el refinado del 22-12). Un punto
 * es medible solo donde las dos coinciden; ahí se usa su promedio. La z no se usa: no es fiable (rutina, §5).
 * Los videos tienen derechos reservados: de aquí no sale ningún landmark a un archivo versionado.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { decodeF16 } from "@/lib/signs";
import type { LpEntry } from "@/lib/lifeprint";
import { sinSupuestas } from "./ajuste_mano";
import { ang, type Lado, mediana, type P3, sub } from "./geom";

export const DATOS = process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset";
export const VIDEO = {
  alfabeto: path.join(DATOS, "referencias/alfabeto_ourberglife/abc_U6ZNfAl_9is.mp4"),
  lhts: (clip: string) => path.join(DATOS, "derived/learnhowtosign/clips", `${clip}.mp4`),
  lifeprint: (archivo: string) => path.join(DATOS, "videos/Signs", archivo),
};
export type P2 = [number, number];
/** `dobla`: cuánto doblan los landmarks las dos últimas articulaciones de índice…meñique (grados, con su profundidad). Solo sirve para no dar por estirado un dedo dudoso (D-I8-52) */
export interface ManoRef { p: P2[]; ok: boolean[]; dobla?: number[] }
/** `brazo`: el video muestra ese brazo; false si la muñeca no está o MediaPipe solo la supone (D-I8-44, D-I8-46 y D-I8-52) */
export interface CuadroRef { centro: P2; nariz: P2 | null; cara: { c: P2; rx: number; ry: number } | null; mano: Record<Lado, ManoRef | null>; brazo?: Record<Lado, boolean> }
/** `hombros`: ancho en el clip; `palma`: largo de palma de quien seña. Unidades: altos de imagen, con Y hacia arriba */
export interface Referencia { fps: number; hombros: number; palma: number; cuadros: CuadroRef[]; unaSola: boolean; /** la persona no está de frente: los hombros no sirven de escala */ girada: boolean; video: { archivo: string; t0: number } | null }

/** dos detecciones coinciden si difieren en menos de esto, en largos de palma (D-I8-10) */
export const ACUERDO = 0.3;
/** largo de palma / ancho de hombros de quien seña en cada canal: mediana del percentil 95 del largo en 2D (D-I8-10). `aasd`: los 100 tramos de su video (D-PN-18). `deafining`: sus tomas de frente (D-WH-01) */
const PROPORCION: Record<string, number> = { lifeprint: 0.328, lhts: 0.29, aasd: 0.34, deafining: 0.332, plantilla: 0.29 };
/** ancho de hombros / alto de cara de una persona de frente (mediana de los 1 943 clips con video), y cuánto puede variar (D-I8-10) */
const DE_FRENTE = 1.62, VARIA = 0.2;
const K = 132, POSE = 42, CARA = 67;

export function leerNpy(f: string): { d: Float32Array; T: number } {
  const b = readFileSync(f), v2 = b[6] >= 2, n = v2 ? b.readUInt32LE(8) : b.readUInt16LE(8), o = (v2 ? 12 : 10) + n;
  const h = b.subarray(v2 ? 12 : 10, o).toString("latin1"), T = Number(/'shape': \((\d+), 132, 4\)/.exec(h)?.[1]);
  if (!/'<f2'/.test(h) || /True/.test(h) || !T) throw new Error(`${f}: formato inesperado ${h}`);
  return { d: decodeF16(b.buffer.slice(b.byteOffset + o, b.byteOffset + b.length) as ArrayBuffer), T };
}

/** une una o dos detecciones [T,132,4] del mismo tramo */
export function unir(A: Float32Array, B: Float32Array | null, fps: number, aspect: number, proporcion: number): Omit<Referencia, "video"> {
  const T = Math.min(A.length, B?.length ?? Infinity) / (K * 4);
  const pt = (d: Float32Array, t: number, k: number): P2 | null => { const i = (t * K + k) * 4; return Number.isFinite(d[i]) ? [d[i] * aspect, -d[i + 1]] : null; };
  const S = mediana(Array.from({ length: T }, (_, t) => { const a = pt(A, t, POSE + 11), b = pt(A, t, POSE + 12); return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : NaN; }));
  const palma = S * proporcion;
  // el cuerpo de la primera detección con las manos de la segunda, como en los clips, sin lo que MediaPipe solo supone
  const junto = new Float32Array(A.subarray(0, T * K * 4)); if (B) for (let t = 0; t < T; t++) for (const h of [0, 21]) { const i = (t * K + h) * 4; if (B[i] === B[i]) junto.set(B.subarray(i, i + 84), i); }
  const limpio = sinSupuestas(junto, aspect).F, hay = (t: number, k: number) => limpio[(t * K + k) * 4] === limpio[(t * K + k) * 4];
  const dobla = (t: number, h: number) => { const q = (j: number): P3 => { const i = (t * K + h + j) * 4; return [junto[i] * aspect, -junto[i + 1], -junto[i + 2] * aspect]; }; return [5, 9, 13, 17].map((b) => { const u = sub(q(b + 1), q(b)), v = sub(q(b + 2), q(b + 1)), w = sub(q(b + 3), q(b + 2)); return ang(u, v) + ang(v, w); }); };
  const cuadros = Array.from({ length: T }, (_, t): CuadroRef => {
    const a = pt(A, t, POSE + 11), b = pt(A, t, POSE + 12);
    const mano = (h: number): ManoRef | null => {
      const p: P2[] = [], ok: boolean[] = [];
      for (let j = 0; j < 21; j++) {
        const x = pt(A, t, h + j), y = B ? pt(B, t, h + j) : x;
        if (!x && !y) return null;
        const u = x ?? y!, w = y ?? x!;
        p.push([(u[0] + w[0]) / 2, (u[1] + w[1]) / 2]);
        ok.push(!!x && !!y && Math.hypot(u[0] - w[0], u[1] - w[1]) <= ACUERDO * palma);
      }
      return { p, ok, dobla: dobla(t, h) };
    };
    const f = [61, 62, 63, 64].map((j) => pt(A, t, CARA + j));
    const cara = f.every(Boolean) ? { c: [(f[2]![0] + f[3]![0]) / 2, (f[0]![1] + f[1]![1]) / 2] as P2, rx: Math.abs(f[2]![0] - f[3]![0]) / 2, ry: Math.abs(f[0]![1] - f[1]![1]) / 2 } : null;
    return { centro: a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : [NaN, NaN], nariz: pt(A, t, POSE), cara, mano: { left: mano(0), right: mano(21) }, brazo: { left: hay(t, 0) || hay(t, POSE + 15), right: hay(t, 21) || hay(t, POSE + 16) } };
  });
  const frente = S / (2 * mediana(cuadros.map((c) => c.cara?.ry ?? NaN)));
  return { fps, hombros: S, palma, cuadros, unaSola: !B, girada: Math.abs(frente / DE_FRENTE - 1) > VARIA };
}

let tramos: Map<string, number> | null = null;
/**
 * `i0`: primer cuadro de un clip vuelto a extraer (T10); los demás lo sacan de los índices de su fuente. `ajustado_de`: el clip del que salió uno con la
 * mano ajustada (T11). La referencia es siempre la del original: medir lo ajustado contra sí mismo daría error cero
 */
export type Entrada = LpEntry & { clip?: string; archivo?: string; t0?: number; i0?: number; ajustado_de?: { file: string; i8?: boolean } };
export const original = (e: Entrada): Entrada => (e.ajustado_de ? { ...e, ...e.ajustado_de, i8: e.ajustado_de.i8 } : e);
const I8 = path.join(process.env.SIGNSEAL_WEB ?? process.cwd(), "public/avatars/private/i8/palabras/ref");
/** las dos detecciones de un clip con video; null si no están en esta máquina */
export function leerDetecciones(x: Entrada) {
  const e = original(x);
  const D = path.join(DATOS, "derived"), clave = path.basename(e.file, ".f16"), lh = e.fuente === "lhts";
  // una palabra nueva (T10) trae también su detección de cuerpo entero, ya recortada
  const propio = path.join(I8, `${clave}.holistic.npy`), crudo = e.i8 && existsSync(propio) ? propio : lh ? path.join(D, "learnhowtosign/landmarks", `${e.clip}.npy`) : path.join(D, "lifeprint_signs", `${e.video_id}.npy`);
  if (!existsSync(crudo)) return null;
  if (lh) tramos ??= new Map((JSON.parse(readFileSync(path.join(D, "learnhowtosign/tramos.json"), "utf8")) as { clip: string; i0?: number }[]).filter((x) => x.i0 !== undefined).map((x) => [x.clip, x.i0!]));
  const i0 = e.i8 ? e.i0 : lh ? tramos!.get(e.clip!) : Math.round(e.t0! * e.fps);
  if (i0 === undefined) return null;
  const A = leerNpy(crudo).d.subarray(...(crudo === propio ? [0] : [i0 * K * 4, (i0 + e.n) * K * 4])), fino = e.i8 ? path.join(I8, `${clave}.npy`) : path.join(D, "refinado_manos", e.fuente!, `${clave}.npy`);
  return { A, B: existsSync(fino) ? leerNpy(fino).d : null, i0 };
}
/** referencia de una palabra con video; null si sus landmarks no están en esta máquina */
export function refPalabra(e: Entrada): Referencia | null {
  const d = leerDetecciones(e);
  return d && { ...unir(d.A, d.B, e.fps, e.aspect, PROPORCION[e.fuente!]), video: { archivo: e.fuente === "lhts" ? VIDEO.lhts(e.clip!) : path.isAbsolute(e.archivo!) ? e.archivo! : VIDEO.lifeprint(e.archivo!), t0: d.i0 / e.fps } };
}
/** cada detección por separado, y la unión: para medir el ruido de la referencia (ruido.ts) */
export function detecciones(e: Entrada) {
  const d = leerDetecciones(e); if (!d?.B) return null;
  const u = (a: Float32Array, b: Float32Array | null) => ({ ...unir(a, b, e.fps, e.aspect, PROPORCION[e.fuente!]), video: null });
  // B trae las manos del refinado y nada más: el cuerpo y la cara salen de A
  const soloB = new Float32Array(d.A.subarray(0, Math.min(d.A.length, d.B.length))); for (let t = 0; t < soloB.length; t += K * 4) soloB.set(d.B.subarray(t, t + POSE * 4), t);
  return { a: u(d.A, null), b: u(soloB, null), junta: u(d.A, d.B) };
}
/** palabra sin video (plantilla asl-signs): sus propios landmarks, una sola detección */
export const refPlantilla = (f: Float32Array, aspect: number): Referencia => ({ ...unir(f, null, 30, aspect, PROPORCION.plantilla), video: null });

/** letras: mano del video del alfabeto. `img` en 2D (altos de imagen, Y arriba); `mundo` en 3D (metros, ejes del avatar) */
export interface RefLetra { t: number; img: P2[]; mundo: P3[]; palma: number; trazo: P2[][] | null }
/** cuadros del trazo dentro del tramo de J y Z en letras.json, vistos en el video: antes y después hay pausa o la letra vecina */
export const TRAZO: Record<string, [number, number]> = { J: [4, 24], Z: [27, 50] };
export function refLetras(): Record<string, RefLetra> | null {
  const f = path.join(DATOS, "derived/alfabeto_ourberglife/letras.json");
  if (!existsSync(f)) return null;
  const j = JSON.parse(readFileSync(f, "utf8")) as { aspect: number; letras: Record<string, { t?: number; t0?: number; t1?: number; img: number[][] | number[][][]; wor: number[][] | number[][][] }> };
  const xy = (q: number[]): P2 => [q[0] * j.aspect, -q[1]], w3 = (q: number[]): P3 => [q[0], -q[1], -q[2]];
  return Object.fromEntries(Object.entries(j.letras).map(([L, e]) => {
    const mov = e.t === undefined, [a, b] = TRAZO[L] ?? [0, 0], I = (mov ? (e.img as number[][][]).slice(a, b + 1) : [e.img]) as number[][][], W = (mov ? (e.wor as number[][][]).slice(a, b + 1) : [e.wor]) as number[][][];
    // escala imagen/mundo, por mínimos cuadrados sobre la mano entera; la del trazo es la mediana de sus cuadros
    const esc = I.map((im, t) => { let a = 0, b = 0; im.forEach((q, k) => { const p = xy(q), p0 = xy(im[0]), m = W[t][k], m0 = W[t][0]; for (const [u, v] of [[p[0] - p0[0], m[0] - m0[0]], [p[1] - p0[1], -(m[1] - m0[1])]]) { a += u * v; b += v * v; } }); return a / b; });
    const largo = W.map((w) => Math.hypot(...[0, 1, 2].map((c) => w[9][c] - w[0][c])));
    return [L, { t: e.t ?? e.t0! + a / 30, img: I[0].map(xy), mundo: W[0].map(w3), palma: mediana(esc) * mediana(largo), trazo: mov ? I.map((im) => im.map(xy)) : null }];
  }));
}
