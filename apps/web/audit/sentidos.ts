/** De qué video sale cada palabra que se ve hoy: `node tools/audit/cargador.mjs sentidos.ts <salida.json>`. Sirve para mirar qué sentido muestra cada seña (bloque 1 de docs/CICLO_RECURSOS.md) */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DIR } from "./gramatica";
import { buscar, cargarCatalogo } from "./catalogo";
import { VIDEO } from "./referencia";

export default async function ([salida]: string[]) {
  const cat = await cargarCatalogo(), out: Record<string, unknown> = {};
  for (const w of JSON.parse(readFileSync(path.join(DIR, "senas.json"), "utf8")) as string[]) {
    const s = buscar(cat, w), e = s && (cat.byId.get(s.sign_id) as unknown as Record<string, never>); if (!e) continue;
    out[w] = { titulo: e.titulo, fuente: e.fuente ?? "lifeprint", t0: e.t0, t1: e.t1, file: e.file, clip: e.clip, video: e.fuente === "lhts" ? VIDEO.lhts(e.clip) : path.isAbsolute(e.archivo ?? "") ? e.archivo : VIDEO.lifeprint(e.archivo ?? "") };
  }
  writeFileSync(salida, JSON.stringify(out, null, 1)); console.log(Object.keys(out).length, "palabras");
}
