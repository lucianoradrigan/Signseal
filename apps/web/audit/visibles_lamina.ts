/** Dibujo por partes de un cuadro (D-I8-72): blanco, un hueco de la malla. Uso: cargador.mjs visibles_lamina.ts <carpeta> <woman|man>:<palabra>@<cuadro>[:giro] … */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ASL_MODELS } from "@/lib/playerPoses";
import { cargarCatalogo, palabra } from "./catalogo";
import { abrirEstudio } from "./laminas";
export default async function ([dir, ...L]: string[]) {
  mkdirSync(dir, { recursive: true }); const cat = await cargarCatalogo(), est = await abrirEstudio(1, true);
  try {
    for (const x of L) {
      const [, q, w, i, g] = /^(\w+):([^@]+)@(\d+)(?::(-?\d+))?$/.exec(x)!, s = cat.signs.find((y) => y.glosa === w.replaceAll("_", " "))!, a = await palabra(cat, s);
      const D = await est.ps[0].evaluate(([u, p]) => window.estudio!.visibles(u as string, p as never), [ASL_MODELS[q as "man"], { poses: a.poses.slice(0, +i + 1), base: a.base, cuadros: [+i], giro: +(g ?? 0), dibujos: [] }] as const) as string[];
      writeFileSync(path.join(dir, `${q}_${w}_${i}_${g ?? 0}.png`), Buffer.from(D[0].slice(D[0].indexOf(",") + 1), "base64"));
    }
  } finally { await est.cerrar(); }
}
