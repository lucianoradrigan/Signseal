/**
 * Lo que la persona vota en /dev/avatares (D-I8-72), solo con `pnpm dev` y solo desde esta máquina: `POST /dev-avatares/votes` añade una línea a un archivo local
 * (nunca lo sobrescribe). Fuera de git y de cualquier build. Mismas defensas que sentenceAnswers.ts.
 */
import { appendFileSync, mkdirSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { isLocal, plainPath } from "./localReference";

export const VOTES = process.env.SIGNSEAL_AVATAR_VOTES ?? "/mnt/datos/signseal_verificacion/avatares_realismo/votos.jsonl";
const MAX = 4_000, SIDES = ["before", "after"], CHOICES = ["left", "right", "same"], WHO = ["woman", "man"];

export function avatarVotes(file = VOTES) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const p = plainPath(req.url ?? "/"); if (!p || !/^\/dev-avatares\//i.test(p)) return next();
    const end = (code: number, body?: object) => { res.statusCode = code; res.setHeader("Cache-Control", "no-store"); if (body) res.setHeader("Content-Type", "application/json"); res.end(body && JSON.stringify(body)); };
    const origin = req.headers.origin;
    if (!isLocal(req) || p !== "/dev-avatares/votes" || (origin && origin !== `http://${req.headers.host}`)) return end(404);
    if (req.method !== "POST" || !(req.headers["content-type"] ?? "").startsWith("application/json")) return end(405);
    let raw = "", big = false;
    req.setEncoding("utf8"); req.on("data", (c: string) => { if (raw.length + c.length > MAX) big = true; else raw += c; });
    req.on("end", () => {
      if (big) return end(413);
      try {
        const x = JSON.parse(raw) as Record<string, unknown>;
        if (typeof x.word !== "string" || !x.word || !WHO.includes(x.avatar as string) || !SIDES.includes(x.left as string) || !CHOICES.includes(x.choice as string)) return end(400);
        const better = x.choice === "same" ? "same" : (x.choice === "left") === (x.left === "after") ? "after" : "before";
        mkdirSync(path.dirname(file), { recursive: true });
        appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), word: x.word.slice(0, 80), avatar: x.avatar, left: x.left, choice: x.choice, better, note: typeof x.note === "string" ? x.note.slice(0, 500) : "" })}\n`);
        end(200, { file });
      } catch { end(400); }
    });
  };
}
