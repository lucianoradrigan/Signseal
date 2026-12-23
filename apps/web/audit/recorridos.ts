/** Recorrido de cada muñeca, video y avatares, en anchos de hombro: lo dibuja tools/audit/recorridos.py para juzgar la amplitud a ojo. */
import { writeFileSync } from "node:fs";
import { cargarAvatar } from "./avatar";
import { buscar, cargarCatalogo, glb, palabra, QUIENES } from "./catalogo";
import { recorrer, serieDe, tramoDe } from "./medir";
import { serieAvatar } from "./proyeccion";

export default async function ([lista, salida]: string[]) {
  const cat = await cargarCatalogo(), av = await Promise.all(QUIENES.map((q) => cargarAvatar(glb(q)))), out: unknown[] = [];
  for (const w of lista.split(",")) {
    const a = await palabra(cat, buscar(cat, w)!); if (!a.ref) continue;
    const tr = tramoDe(a), { serie } = serieDe(a, a.ref), fila: Record<string, unknown> = { glosa: a.glosa };
    const pon = (n: string, s: typeof serie) => { fila[n] = (["left", "right"] as const).map((h) => s.mano[h].slice(tr.a, tr.b).map((c, i) => (c && serie.mano[h][tr.a + i]?.ok[0] ? c.w : null))); };
    pon("video", serie); QUIENES.forEach((q, i) => pon(q, serieAvatar(recorrer(av[i], a))));
    out.push(fila);
  }
  writeFileSync(salida, JSON.stringify(out));
}
