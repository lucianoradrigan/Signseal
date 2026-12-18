/**
 * Registro de intentos (I2.6): solo en este navegador (IndexedDB), desactivado por defecto, sale solo si la persona lo
 * exporta (.signseal-log.zip, esquema signseal-attempt-log/1). Nunca vídeo ni imágenes; landmarks solo con la casilla aparte.
 */
import type { Attempt, Candidate, Device, SignSealAttemptLogExportVersion1 as LogExport } from "@signseal/contracts";
import { ATTEMPT_LOG_SCHEMA } from "@signseal/contracts";
import { APP_VERSION, PACKAGE } from "./config";
import { isPhoneLike } from "./device";
import { zip } from "./zip";
import { useSettings } from "@/store/settings";

export type { Attempt, Candidate, LogExport };
const DB = "signseal-log", V = 1;
let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  return (dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open(DB, V);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore("attempts", { keyPath: "id" });
      d.createObjectStore("landmarks");
      d.createObjectStore("meta");
    };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
}
function tx<T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then((d) => new Promise<T>((res, rej) => {
    const t = d.transaction(store, mode); const r = f(t.objectStore(store));
    t.oncomplete = () => res(r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  }));
}

export function deviceInfo(): Device {
  const n = navigator as Navigator & { deviceMemory?: number };
  return { user_agent: n.userAgent, platform: (n as any).userAgentData?.platform ?? n.platform ?? "", cores: n.hardwareConcurrency ?? null,
    memory_gb: n.deviceMemory ?? null, screen: `${screen.width}x${screen.height}@${devicePixelRatio}`, phone_like: isPhoneLike(),
    isolated: !!globalThis.crossOriginIsolated };
}
const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
let session: string | null = null;
/** etiqueta de sesión (p. ej. el paso del test drive) que se añade a los intentos siguientes */
export const setLogSession = (s: string | null) => { session = s; };

export interface LandmarkPayload { frames: Float32Array[]; fps: number; width: number; height: number; source: "hand" | "holistic";
  window?: [number, number] | null; probs?: number[][] | null }
export type AttemptInput = Omit<Attempt, "id" | "ts" | "app_version" | "package" | "dominant_hand" | "landmarks" | "session"> & { landmarks?: LandmarkPayload | null };

/** Hand-only frames (21×3 por frame) → [T,132,4] con la mano en el hueco de la mano dominante declarada. */
export function handToFrames(raw: Float32Array[], dominant: "left" | "right"): Float32Array[] {
  const h0 = dominant === "left" ? 0 : 21;
  return raw.map((g) => {
    const f = new Float32Array(132 * 4).fill(NaN);
    if (g[0] === g[0]) for (let j = 0; j < 21; j++) f.set([g[j * 3], g[j * 3 + 1], g[j * 3 + 2], 1], (h0 + j) * 4);
    return f;
  });
}
/** top-5 y rango del objetivo a partir de probabilidades */
export function topK(p: ArrayLike<number>, labels: (i: number) => string, target: number | null, k = 5): { top5: Attempt["top5"]; target_rank: number | null } {
  const idx = Array.from(p, (v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]);
  return { top5: idx.slice(0, k).map(([v, i]) => ({ label: labels(i), p: Math.round(v * 1e5) / 1e5 })) as Attempt["top5"],
    target_rank: target !== null && target >= 0 ? idx.findIndex(([, i]) => i === target) + 1 : null };
}

/** Guarda un intento si el registro está activado. Devuelve el id (o null si no se guarda). */
export async function logAttempt(a: AttemptInput): Promise<string | null> {
  const s = useSettings.getState();
  if (!s.logAttempts || typeof indexedDB === "undefined") return null;
  const id = newId();
  const { landmarks, ...rest } = a;
  const rec: Attempt = { ...rest, id, ts: new Date().toISOString(), session, app_version: APP_VERSION, package: PACKAGE, dominant_hand: s.dominantHand,
    landmarks: null };
  try {
    if (s.logLandmarks && landmarks && landmarks.frames.length) {
      const T = Math.min(landmarks.frames.length, 30 * 60);           // tope: 60 s a 30 fps
      const buf = new Float32Array(T * 132 * 4);
      for (let t = 0; t < T; t++) buf.set(landmarks.frames[t], t * 132 * 4);
      rec.landmarks = { file: `landmarks/${id}.f32`, shape: [T, 132, 4], fps: landmarks.fps, width: landmarks.width, height: landmarks.height,
        source: landmarks.source, window: landmarks.window ?? null, probs: landmarks.probs ?? null };
      await tx("landmarks", "readwrite", (st) => st.put(buf.buffer, id));
    }
    await tx("attempts", "readwrite", (st) => st.put(rec));
    window.dispatchEvent(new Event("signseal-log"));
    return id;
  } catch { return null; }
}
export async function reportProblem(id: string, kind: "app_wrong" | "i_did_wrong" | "other", comment: string) {
  const rec = await tx<Attempt | undefined>("attempts", "readonly", (s) => s.get(id));
  if (!rec) return;
  rec.report = { kind, comment: comment.slice(0, 2000), ts: new Date().toISOString() };
  await tx("attempts", "readwrite", (s) => s.put(rec));
}
export const listAttempts = () => tx<Attempt[]>("attempts", "readonly", (s) => s.getAll());
export async function clearLog() {
  await tx("attempts", "readwrite", (s) => s.clear()); await tx("landmarks", "readwrite", (s) => s.clear()); await tx("meta", "readwrite", (s) => s.clear());
  window.dispatchEvent(new Event("signseal-log"));
}
export const setMeta = (k: string, v: unknown) => tx("meta", "readwrite", (s) => s.put(v, k));
export const getMeta = <T,>(k: string) => tx<T | undefined>("meta", "readonly", (s) => s.get(k));

/** Construye el zip de exportación: signseal-log.json + landmarks/<id>.f32 + LEEME.txt */
export async function exportLog(): Promise<Blob> {
  const attempts = (await listAttempts()).sort((a, b) => a.ts.localeCompare(b.ts));
  const td = await getMeta<Record<string, unknown>>("test_drive");
  const doc: LogExport = { schema: ATTEMPT_LOG_SCHEMA as "signseal-attempt-log/1", exported_at: new Date().toISOString(), app_version: APP_VERSION,
    package: PACKAGE, device: deviceInfo(), test_drive: td ?? null, attempts };
  const files = [{ name: "signseal-log.json", data: JSON.stringify(doc, null, 1) }, { name: "LEEME.txt", data: README }];
  for (const a of attempts) if (a.landmarks) {
    const b = await tx<ArrayBuffer | undefined>("landmarks", "readonly", (s) => s.get(a.id));
    if (b) files.push({ name: a.landmarks.file, data: new Uint8Array(b) as unknown as string });
  }
  return new Blob([zip(files as any) as BlobPart], { type: "application/zip" });
}
export async function downloadLog() {
  const b = await exportLog();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b); a.download = `${new Date().toISOString().slice(0, 10)}.signseal-log.zip`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const README = `SignSeal attempt log (signseal-attempt-log/1)
signseal-log.json: one record per practice attempt: mode, target, result, top-5 probabilities, thresholds, timings,
device and versions, your "report a problem" notes and the test drive answers.
landmarks/*.f32 (only if you ticked "include landmarks"): float32 [T,132,4] tracking points of hands, body and FACE.
No video or images are ever stored. Analyze with tools/analyze-log/analyze.py.
`;
