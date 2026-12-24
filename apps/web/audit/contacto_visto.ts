/**
 * Láminas a ciegas de la mano sobre la cara (P-30, D-I8-58): los tramos en que el video la muestra ahí, en el video y en los dos avatares, de frente y de lado.
 *   node tools/audit/cargador.mjs contacto_visto.ts <palabras.json> <carpeta> [parte] [de]     y después: contacto_visto.py <carpeta>
 * No calcula ni escribe la medida. Todo queda en tools/audit/out (fuera de git): lleva fotogramas de videos con derechos reservados.
 */
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { ASL_MODELS } from "@/lib/playerPoses";
import { buscar, cargarCatalogo, palabra, QUIENES, reloj } from "./catalogo";
import type { Lado } from "./geom";
import { fotografiar } from "./laminas";
import { serieDe, tramoDe } from "./medir";
import { contactosPosibles } from "./proyeccion";

const correr = promisify(execFile), FFMPEG = process.env.FFMPEG ?? "ffmpeg";
export default async function ([lista, dir, parte = "0", de = "1"]: string[]) {
  const G = (JSON.parse(readFileSync(lista, "utf8")) as string[]).map((g, n) => ({ g, n })).filter(({ n }) => n % Number(de) === Number(parte)), cat = await cargarCatalogo();
  const tomas: Parameters<typeof fotografiar>[0] = [], plan: unknown[] = [], videos: Promise<unknown>[] = []; mkdirSync(dir, { recursive: true });
  for (const { g, n } of G) {
    const a = await palabra(cat, buscar(cat, g)!), ref = a.ref!, tr = tramoDe(a), { serie, cara } = serieDe(a, ref), r = reloj(a, ref), pos = contactosPosibles(serie, cara, ref.hombros, tr).cara;
    const T = (["left", "right"] as Lado[]).flatMap((h) => pos[h].map((q) => ({ ...q, h }))).sort((x, y) => y.b - y.a - (x.b - x.a)).slice(0, 3).sort((x, y) => x.a - y.a), K = T.length > 2 ? [0.25, 0.75] : [0.1, 0.5, 0.9], filas: unknown[] = [];
    for (const [k, x] of T.entries()) for (const f of K) {
      const t = Math.round(x.a + (x.b - 1 - x.a) * f), base = `${String(n).padStart(2, "0")}_${k}_${f}`, poses = a.poses.slice(Math.max(0, t - 8), t + 1);
      for (const q of QUIENES) for (const [v, giro] of [["f", 0], ["l", x.h === "right" ? -75 : 75]] as const) tomas.push({ f: path.join(dir, `${base}_${q}_${v}.png`), t: { url: ASL_MODELS[q], poses, vista: "cara", lado: x.h, giro, W: 300, H: 300 } });
      videos.push(correr(FFMPEG, ["-v", "error", "-y", "-ss", (ref.video!.t0 + r(t) / ref.fps).toFixed(4), "-i", ref.video!.archivo, "-frames:v", "1", path.join(dir, `${base}_v.png`)]).catch(() => null));
      const c = ref.cuadros.map((y, j) => ({ y, d: Math.abs(j - r(t)) })).filter((z) => z.y.cara).sort((p, q) => p.d - q.d)[0].y.cara!;
      filas.push({ base, tramo: k + 1, cara: { c: c.c, ry: c.ry } });
    }
    plan.push({ n, filas });
  }
  await Promise.all([fotografiar(tomas, 3), ...videos]); writeFileSync(path.join(dir, `plan_${parte}.json`), JSON.stringify(plan));
}
