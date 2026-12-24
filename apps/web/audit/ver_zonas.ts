/**
 * D-I8-53, punto 6: ¿sirven las medidas de zona?   node tools/audit/cargador.mjs ver_zonas.ts <salida.json> [parte] [de] [conocidas]
 * Escribe por palabra qué dice ASL-LEX, si Woman toca y los tramos; y en 24 palabras con lugar conocido, qué pasa con la mano de Man 0,85 anchos de hombro más abajo.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { cargarAvatar } from "./avatar";
import { cargarCatalogo, glb, palabra, QUIENES, type Quien } from "./catalogo";
import { conLugar, lugarDe, masAbajo, medirZonas } from "./zonas";

export default async function ([salida, parte = "0", de = "1", conocidas]: string[]) {
  const cat = await cargarCatalogo(), av = Object.fromEntries(await Promise.all(QUIENES.map(async (q) => [q, await cargarAvatar(glb(q))]))) as Record<Quien, Awaited<ReturnType<typeof cargarAvatar>>>, h = (g: string) => createHash("sha256").update(`T14-zona:${g}`).digest("hex");
  const control = new Set(conLugar(cat.signs.map((s) => s.glosa), 40)), out: unknown[] = [];
  for (const [i, s] of cat.signs.filter((x) => !conocidas || lugarDe(x.glosa)).entries()) {
    if (i % Number(de) !== Number(parte)) continue;
    const a = await palabra(cat, s), L = lugarDe(s.glosa), z = medirZonas(av, a, L, undefined, true), v = (r: { valor: number }[]) => r.map((x) => (Number.isFinite(x.valor) ? x.valor : null));
    const bajo = control.has(s.glosa) ? medirZonas(av, a, L, masAbajo(0.85)).medidas.man[0].valor : undefined;
    out.push({ glosa: s.glosa, orden: h(s.glosa), L, toques: z.toques, woman: v(z.medidas.woman), man: v(z.medidas.man), tramos: z.tramos.map(({ J: _, ...x }) => x), ...(bajo === undefined ? {} : { bajo: Number.isFinite(bajo) ? bajo : null }) });
  }
  writeFileSync(salida, JSON.stringify(out));
}
