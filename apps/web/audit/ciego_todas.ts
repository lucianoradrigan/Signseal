/**
 * Láminas pequeñas a ciegas de muchas palabras (P-32, D-I8-60): por palabra, video, Woman y Man en 4 instantes de la mano y 2 del cuerpo.
 *   node tools/audit/cargador.mjs ciego_todas.ts <mezcla.json> <carpeta> [parte] [de]     y después: ciego_todas.py <carpeta>. Si se corta, sigue donde iba
 * Todo queda en tools/audit/out (fuera de git): lleva fotogramas de videos con derechos reservados.
 */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { ASL_MODELS } from "@/lib/playerPoses";
import { buscar, cargarCatalogo, palabra, QUIENES } from "./catalogo";
import type { Toma } from "./estudio";
import { abrirEstudio, pedidoPalabra } from "./laminas";

const correr = promisify(execFile), FFMPEG = process.env.FFMPEG ?? "ffmpeg", LADO = 200;
export default async function ([lista, dir, parte = "0", de = "1"]: string[]) {
  mkdirSync(dir, { recursive: true });
  const G = (JSON.parse(readFileSync(lista, "utf8")) as string[]).map((g, n) => ({ g, n, plan: path.join(dir, `${n}.json`) })).filter(({ n, plan }) => n % Number(de) === Number(parte) && !existsSync(plan)); if (!G.length) return;
  const cat = await cargarCatalogo(), est = await abrirEstudio(2), cola = [...G];
  try {
    await Promise.all(est.ps.map(async (pg) => { for (let x = cola.shift(); x; x = cola.shift()) {
      const a = await palabra(cat, buscar(cat, x.g)!), I = pedidoPalabra(a, 6).instantes.slice(1, 5), tomas: { f: string; t: Toma }[] = [];
      for (const [k, e] of I.entries()) for (const q of QUIENES) for (const vista of k % 2 ? ["mano"] as const : ["mano", "cuerpo"] as const) tomas.push({ f: `${x.n}_${k}_${q}_${vista}.png`, t: { url: ASL_MODELS[q], poses: a.poses.slice(Math.max(0, e.i - 8), e.i + 1), vista, lado: e.lado, W: LADO, H: LADO } });
      const video = Promise.all(I.map((e, k) => e.video && correr(FFMPEG, ["-v", "error", "-y", "-ss", e.video.t.toFixed(4), "-i", e.video.archivo, "-frames:v", "1", "-threads", "1", path.join(dir, `${x.n}_${k}_v.png`)]).catch(() => null)));
      const U = await pg.evaluate(async (T) => { const o: string[] = []; for (const t of T) o.push(await window.estudio!.foto(t)); return o; }, tomas.map((t) => t.t));
      U.forEach((u, i) => writeFileSync(path.join(dir, tomas[i].f), Buffer.from(u.slice(u.indexOf(",") + 1), "base64"))); await video;
      writeFileSync(x.plan, JSON.stringify({ n: x.n, sha256: a.sha256, video: I.map((e) => e.video && { centro: e.video.centro, palma: e.video.palma, cuerpo: e.video.cuerpo }) }));
    } }));
  } finally { await est.cerrar(); }
}
