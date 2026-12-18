/** Sesión asl-t3-session/2: construcción, subida con reintentos y exportación a archivo .tar (respaldo). */
import type { PlanItem, Nivel } from "./plan";

export interface Consent { landmarks: boolean; cara: boolean; video: boolean; publicar: boolean; edad_adulta: boolean; reposo_entre_items: boolean }
export interface RecordedItem { plan: PlanItem; frames: Float32Array[]; ts: number[]; t_start_ms: number; t_end_ms: number; fps: number;
  tasa_cara: number | null; video: Blob | null; reposo?: boolean }

export function sessionJson(o: { session_id: string; pseudonym: string; nivel: Nivel; consent: Consent; dominant: "left" | "right";
  level: string | null; continuacion_de: string | null; parte: number; seed: number; camera: { width: number; height: number; fps: number };
  models: Record<string, string>; items: RecordedItem[] }) {
  const holo = o.items.filter((i) => i.plan.extractor === "holistic" && i.tasa_cara !== null);
  const totalF = holo.reduce((s, i) => s + i.frames.length, 0);
  return {
    format: "asl-t3-session/2", session_id: o.session_id, pseudonym: o.pseudonym, nivel: o.nivel,
    continuacion_de: o.continuacion_de, parte: o.parte,
    consentimiento: { version: "t3-consent/1.1", ...o.consent, timestamp_utc: new Date().toISOString().replace(/\.\d+Z$/, "Z") },
    participant: { dominant_hand: o.dominant, level: o.level },
    device: { type: matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600 ? "phone" : "laptop",
      browser: navigator.userAgent.match(/(Chrome|Firefox|Safari|Edg)\/[\d.]+/)?.[0] ?? "unknown", user_agent: navigator.userAgent,
      orientation: (screen.orientation?.type ?? "").startsWith("portrait") ? "portrait" : "landscape" },
    camera: { width: o.camera.width, height: o.camera.height, fps_nominal: 30, fps_measured: Math.round(o.camera.fps * 10) / 10, facing: "user" },
    models: o.models,
    orden: { semilla: o.seed, protocolo: "v1.1" },
    tasa_cara: totalF && o.consent.cara ? holo.reduce((s, i) => s + (i.tasa_cara ?? 0) * i.frames.length, 0) / totalF : null,
    items: o.items.map((i) => ({
      item_id: i.plan.item_id, bloque: i.plan.bloque, task: i.plan.task, prompt: i.plan.prompt, extractor: i.plan.extractor,
      n_frames: i.frames.length, fps_measured: Math.round(i.fps * 10) / 10, t_start_ms: Math.round(i.t_start_ms), t_end_ms: Math.round(i.t_end_ms),
      landmarks: `items/${i.plan.item_id}.f32`, timestamps: `items/${i.plan.item_id}.ts.json`,
      video: i.video ? `video/${i.plan.item_id}.webm` : null, reposo_intervalo: !!i.reposo, repeticion: i.plan.repeticion, tasa_cara: i.tasa_cara,
    })),
  };
}

export function sessionFiles(items: RecordedItem[]): [string, Blob][] {
  const out: [string, Blob][] = [];
  for (const i of items) {
    const buf = new Float32Array(i.frames.length * 528);
    i.frames.forEach((f, t) => buf.set(f, t * 528));
    out.push([`items/${i.plan.item_id}.f32`, new Blob([buf.buffer as ArrayBuffer])]);
    out.push([`items/${i.plan.item_id}.ts.json`, new Blob([JSON.stringify(i.ts)], { type: "application/json" })]);
    if (i.video) out.push([`video/${i.plan.item_id}.webm`, i.video]);
  }
  return out;
}

export class UploadError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** POST /api/v1/contributions con reintentos (1 s, 3 s, 9 s) en errores de red o 5xx. Un 4xx no se reintenta. */
export async function upload(session: object, files: [string, Blob][], key: string, onTry?: (n: number) => void) {
  let last: unknown;
  for (let n = 0; n < 4; n++) {
    onTry?.(n + 1);
    try {
      const fd = new FormData();
      fd.append("session", new Blob([JSON.stringify(session)], { type: "application/json" }), "session.json");
      for (const [name, b] of files) fd.append(name, b, name.split("/").pop());
      const r = await fetch("/api/v1/contributions", { method: "POST", body: fd, headers: { "X-Capture-Key": key } });
      if (r.status === 202) return (await r.json()) as { id: string; token_retiro: string; estado: string; notas: string[] };
      const detail = await r.json().then((j) => j.detail).catch(() => r.statusText);
      if (r.status < 500) throw new UploadError(r.status, String(detail));
      last = new UploadError(r.status, String(detail));
    } catch (e) {
      if (e instanceof UploadError && e.status < 500) throw e;
      last = e;
    }
    if (n < 3) await new Promise((res) => setTimeout(res, 1000 * 3 ** n));
  }
  throw last;
}

/** Respaldo: carpeta de sesión como .tar (ustar) que acepta t3_ingest.py tras extraerla. */
export async function exportTar(session: { session_id: string }, files: [string, Blob][]): Promise<Blob> {
  const enc = new TextEncoder();
  const entries: [string, Uint8Array][] = [[`${session.session_id}/session.json`, enc.encode(JSON.stringify(session, null, 1))]];
  for (const [n, b] of files) entries.push([`${session.session_id}/${n}`, new Uint8Array(await b.arrayBuffer())]);
  const parts: Uint8Array[] = [];
  for (const [name, data] of entries) {
    const h = new Uint8Array(512);
    const put = (s: string, off: number, len: number) => h.set(enc.encode(s).slice(0, len), off);
    put(name, 0, 100); put("0000644\0", 100, 8); put("0000000\0", 108, 8); put("0000000\0", 116, 8);
    put(data.length.toString(8).padStart(11, "0") + "\0", 124, 12); put(Math.floor(Date.now() / 1000).toString(8).padStart(11, "0") + "\0", 136, 12);
    put("        ", 148, 8); put("0", 156, 1); put("ustar\0", 257, 6); put("00", 263, 2);
    let sum = 0; for (const v of h) sum += v;
    put(sum.toString(8).padStart(6, "0") + "\0 ", 148, 8);
    parts.push(h, data, new Uint8Array((512 - (data.length % 512)) % 512));
  }
  parts.push(new Uint8Array(1024));
  return new Blob(parts as BlobPart[], { type: "application/x-tar" });
}
