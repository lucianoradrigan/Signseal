/**
 * El modelo candidato de palabras (N10, D-PN-21), solo para `pnpm dev` y solo para esta máquina: `/dev-m2/ficha.json` y `/dev-m2/modelo.onnx`, leídos de
 * `derived/modelos-candidatos/m2_n10/`. No está en `/artifacts/`, ni en `vite preview`, ni en ningún build.
 */
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { isLocal, plainPath } from "./localReference";

export const CANDIDATE_DIR = path.join(process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset", "derived/modelos-candidatos/m2_n10");

export function candidateModel(dir = CANDIDATE_DIR) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const p = plainPath(req.url ?? "/");
    if (!p || !/^\/dev-m2(\/|$)/i.test(p)) return next();
    const no = (code = 404) => { res.statusCode = code; res.setHeader("Cache-Control", "no-store"); res.end(); };
    if (!isLocal(req)) return no();
    if (req.method !== "GET" && req.method !== "HEAD") return no(405);
    const card = path.join(dir, "ficha.json"); let f = "";
    if (p === "/dev-m2/ficha.json") f = card;
    else if (p === "/dev-m2/modelo.onnx") try { f = path.join(dir, path.basename((JSON.parse(readFileSync(card, "utf8")) as { onnx: { archivo: string } }).onnx.archivo)); } catch { return no(); }
    if (!f || !existsSync(f)) return no();
    res.setHeader("Cache-Control", "no-store"); res.setHeader("Content-Type", f.endsWith(".json") ? "application/json" : "application/octet-stream"); res.setHeader("Content-Length", String(statSync(f).size));
    if (req.method === "HEAD") return res.end();
    createReadStream(f).on("error", () => res.destroy()).pipe(res);
  };
}
