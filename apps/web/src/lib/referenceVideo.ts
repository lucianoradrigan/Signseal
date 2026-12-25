/**
 * Comparador con el video de referencia (I8, T18; criterios en D-I8-62). El video no se reproduce: al abrirlo se decodifican los cuadros de la seña y
 * el reloj del reproductor elige cuál se ve, igual que elige la pose. Así no hay dos relojes que puedan separarse.
 * Los videos tienen derechos reservados: solo existen si esta máquina los tiene, y su servidor no los da a ninguna otra.
 */
import { nFrames, PLAYER_FPS } from "@signseal/asl-core";
import { hasCleanClip, type ClipLib, type PlayerClip, type Sequence } from "@/lib/playerPoses";

interface Index { clips?: Record<string, { v: string; i0: number; n: number; fps: number }>; letters?: Record<string, { v: string; at: number[] }> }
const DIR = "/avatars/private/video/";
let indexP: Promise<Index | null> | null = null;
const loadIndex = () => (indexP ??= fetch(`${DIR}index.json`, { cache: "no-store" }).then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? (r.json() as Promise<Index>) : null)).catch(() => null));

/** de qué cuadros del video sale cada clip; null en los que no tienen */
export type ClipSource = { v: string; at: (u: number) => number; frames: number[] } | null;
/** un cuadro del video: `v`, el archivo; `f`, su número */
export interface RefFrame { v: string; f: number }
export interface Reference { sources: ClipSource[]; at: (t: number) => RefFrame | null; frames: RefFrame[] }

const range = (a: number, n: number) => Array.from({ length: n }, (_, i) => a + i), clamp = (x: number, n: number) => Math.min(n - 1, Math.max(0, Math.round(x)));
export function sourceOf(c: PlayerClip, eff: PlayerClip, lib: ClipLib | null, idx: Index): ClipSource {
  const n = nFrames(eff.frames);
  if (c.kind === "letter") {
    const e = idx.letters?.[c.label.toUpperCase()]; if (!e) return null;
    return { v: e.v, frames: [...new Set(e.at)], at: (u) => e.at[clamp((u * (e.at.length - 1)) / Math.max(1, n - 1), e.at.length)] };
  }
  const e = c.file ? idx.clips?.[c.file] : undefined; if (!e) return null;
  // lo mismo que hicieron los landmarks: iguales, llevados a 30 por segundo o, con un clip limpio, estirados a su duración
  const k = n === e.n ? 1 : hasCleanClip(lib, c) ? (e.n - 1) / Math.max(1, n - 1) : e.fps / PLAYER_FPS;
  return { v: e.v, frames: range(e.i0, e.n), at: (u) => e.i0 + clamp(u * k, e.n) };
}
/** el cuadro del video de cada instante de la línea de tiempo; entre dos clips, el del más cercano */
export function referenceOf(tl: Pick<Sequence, "clips" | "segments">, clips: PlayerClip[], lib: ClipLib | null, idx: Index): Reference | null {
  const sources = clips.map((c, i) => sourceOf(c, tl.clips[i], lib, idx)); if (!sources.some(Boolean)) return null;
  const segs = tl.segments.filter((s) => !s.transition), frames = new Map<string, RefFrame>();
  for (const s of sources) for (const f of s?.frames ?? []) frames.set(`${s!.v}#${f}`, { v: s!.v, f });
  return { sources, frames: [...frames.values()], at: (t) => {
    let best = segs[0], d = Infinity; for (const g of segs) { const x = t < g.start ? g.start - t : t > g.end - 1 ? t - g.end + 1 : 0; if (x < d) { best = g; d = x; } }
    const s = best && sources[best.clip]; return s ? { v: s.v, f: s.at(Math.min(best.end - best.start - 1, Math.max(0, t - best.start))) } : null;
  } };
}
/** null sin preguntar a la red si ninguno de estos clips sale de un video de esta máquina; las letras, solo si aquí están las privadas */
export async function findReference(tl: Pick<Sequence, "clips" | "segments">, clips: PlayerClip[], lib: ClipLib | null): Promise<Reference | null> {
  if (!clips.some((c) => (c.kind === "letter" ? lib?.i8?.length : c.file))) return null;
  const idx = await loadIndex(); return idx && referenceOf(tl, clips, lib, idx);
}

export interface Frames { get: (r: RefFrame) => ImageBitmap | undefined; close: () => void; count: number }
/** lo que manda el worker: cuánto lleva, todos los cuadros o un error */
export type FromWorker = { progress: number } | { frames: { v: string; f: number; bitmap: ImageBitmap }[] } | { error: string };
/**
 * Decodifica esos cuadros en un worker: dibujar el avatar ocupa el hilo de la página y, sin GPU, abrir un video pasaba de 1 a 36 segundos.
 * Si se cancela, no queda ninguno en memoria.
 */
export function decodeFrames(want: RefFrame[], signal: AbortSignal, onProgress: (f: number) => void): Promise<Frames> {
  const out = new Map<string, ImageBitmap>(), close = () => { for (const b of out.values()) b.close(); out.clear(); };
  return new Promise((ok, no) => {
    const w = new Worker(new URL("./referenceVideo.worker.ts", import.meta.url), { type: "module" }), end = () => { w.terminate(); signal.removeEventListener("abort", stop); };
    const fail = (e: string) => { end(); close(); no(new Error(e)); }, stop = () => fail("cancelled");
    signal.addEventListener("abort", stop); if (signal.aborted) return stop();
    w.onerror = (e) => fail(e.message || "The video decoder stopped.");
    w.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if ("error" in data) return fail(data.error);
      if ("progress" in data) return onProgress(data.progress);
      for (const x of data.frames) out.set(`${x.v}#${x.f}`, x.bitmap);
      if (out.size < want.length) return fail(`${want.length - out.size} frames of the reference video could not be read.`);
      end();
      ok({ get: (r) => out.get(`${r.v}#${r.f}`), close, count: out.size });
    };
    w.postMessage({ dir: DIR, want });
  });
}
