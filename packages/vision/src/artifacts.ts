/**
 * Descarga verificada de artefactos: progreso, SHA-256 contra el manifiesto o index.json, y caché local por hash
 * (Cache Storage "signseal-artifacts-v1"; el service worker sirve la misma caché). Un archivo con otro hash se rechaza.
 */
import { assertCompatible, type Manifest, sha256Hex } from "@signseal/asl-core";

export const CACHE = "signseal-artifacts-v1";
export interface FileInfo { sha256: string; bytes: number; gzip: number; br: number }
export interface ArtifactIndex { package: string; preproc_version: string; ort: string; tasks_vision: string;
  runtime: { ort: string; tasks_vision: string }; files: Record<string, FileInfo> }
export class IntegrityError extends Error {}

export const BASE = "/artifacts/";
let idxP: Promise<ArtifactIndex> | null = null;
let manP: Promise<Manifest> | null = null;
export function loadIndex(): Promise<ArtifactIndex> {
  return (idxP ??= fetch(`${BASE}index.json`, { cache: "no-cache" }).then((r) => {
    if (!r.ok) throw new Error(`index.json: HTTP ${r.status}`);
    return r.json();
  }));
}
export function loadManifest(): Promise<Manifest> {
  return (manP ??= loadIndex().then(async (idx) => {
    const rel = `${idx.package}/manifest.json`;
    const r = await fetch(`${BASE}${rel}`, { cache: "no-cache" });
    const bytes = new Uint8Array(await r.arrayBuffer());
    const sha = idx.files[rel]?.sha256;
    if (sha && (await sha256Hex(bytes)) !== sha) throw new IntegrityError("manifest.json: SHA-256 distinto del de index.json");
    const m = JSON.parse(new TextDecoder().decode(bytes)) as Manifest;
    assertCompatible(m);                 // rechaza otro formato u otro preproc_version
    if (m.preproc_version !== idx.preproc_version) throw new IntegrityError("index.json y manifest.json no coinciden");
    return m;
  }));
}

export type Progress = (done: number, total: number) => void;

/** Descarga (o lee de la caché) y verifica. rel: ruta relativa a /artifacts/. */
export async function fetchVerified(rel: string, sha256: string, onProgress?: Progress, signal?: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  const url = `${BASE}${rel}`;
  const key = `${url}?sha256=${sha256}`;
  const cache = typeof caches !== "undefined" ? await caches.open(CACHE).catch(() => null) : null;
  const hit = cache ? await cache.match(key) : undefined;
  if (hit) {
    const b = new Uint8Array(await hit.arrayBuffer());
    if ((await sha256Hex(b)) === sha256) { onProgress?.(b.length, b.length); return b; }
    await cache!.delete(key);
  }
  const r = await fetch(url, { signal });
  if (!r.ok || !r.body) throw new Error(`${rel}: HTTP ${r.status}`);
  const total = Number(r.headers.get("Content-Length") ?? 0);
  const reader = r.body.getReader();
  const chunks: Uint8Array[] = [];
  let done = 0;
  for (;;) {
    const { value, done: end } = await reader.read();
    if (end) break;
    chunks.push(value); done += value.length;
    onProgress?.(done, Math.max(total, done));
  }
  const b = new Uint8Array(done);
  let o = 0;
  for (const c of chunks) { b.set(c, o); o += c.length; }
  const got = await sha256Hex(b);
  if (got !== sha256) throw new IntegrityError(`${rel}: SHA-256 ${got} ≠ ${sha256}; archivo rechazado`);
  if (cache) await cache.put(key, new Response(b, { headers: { "Content-Type": "application/octet-stream" } })).catch(() => {});
  return b;
}

export async function isCached(rel: string, sha256: string): Promise<boolean> {
  if (typeof caches === "undefined") return false;
  const c = await caches.open(CACHE);
  return !!(await c.match(`${BASE}${rel}?sha256=${sha256}`));
}
export async function clearCache() { if (typeof caches !== "undefined") await caches.delete(CACHE); }

/** Conjuntos de archivos por modo (los runtime comunes se cuentan una vez). */
export type Mode = "letters" | "words" | "turns";
export function bundleFor(mode: Mode, idx: ArtifactIndex, m: Manifest): string[] {
  const P = idx.package;
  const rt = [`${idx.runtime.ort}ort-wasm-simd-threaded.mjs`, `${idx.runtime.ort}ort-wasm-simd-threaded.wasm`,
    `${idx.runtime.tasks_vision}vision_wasm_module_internal.js`, `${idx.runtime.tasks_vision}vision_wasm_module_internal.wasm`];
  if (mode === "letters") return [...rt, `${P}/${m.extractor.hand_task.file}`, `${P}/${m.modelos.m1_letras_v4.file}`];
  if (mode === "words") return [...rt, `${P}/${m.extractor.holistic_task.file}`, `${P}/${m.modelos.m2_palabras_v4.file}`];
  return [...rt, `${P}/${m.extractor.holistic_task.file}`, `${P}/${m.modelos.unico_v4.file}`, `${P}/${m.modelos.ctc_deletreo_v5.file}`];
}
export function bundleSize(files: string[], idx: ArtifactIndex) {
  return files.reduce((s, f) => ({ bytes: s.bytes + idx.files[f].bytes, gzip: s.gzip + idx.files[f].gzip, br: s.br + idx.files[f].br }),
    { bytes: 0, gzip: 0, br: 0 });
}

/** Descarga un conjunto con progreso agregado. Devuelve los bytes por ruta. */
export async function fetchBundle(files: string[], idx: ArtifactIndex, onProgress?: Progress, signal?: AbortSignal) {
  const total = files.reduce((s, f) => s + idx.files[f].bytes, 0);
  const done: Record<string, number> = {};
  const out: Record<string, Uint8Array<ArrayBuffer>> = {};
  const inner = new AbortController();
  signal?.addEventListener("abort", () => inner.abort());
  await Promise.all(files.map(async (f) => {
    out[f] = await fetchVerified(f, idx.files[f].sha256, (d) => {
      done[f] = d;
      if (!inner.signal.aborted) onProgress?.(Object.values(done).reduce((a, b) => a + b, 0), total);
    }, inner.signal).catch((e) => { inner.abort(); throw e; });
  }));
  return out;
}
