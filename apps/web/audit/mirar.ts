/**
 * Mira variantes de una palabra sin activarlas (D-DIC-01): el video, Woman y Man en seis instantes repartidos, de cerca y de cuerpo, y el recorrido de cada muñeca.
 *   node tools/audit/cargador.mjs mirar.ts <variantes.json> <carpeta> [parte] [de]     y después: mirar.py <carpeta>
 * Cada variante: { "nombre", "glosa", "entrada" (como en ajustadas.json; sin ella, lo que se ve hoy), "folds", "vista": "mano" o "manos" }
 * Todo queda en tools/audit/out (fuera de git): lleva fotogramas de videos con derechos reservados.
 */
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import type { Fold, LpEntry } from "@/lib/lifeprint";
import { ASL_MODELS } from "@/lib/playerPoses";
import { type AvatarNode, cargarAvatar } from "./avatar";
import { buscar, cargarCatalogo, glb, palabra, QUIENES, type Quien, reloj } from "./catalogo";
import type { Toma } from "./estudio";
import type { P2 } from "./referencia";
import { abrirEstudio, medio } from "./laminas";
import { recorrer, serieDe, tramoDe } from "./medir";
import { serieAvatar } from "./proyeccion";

const correr = promisify(execFile), FFMPEG = process.env.FFMPEG ?? "ffmpeg", LADO = 260, N = 6;
interface Variante { nombre: string; glosa: string; entrada?: LpEntry; folds?: Fold[]; vista?: "mano" | "manos" }
export default async function ([lista, dir, parte = "0", de = "1"]: string[]) {
  mkdirSync(dir, { recursive: true });
  const V = (JSON.parse(readFileSync(lista, "utf8")) as Variante[]).map((v, n) => ({ v, n })).filter(({ n }) => n % Number(de) === Number(parte)); if (!V.length) return;
  const cat = await cargarCatalogo(), est = await abrirEstudio(1), pg = est.ps[0], av = Object.fromEntries(await Promise.all(QUIENES.map(async (q) => [q, await cargarAvatar(glb(q))]))) as Record<Quien, AvatarNode>;
  try {
    for (const { v, n } of V) {
      const s = buscar(cat, v.glosa)!, hoy = cat.byId.get(s.sign_id)!, e = { ...(v.entrada ? { ...v.entrada, i8: true } : hoy), sign_id: hoy.sign_id, ...(v.folds ? { folds: v.folds } : {}) } as LpEntry;
      cat.byId.set(s.sign_id, e); const a = await palabra(cat, s); cat.byId.set(s.sign_id, hoy);
      if (!a.ref) { console.log(`${v.nombre}: sin video de referencia`); continue; }
      const ref = a.ref, r = reloj(a, ref), tr = tramoDe(a), vista = v.vista ?? "mano", tomas: { f: string; t: Toma }[] = [], video: Promise<unknown>[] = [];
      const plan = Array.from({ length: N }, (_, k) => {
        const i = Math.round(tr.a + ((tr.b - 1 - tr.a) * (k + 0.5)) / N), c = ref.cuadros[Math.min(ref.cuadros.length - 1, Math.round(r(i)))], M = (["right", "left"] as const).flatMap((h) => (c.mano[h] ? [medio(c.mano[h]!.p as P2[])] : []));
        // si en ese momento el video solo muestra una mano, la otra cuelga: el recorte sigue a la que se ve (D-DIC-08)
        const z = Math.round(r(i)), hay = (h: "right" | "left") => ref.cuadros.slice(Math.max(0, z - 2), z + 3).some((y) => y.mano[h]), sola = vista === "manos" && hay("right") !== hay("left"), lado = sola && !hay("right") ? "left" : "right";
        for (const q of QUIENES) for (const w of [sola ? "mano" : vista, "cuerpo"] as const) tomas.push({ f: `${n}_${k}_${q}_${w === "cuerpo" ? "c" : "m"}.png`, t: { url: ASL_MODELS[q], poses: a.poses.slice(Math.max(0, i - 8), i + 1), vista: w, lado, W: LADO, H: LADO } });
        if (ref.video) video.push(correr(FFMPEG, ["-v", "error", "-y", "-ss", (ref.video.t0 + r(i) / ref.fps).toFixed(4), "-i", ref.video.archivo, "-frames:v", "1", "-threads", "1", path.join(dir, `${n}_${k}_v.png`)]).catch(() => null));
        const j = ref.cuadros.map((y, x) => ({ c: y.centro, d: Math.abs(x - r(i)) })).filter((y) => Number.isFinite(y.c[0])).sort((y, z) => y.d - z.d)[0];
        return { i, clip: +r(i).toFixed(1), mano: M.length ? (vista === "mano" ? M[0] : [0, 1].map((x) => M.reduce((t, p) => t + p[x], 0) / M.length)) : null, palma: ref.palma * (vista === "manos" && !sola ? 1.4 : 1), cuerpo: j ? { centro: j.c, hombros: ref.hombros } : null };
      });
      const { serie } = serieDe(a, ref), traza = (x: typeof serie) => (["right", "left"] as const).map((h) => x.mano[h].slice(tr.a, tr.b).map((c, i) => (c && serie.mano[h][tr.a + i]?.ok[0] ? c.w.slice(0, 2).map((y) => +y.toFixed(3)) : null)));
      const recorrido = { video: traza(serie), ...Object.fromEntries(QUIENES.map((q) => [q, traza(serieAvatar(recorrer(av[q], a)))])) };
      const U = await pg.evaluate(async (T) => { const o: string[] = []; for (const t of T) o.push(await window.estudio!.foto(t)); return o; }, tomas.map((t) => t.t));
      U.forEach((u, i) => writeFileSync(path.join(dir, tomas[i].f), Buffer.from(u.slice(u.indexOf(",") + 1), "base64"))); await Promise.all(video);
      writeFileSync(path.join(dir, `${n}.json`), JSON.stringify({ n, nombre: v.nombre, sha256: a.sha256, plan, recorrido }));
    }
  } finally { await est.cerrar(); }
}
