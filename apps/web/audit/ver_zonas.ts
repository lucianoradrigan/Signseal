/**
 * D-I8-53, punto 6: ¿sirven las medidas de zona?   node tools/audit/cargador.mjs ver_zonas.ts <salida.json> [parte] [de]
 * Escribe por palabra qué dice ASL-LEX, si Woman toca y los tramos; y en 24 palabras con lugar conocido, qué pasa con la mano de Man 0,35 anchos de hombro más abajo.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { cargarAvatar } from "./avatar";
import { cargarCatalogo, glb, palabra, QUIENES, type Quien } from "./catalogo";
import { dist } from "./geom";
import { lugarDe, medirZonas } from "./zonas";

export default async function ([salida, parte = "0", de = "1"]: string[]) {
  const cat = await cargarCatalogo(), av = Object.fromEntries(await Promise.all(QUIENES.map(async (q) => [q, await cargarAvatar(glb(q))]))) as Record<Quien, Awaited<ReturnType<typeof cargarAvatar>>>, h = (g: string) => createHash("sha256").update(`T14-zona:${g}`).digest("hex");
  const control = new Set(cat.signs.map((s) => s.glosa).filter((g) => { const L = lugarDe(g); return L && L.zona !== "fuera"; }).sort((a, b) => (h(a) < h(b) ? -1 : 1)).slice(0, 40)), out: unknown[] = [];
  for (const [i, s] of cat.signs.entries()) {
    if (i % Number(de) !== Number(parte)) continue;
    const a = await palabra(cat, s), L = lugarDe(s.glosa), z = medirZonas(av, a), v = (r: { valor: number }[]) => r.map((x) => (Number.isFinite(x.valor) ? x.valor : null));
    const bajo = control.has(s.glosa) ? medirZonas(av, a, L, (C) => C.map((c) => { const d = 0.35 * dist(c.brazo.left.hombro, c.brazo.right.hombro), b = (m: typeof c.mano.left) => m.map((p) => [p[0], p[1] - d, p[2]] as typeof p); return { ...c, mano: { left: b(c.mano.left), right: b(c.mano.right) } }; })).medidas.man[0].valor : undefined;
    out.push({ glosa: s.glosa, orden: h(s.glosa), L, womanToca: z.womanToca, woman: v(z.medidas.woman), man: v(z.medidas.man), tramos: z.tramos.map(({ J: _, ...x }) => x), ...(bajo === undefined ? {} : { bajo: Number.isFinite(bajo) ? bajo : null }) });
  }
  writeFileSync(salida, JSON.stringify(out));
}
