/**
 * Defectos que la persona marca en /dev/brazo (rutina R3), solo con `pnpm dev` y solo desde esta máquina: `POST /dev-brazo/marks` añade una línea a un archivo local, sin sobrescribirlo.
 * Fuera de git y de cualquier build. Mismas defensas que avatarVotes.ts.
 */
import { appendFileSync, mkdirSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { isLocal, plainPath } from "./localReference";

export const MARKS = process.env.SIGNSEAL_ARM_MARKS ?? "/mnt/datos/signseal_verificacion/avatares_r3/defectos.jsonl";
const MAX = 4_000, text = (x: unknown, n: number) => (typeof x === "string" ? x.slice(0, n) : ""), num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);

export function armMarks(file = MARKS) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const p = plainPath(req.url ?? "/"); if (!p || !/^\/dev-brazo\//i.test(p)) return next();
    const end = (code: number, body?: object) => { res.statusCode = code; res.setHeader("Cache-Control", "no-store"); if (body) res.setHeader("Content-Type", "application/json"); res.end(body && JSON.stringify(body)); }, origin = req.headers.origin;
    if (!isLocal(req) || p !== "/dev-brazo/marks" || (origin && origin !== `http://${req.headers.host}`)) return end(404);
    if (req.method !== "POST" || !(req.headers["content-type"] ?? "").startsWith("application/json")) return end(405);
    let raw = "", big = false; req.setEncoding("utf8"); req.on("data", (c: string) => { if (raw.length + c.length > MAX) big = true; else raw += c; });
    req.on("end", () => {
      if (big) return end(413);
      try {
        const x = JSON.parse(raw) as Record<string, unknown>; if (!text(x.word, 80) || !["woman", "man"].includes(x.avatar as string)) return end(400);
        mkdirSync(path.dirname(file), { recursive: true }); appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), word: text(x.word, 80), avatar: x.avatar, version: text(x.version, 8), frame: num(x.frame), angle: num(x.angle), view: text(x.view, 12), note: text(x.note, 500) })}\n`); end(200, { file });
      } catch { end(400); }
    });
  };
}
