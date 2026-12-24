/**
 * D-I8-59, punto 4: el cuadro en que la mano más se sale de la zona que se ve en el video.   node tools/audit/cargador.mjs ver_zona_video.ts <palabras.json> <salida.json>
 * La salida es la entrada de ver_falla.ts con la medida `zona`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cargarAvatar } from "./avatar";
import { buscar, cargarCatalogo, glb, palabra, QUIENES, type Quien } from "./catalogo";
import { medirZonas } from "./zonas";

export default async function ([lista, salida]: string[]) {
  const cat = await cargarCatalogo(), av = Object.fromEntries(await Promise.all(QUIENES.map(async (q) => [q, await cargarAvatar(glb(q))]))) as Record<Quien, Awaited<ReturnType<typeof cargarAvatar>>>, out: unknown[] = [];
  for (const g of JSON.parse(readFileSync(lista, "utf8")) as string[]) {
    const x = medirZonas(av, await palabra(cat, buscar(cat, g)!)).tramos.sort((a, b) => Math.max(b.sale.woman, b.sale.man) - Math.max(a.sale.woman, a.sale.man))[0], q: Quien = x.sale.woman > x.sale.man ? "woman" : "man", n = x.b - 1 - x.a;
    out.push({ glosa: g, donde: [0.2, 0.5, 0.8].map((k) => ({ t: Math.round(x.a + n * k), h: x.h, q })) }); console.log(g, x.z, x.b - x.a, x.sale);
  }
  writeFileSync(salida, JSON.stringify(out));
}
