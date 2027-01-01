/**
 * Lo que la persona vota en /dev/avatares (D-I8-72), solo con `pnpm dev` y solo desde esta máquina: `POST /dev-avatares/votes` añade una línea a un archivo local
 * (nunca lo sobrescribe). `GET /dev-avatares/votes?round=<tanda>` dice qué comparaciones ya se votaron, sin decir qué ganó hasta que están todas. Fuera de git y de cualquier build. Mismas defensas que sentenceAnswers.ts.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import round from "../../tools/audit/voto_avatares.json" with { type: "json" };
import arms from "../../tools/audit/voto_avatares_r3.json" with { type: "json" };
import { isLocal, plainPath } from "./localReference";

export const VOTES = process.env.SIGNSEAL_AVATAR_VOTES ?? "/mnt/datos/signseal_verificacion/avatares_realismo/votos.jsonl";
/** los de la rutina R3 (`_r2` contra `_r3`), en su propio archivo */
export const VOTES_ARMS = process.env.SIGNSEAL_AVATAR_VOTES ?? "/mnt/datos/signseal_verificacion/avatares_realismo/votos_r3.jsonl";
const MAX = 4_000, SIDES = ["before", "after"], CHOICES = ["left", "right", "same"], WHO = ["woman", "man"];

type Vote = { round?: string; word: string; avatar: string; better: "after" | "before" | "same" };
/** lo votado en una tanda: la primera respuesta de cada comparación. El resultado y la regla, solo con todas */
export function tally(lines: string, r: Omit<typeof round, "_"> = round) {
  const seen = new Map<string, Vote["better"]>(), pairs = new Set(r.pares.map((p) => `${p.avatar} ${p.word}`));
  for (const l of lines.split("\n")) { let v: Vote; try { v = JSON.parse(l) as Vote; } catch { continue; } const k = `${v.avatar} ${v.word}`; if (v.round === r.id && pairs.has(k) && !seen.has(k)) seen.set(k, v.better); }
  const n = (x: Vote["better"]) => [...seen.values()].filter((y) => y === x).length, result = { after: n("after"), before: n("before"), same: n("same") };
  return { done: [...seen.keys()], ...(seen.size === pairs.size ? { result, propose: result.after >= r.regla.nueva_al_menos && result.before <= r.regla.anterior_como_mucho } : {}) };
}

export function avatarVotes(first = VOTES, second = VOTES_ARMS) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const now = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("round") === arms.id ? arms : round, file = now === arms ? second : first;
    const p = plainPath(req.url ?? "/"); if (!p || !/^\/dev-avatares\//i.test(p)) return next();
    const end = (code: number, body?: object) => { res.statusCode = code; res.setHeader("Cache-Control", "no-store"); if (body) res.setHeader("Content-Type", "application/json"); res.end(body && JSON.stringify(body)); };
    const origin = req.headers.origin;
    if (!isLocal(req) || p !== "/dev-avatares/votes" || (origin && origin !== `http://${req.headers.host}`)) return end(404);
    if (req.method === "GET") return end(200, tally(existsSync(file) ? readFileSync(file, "utf8") : "", now));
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
        appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), round: now.id, word: x.word.slice(0, 80), avatar: x.avatar, left: x.left, choice: x.choice, better, note: typeof x.note === "string" ? x.note.slice(0, 500) : "" })}\n`);
        end(200, { file });
      } catch { end(400); }
    });
  };
}
