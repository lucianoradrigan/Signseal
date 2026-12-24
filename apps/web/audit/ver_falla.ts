/**
 * Láminas de una falla concreta, para comprobar a ojo que la medida acierta (T14, D-I8-52): los cuadros en que pasa, en el avatar que peor sale, junto al video.
 *   node tools/audit/cargador.mjs ver_falla.ts <medida> <palabras.json> <carpeta> [parte] [de]     medida: salto, brazo_de_mas, dedos, zona o contacto (de lado)
 * Las compone tools/audit/ver_falla.py. Todo queda en tools/audit/out (fuera de git): lleva fotogramas de videos con derechos reservados.
 */
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { ASL_MODELS } from "@/lib/playerPoses";
import { type AvatarNode, cargarAvatar } from "./avatar";
import { buscar, cargarCatalogo, glb, palabra, QUIENES, type Quien, reloj } from "./catalogo";
import type { Toma } from "./estudio";
import type { Lado } from "./geom";
import { fotografiar } from "./laminas";
import { recorrer, serieDe, tramoDe } from "./medir";
import { brazoDeMasEn, type Donde, saltoEn, sinJuzgar } from "./proyeccion";

const correr = promisify(execFile), FFMPEG = process.env.FFMPEG ?? "ffmpeg", CORRE = { salto: [-2, -1, 0, 1], brazo_de_mas: [-6, 0, 6], dedos: [0], zona: [0], contacto: [0] } as Record<string, number[]>;
export default async function ([medida, lista, dir, parte = "0", de = "1"]: string[]) {
  const G = (JSON.parse(readFileSync(lista, "utf8")) as (string | { glosa: string; donde: { t: number; h: Lado; q?: Quien }[] })[]).map((g, n) => ({ g, n })).filter(({ n }) => n % Number(de) === Number(parte)), cat = await cargarCatalogo();
  const av = Object.fromEntries(await Promise.all(QUIENES.map(async (q) => [q, await cargarAvatar(glb(q))]))) as Record<Quien, AvatarNode>, tomas: { f: string; t: Toma }[] = [], plan: unknown[] = [], videos: Promise<unknown>[] = [];
  mkdirSync(dir, { recursive: true });
  for (const { g, n } of G) {
    const glosa = typeof g === "string" ? g : g.glosa, a = await palabra(cat, buscar(cat, glosa)!), ref = a.ref!, tr = tramoDe(a), { serie } = serieDe(a, ref), r = reloj(a, ref), C = Object.fromEntries(QUIENES.map((q) => [q, recorrer(av[q], a)])) as Record<Quien, ReturnType<typeof recorrer>>;
    const peor = (f: (q: Quien) => Donde) => QUIENES.map((q) => ({ ...f(q), q })).sort((x, y) => y.v - x.v)[0];
    let X: { t: number; h: Lado; q?: Quien; v?: number }[];
    if (typeof g !== "string") X = g.donde;
    else if (medida === "salto") X = [peor((q) => saltoEn(serie, C[q], tr))]; else if (medida === "brazo_de_mas") X = [peor((q) => brazoDeMasEn(serie, C[q], tr))];
    else { const s = sinJuzgar(serie, C.woman, tr); X = [0.1, 0.5, 0.9].map((k) => s[Math.floor(k * (s.length - 1))]).filter(Boolean); }
    const vistas: ("cuerpo" | "mano")[] = medida === "dedos" || medida === "contacto" ? ["mano"] : ["cuerpo"], filas: unknown[] = [];
    for (const [k, x] of X.entries()) for (const c of CORRE[medida]) {
      const t = Math.min(a.poses.length - 1, Math.max(0, x.t + c)), base = `${String(n).padStart(2, "0")}_${k}_${c + 9}`, fv = `${base}_v.png`, quienes = medida === "salto" || medida === "brazo_de_mas" ? [x.q!] : QUIENES;
      for (const q of quienes) for (const vista of vistas) tomas.push({ f: path.join(dir, `${base}_${q}_${vista}.png`), t: { url: ASL_MODELS[q], poses: a.poses.slice(Math.max(0, t - 8), t + 1), vista, lado: x.h, W: 300, H: 300, ...(medida === "contacto" ? { giro: x.h === "right" ? -70 : 70, palmas: 5 } : {}) } });
      if (ref.video) videos.push(correr(FFMPEG, ["-v", "error", "-y", "-ss", (ref.video.t0 + r(t) / ref.fps).toFixed(4), "-i", ref.video.archivo, "-frames:v", "1", path.join(dir, fv)]).catch(() => null));
      const m = ref.cuadros[Math.min(ref.cuadros.length - 1, Math.round(r(t)))], p = m.mano[x.h]?.p;
      filas.push({ base, quienes, vista: vistas[0], cuadro: t, video: fv, palma: ref.palma, hombros: ref.hombros, centro: ref.cuadros.map((y, j) => ({ c: y.centro, d: Math.abs(j - r(t)) })).filter((y) => Number.isFinite(y.c[0])).sort((y, z) => y.d - z.d)[0].c, mano: p ? [p[0][0] + (p[9][0] - p[0][0]) * 0.95, p[0][1] + (p[9][1] - p[0][1]) * 0.95] : null });
    }
    plan.push({ n, glosa, detalle: X.map((x) => `${x.q ?? ""} ${x.h} cuadro ${x.t}${x.v ? ` · ${x.v.toFixed(2)}` : ""}`).join("; "), filas });
  }
  await Promise.all([fotografiar(tomas, 3), ...videos]);
  writeFileSync(path.join(dir, `plan_${parte}.json`), JSON.stringify(plan));
}
