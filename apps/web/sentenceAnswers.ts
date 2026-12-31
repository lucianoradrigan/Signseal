/**
 * Lo que la persona anota en /dev/sentences, solo con `pnpm dev` y solo desde esta máquina: `POST /dev-sentences/answers` añade una línea a un archivo local
 * (nunca lo sobrescribe). Fuera de git y de cualquier build. Pide JSON: así una página ajena no puede enviarlo sin permiso del navegador.
 */
import { appendFileSync, mkdirSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { isLocal, plainPath } from "./localReference";

export const ANSWERS = process.env.SIGNSEAL_SENTENCES_OUT ?? "/mnt/datos/signseal_verificacion/oraciones_piloto/respuestas.jsonl";
const MAX = 10_000, UNDERSTOOD = ["yes", "partly", "no"];

export function sentenceAnswers(file = ANSWERS) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const p = plainPath(req.url ?? "/"); if (!p || !/^\/dev-sentences(\/|$)/i.test(p)) return next();
    const end = (code: number, body?: object) => { res.statusCode = code; res.setHeader("Cache-Control", "no-store"); if (body) res.setHeader("Content-Type", "application/json"); res.end(body && JSON.stringify(body)); };
    const origin = req.headers.origin;
    if (!isLocal(req) || p !== "/dev-sentences/answers" || (origin && origin !== `http://${req.headers.host}`)) return end(404);
    if (req.method !== "POST" || !(req.headers["content-type"] ?? "").startsWith("application/json")) return end(405);
    let raw = "", big = false;
    req.setEncoding("utf8"); req.on("data", (c: string) => { if (raw.length + c.length > MAX) big = true; else raw += c; });
    req.on("end", () => {
      if (big) return end(413);
      try {
        const x = JSON.parse(raw) as Record<string, unknown>, s = (k: string, n: number) => (typeof x[k] === "string" ? (x[k] as string).slice(0, n) : "");
        if (!s("text", 200) || !UNDERSTOOD.includes(x.understood as string)) return end(400);
        mkdirSync(path.dirname(file), { recursive: true });
        appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), text: s("text", 200), gloss: s("gloss", 400), avatar: s("avatar", 20), compared: x.compared === true, understood: x.understood, wrong: s("wrong", 2000) })}\n`);
        end(200, { file });
      } catch { end(400); }
    });
  };
}
