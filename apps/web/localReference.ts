/**
 * El material privado de esta máquina (clips y videos de referencia, con derechos reservados) y quién puede pedirlo (I8, T18; D-I8-62).
 *
 * Todo cuelga de `/avatars/private/`, así que hay una sola regla: se sirve a esta máquina y a nadie más. Los videos no se copian a ninguna
 * parte: `/avatars/private/video/index.json` dice qué cuadros de qué video corresponden a cada clip, y `/avatars/private/video/<id>.mp4` los lee de
 * donde están. Lo usan los servidores de Vite (vite.config.ts) y, para `https://localhost`, infra/build-site.mjs. No entra en el código de la página.
 */
import { execFileSync } from "node:child_process";
import { cpSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";

const DATA = process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset", PRIVATE = "/avatars/private/", VIDEO = `${PRIVATE}video/`;
/** carpetas con los videos; infra/compose.mjs las monta en Caddy, solo lectura */
export const videoDirs = (data = DATA) => ({ lhts: path.join(data, "derived/learnhowtosign/clips"), lifeprint: path.join(data, "videos/Signs"), alphabet: path.join(data, "referencias/alfabeto_ourberglife"), numbers: path.join(data, "derived/numeros/video"), questions: path.join(data, "videos/Questions") });

interface Entry { file: string; n: number; fps: number; fuente?: string; clip?: string; archivo?: string; video_id?: string; t0?: number; i0?: number; ajustado_de?: { file: string; i8?: boolean }; i8?: boolean }
/** `clips`: por archivo de clip, su primer cuadro en el video (por orden de presentación) y cuántos son. `letters`: por cuadro del clip de la letra, el del video */
export interface ReferenceIndex { clips: Record<string, { v: string; i0: number; n: number; fps: number }>; letters: Record<string, { v: string; at: number[] }> }

const json = <T,>(f: string): T | null => { try { return JSON.parse(readFileSync(f, "utf8")) as T; } catch { return null; } };
/** tramo de J y Z en letras.json que siguen sus clips: el mismo de TRAZO (audit/referencia.ts); lo comprueba audit/localReference.test.ts */
const TRACE: Record<string, number> = { J: 4, Z: 27 };

export function referenceVideos(publicDir: string, data = DATA): { index: ReferenceIndex; files: Map<string, string> } {
  const priv = path.join(publicDir, "avatars/private"), dirs = videoDirs(data), files = new Map<string, string>(), index: ReferenceIndex = { clips: {}, letters: {} };
  const seen = new Map<string, boolean>(), add = (id: string, f: string) => { if (!/^[\w-]+$/.test(id)) return null; if (!seen.has(f)) seen.set(f, existsSync(f)); if (!seen.get(f)) return null; files.set(`${id}.mp4`, f); return `${id}.mp4`; };
  const start = new Map((json<{ clip: string; i0?: number }[]>(path.join(data, "derived/learnhowtosign/tramos.json")) ?? []).map((x) => [x.clip, x.i0]));
  const active = json<{ letras?: Record<string, string>; palabras?: Record<string, string> }>(path.join(priv, "i8/activos.json"));
  const lists: [string, string | undefined, boolean][] = [["lifeprint/index.json", "lifeprint", false], ["lhts/index.json", "lhts", false], ...[...new Set(Object.values(active?.palabras ?? {}))].map((f): [string, undefined, boolean] => [`i8/${f}`, undefined, true])];
  for (const [f, source, isNew] of lists) for (const e of json<{ senas?: Entry[] }>(path.join(priv, f))?.senas ?? []) {
    // un clip ajustado cubre los mismos cuadros que el original; uno rehecho en I8 trae su propio comienzo
    const from = source ?? e.fuente ?? (e.clip ? "lhts" : undefined), rebuilt = e.ajustado_de ? !!e.ajustado_de.i8 : isNew;
    const i0 = rebuilt ? e.i0 : from === "lhts" ? start.get(e.clip!) : e.t0 === undefined ? undefined : Math.round(e.t0 * e.fps);
    const v = from === "lhts" ? add(e.clip ?? "", path.join(dirs.lhts, `${e.clip}.mp4`)) : e.archivo ? add(e.video_id ?? "", path.isAbsolute(e.archivo) ? e.archivo : path.join(dirs.lifeprint, e.archivo)) : null;
    if (v && i0 !== undefined) index.clips[e.file] = { v, i0, n: e.n, fps: e.fps };
  }
  const L = json<{ letras: Record<string, { t?: number; t0?: number }> }>(path.join(data, "derived/alfabeto_ourberglife/letras.json")), v = L && add("alphabet", path.join(dirs.alphabet, "abc_U6ZNfAl_9is.mp4"));
  const old = json<{ clips?: Record<string, unknown> }>(path.join(priv, "letras/clips.json"))?.clips ?? {};
  if (v) for (const [k, e] of Object.entries(L!.letras)) {
    // las letras quietas de antes de I8 salen del mismo cuadro; J y Z tenían otro ritmo y solo cuentan en su versión nueva
    if (!active?.letras?.[k] && (e.t === undefined || !old[`letter_${k}`])) continue;
    if (e.t !== undefined) { index.letters[k] = { v, at: [Math.round(e.t * 30)] }; continue; }
    const z = json<{ cuadros: number; pausa: [number, number] }>(path.join(priv, `i8/letras/trazo_${k}.json`)); if (!z || TRACE[k] === undefined) continue;
    const a = Math.round(e.t0! * 30) + TRACE[k];
    index.letters[k] = { v, at: Array.from({ length: z.pausa[0] + z.cuadros + z.pausa[1] }, (_, i) => a + Math.min(z.cuadros - 1, Math.max(0, i - z.pausa[0]))) };
  }
  return { index, files };
}

/** la ruta pedida, sin disfraces: sin parámetros, descodificada hasta que no cambia, con `/` simples y sin `..`; null si no se puede leer */
export function plainPath(url: string): string | null {
  let p = url.split(/[?#]/)[0];
  try { for (let i = 0; i < 4; i++) { const q = decodeURIComponent(p); if (q === p) break; p = q; } } catch { return null; }
  return path.posix.normalize(`/${p.replace(/\\/g, "/")}`);
}
/** ¿llega a algo privado? También por `/@fs/…`, por las láminas del banco, que llevan fotogramas de los videos, y por el modo supervisión (T19), que se usa solo desde aquí */
export const isPrivate = (p: string) => /\/(avatars\/private|tools\/audit\/out|api\/v1\/review)(\/|$)/i.test(p);
/** ¿la petición sale de esta máquina y va dirigida a ella? El nombre se mira también, porque una página ajena puede apuntar el suyo a 127.0.0.1 */
export function isLocal(req: Pick<IncomingMessage, "headers"> & { socket: { remoteAddress?: string } }): boolean {
  const a = req.socket.remoteAddress ?? "", host = (req.headers.host ?? "").replace(/:\d+$/, "").toLowerCase();
  return /^(::ffff:)?127\.\d+\.\d+\.\d+$|^::1$/.test(a) && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host) && !req.headers["x-forwarded-for"] && !req.headers.forwarded;
}

export function privateMaterial(publicDir: string) {
  let last: ReturnType<typeof referenceVideos> | null = null;
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const no = (code = 404) => { res.statusCode = code; res.setHeader("Cache-Control", "no-store"); res.end(); };
    const p = plainPath(req.url ?? "/"); if (p === null) return no(400);
    if (!isPrivate(p)) return next();
    if (!isLocal(req)) return no();
    if (!p.startsWith(VIDEO)) return next();
    if (req.method !== "GET" && req.method !== "HEAD") return no(405);
    res.setHeader("Cache-Control", "no-store");
    if (p === `${VIDEO}index.json`) { last = referenceVideos(publicDir); if (!Object.keys({ ...last.index.clips, ...last.index.letters }).length) return no(); res.setHeader("Content-Type", "application/json"); return res.end(JSON.stringify(last.index)); }
    const f = (last ??= referenceVideos(publicDir)).files.get(p.slice(VIDEO.length)); if (!f) return no();
    res.setHeader("Content-Type", "video/mp4"); res.setHeader("Content-Length", String(statSync(f).size));
    if (req.method === "HEAD") return res.end();
    createReadStream(f).on("error", () => res.destroy()).pipe(res);
  };
}

/** build para publicar: de `public/` pasa solo lo que está en git; así ningún archivo privado se cuela por no estar en una lista */
export function copyPublished(publicDir: string, out: string): number {
  const files = execFileSync("git", ["ls-files", "-z", "--", "."], { cwd: publicDir, encoding: "utf8", maxBuffer: 1e8 }).split("\0").filter(Boolean);
  for (const f of files) { const to = path.join(out, f); mkdirSync(path.dirname(to), { recursive: true }); cpSync(path.join(publicDir, f), to); }
  return files.length;
}
