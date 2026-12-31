/**
 * Luz de los avatares de realismo contra los de hoy (D-I8-72, 6): brillo de las manos, contraste con lo que tienen alrededor y cambio de brillo entre cuadros. Uso:
 *   node tools/audit/cargador.mjs luz.ts <salida.json> [palabra,palabra…]   (sin palabras: las 40 de la muestra)
 */
import { writeFileSync } from "node:fs";
import muestra from "../../../tools/audit/realismo_muestra.json";
import { cargarCatalogo, palabra } from "./catalogo";
import { abrirEstudio } from "./laminas";
import { ASL_MODELS, ASL_REALISM } from "@/lib/playerPoses";
const med = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1];
export default async function ([salida, cuales]: string[]) {
  const cat = await cargarCatalogo(), S = (cuales?.split(",") ?? Object.values(muestra.palabras).flat()).map((w) => cat.signs.find((s) => s.glosa === w.replaceAll("_", " "))!).filter(Boolean), est = await abrirEstudio(6, true), cola = [...S], T: Record<string, unknown>[] = [];
  try {
    await Promise.all(est.ps.map(async (pg) => { for (let s = cola.shift(); s; s = cola.shift()) { const a = await palabra(cat, s); for (const q of ["woman", "man"] as const) { const [x, y] = [await pg.evaluate(([u, p]) => window.estudio!.luz(u as string, p as never, 480, 480), [ASL_MODELS[q], a.poses] as const), await pg.evaluate(([u, p]) => window.estudio!.luz(u as string, p as never, 480, 480), [ASL_REALISM[q], a.poses] as const)]; T.push({ glosa: s.glosa, q, antes: x, despues: y }); } } }));
  } finally { await est.cerrar(); }
  writeFileSync(salida, JSON.stringify(T));
  for (const q of ["woman", "man"]) for (const k of ["mano", "contraste", "cambio", "parpadeo"] as const) { const R = T.filter((t) => t.q === q).map((t) => (t.despues as Record<string, number>)[k] / (t.antes as Record<string, number>)[k]); const m = med(R); console.log(q, k, "después/antes", m.toFixed(3), "de", R[0].toFixed(2), "a", R.at(-1)!.toFixed(2)); }
}
