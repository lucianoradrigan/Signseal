/** Lámina del antebrazo (D-I8-70): cinco instantes de cada palabra, sin y con el arreglo. Uso: node tools/audit/cargador.mjs antebrazo_lamina.ts <carpeta> <woman|man> palabra [palabra …] */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { ASL_MODELS } from "@/lib/playerPoses";
import { cargarCatalogo, palabra } from "./catalogo";
import type { Toma } from "./estudio";
import { fotografiar } from "./laminas";
import { tramoDe } from "./medir";
export default async function ([dir, q, ...g]: string[]) {
  mkdirSync(dir, { recursive: true }); const cat = await cargarCatalogo(), L: { f: string; t: Toma }[] = [];
  for (const w of g.map((x) => x.replaceAll("_", " "))) { const s = cat.signs.find((x) => x.glosa === w); if (!s) { console.log(`¿${w}?`); continue; } const a = await palabra(cat, s), t = tramoDe(a);
    for (let k = 0; k < 5; k++) { const i = t.a + Math.round(((t.b - t.a - 1) * (k + 0.4)) / 4.8), poses = a.poses.slice(Math.max(0, i - 8), i + 1); for (const on of [false, true]) L.push({ f: path.join(dir, `${w.replaceAll(" ", "_")}.${+on}.${k}.png`), t: { url: ASL_MODELS[q as "man"], poses, vista: "cuerpo", lado: "right", W: 260, H: 260, brazos: on } }); } }
  await fotografiar(L);
}
