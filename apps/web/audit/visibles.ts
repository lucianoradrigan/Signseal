/**
 * Partes que desaparecen (D-I8-72): en cada cuadro en que el video muestra una mano o un dedo, ¿se ve también en el avatar? Con la tarjeta gráfica, todo el diccionario en unos minutos.
 * Uso: node tools/audit/cargador.mjs visibles.ts <salida.json> [palabra,palabra… | n repartidas | 0 = todas] [?parámetros del GLB, p. ej. realismo]
 *   PARTE=i/n reparte el diccionario entre procesos; `visibles.ts unir a.json b.json …` junta los resultados
 */
import { writeFileSync, readFileSync } from "node:fs";
import { ASL_MODELS, ASL_REALISM } from "@/lib/playerPoses";
import { cargarCatalogo, palabra } from "./catalogo";
import type { Lado } from "./geom";
import { abrirEstudio } from "./laminas";
import { serieDe, tramoDe } from "./medir";
import type { Conteo } from "./visibles_dibujo";

/** D-I8-72, escritos antes de medir. Una parte «falta» en un cuadro si el video la muestra y del avatar se ve menos que esto */
export const UV = { mano: 0.5, dedo: 0.25, anchoDedo: 0.17, fuera: 5, cuadros: 0.1, seguidos: 3, hueco: 30, minimo: 40 } as const;
export type Causa = "tronco" | "cabeza" | "brazo" | "otra_mano" | "dedo_propio" | "dedo_tapado" | "fuera" | "cuelga" | "sin_dato" | "hueco_tronco" | "hueco_cabeza" | "hueco_brazo" | "hueco_manga";
const LADOS: Lado[] = ["left", "right"], n2 = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export interface Fila { glosa: string; q: string; n: number; /** cuadros por causa */ causas: Partial<Record<Causa, number>>; /** la racha más larga por causa */ racha: Partial<Record<Causa, number>>; peor: Partial<Record<Causa, number>>; /** píxeles de mano que tapa la cabeza (la barba que asoma por la muñeca), en todos los cuadros, y el peor cuadro */ cabeza: [number, number] }
/** palabras y causa que cuentan: más de un décimo de los cuadros o al menos `seguidos` seguidos */
export const cuenta = (f: Fila, c: Causa) => (f.causas[c] ?? 0) > UV.cuadros * f.n && (f.racha[c] ?? 0) >= UV.seguidos;

export default async function ([salida, cuales = "0", modo = "", ...mas]: string[]) {
  if (salida === "unir") { const J = [cuales, modo, ...mas].filter(Boolean).flatMap((x) => JSON.parse(readFileSync(x, "utf8")) as Fila[]); resumen(J); console.log(`${J.length / 2} palabras`); return; }
  const [pi, pn] = (process.env.PARTE ?? "0/1").split("/").map(Number);
  const t0 = Date.now(), cat = await cargarCatalogo(), n = Number(cuales), S = Number.isNaN(n) ? cuales.split(",").map((w) => cat.signs.find((s) => s.glosa === w.replaceAll("_", " "))!).filter(Boolean) : cat.signs.filter((_, k, a) => !n || k % Math.max(1, Math.floor(a.length / n)) === 0).filter((_, k) => k % pn === pi);
  const est = await abrirEstudio(6, true), cola = [...S], T: Fila[] = [];
  try {
    await Promise.all(est.ps.map(async (pg) => {
      for (let s = cola.shift(); s; s = cola.shift()) {
        const a = await palabra(cat, s), tr = tramoDe(a); if (!a.ref) continue;
        const { serie } = serieDe(a, a.ref), cuadros = Array.from({ length: tr.b - tr.a }, (_, k) => tr.a + k).filter((_, k) => k % 2 === 0);
        for (const q of ["woman", "man"] as const) {
          const C = await pg.evaluate(([u, x]) => window.estudio!.visibles(u as string, x as never), [(modo === "realismo" ? ASL_REALISM : ASL_MODELS)[q], { poses: a.poses, base: a.base, cuadros }] as const) as Conteo[];
          const f: Fila = { glosa: s.glosa, q, n: cuadros.length, causas: {}, racha: {}, peor: {}, cabeza: [0, 0] }, seg: Partial<Record<Causa, number>> = {}, max: Partial<Record<Causa, number>> = {};
          const ve = LADOS.map((h) => cuadros.map((t) => !!serie.mano[h][t]?.ok[0])), entre = LADOS.map((_, h) => [ve[h].indexOf(true), ve[h].lastIndexOf(true)]);
          let mas = 0; C.forEach((c, k) => { const x = c.tapa[0][1] + c.tapa[1][1]; f.cabeza[0] += x; if (x > mas) { mas = x; f.cabeza[1] = cuadros[k]; } });
          C.forEach((c, k) => {
            const hoy = new Set<Causa>(), falta = (x: Causa, v: number) => { hoy.add(x); if (v > (max[x] ?? 0)) { max[x] = v; f.peor[x] = cuadros[k]; } };
            c.hueco.forEach((x, i) => { if (x > UV.hueco) falta((["hueco_tronco", "hueco_cabeza", "hueco_brazo", "hueco_manga"] as const)[i], x); });
            LADOS.forEach((lado, h) => {
              const r = serie.mano[lado][cuadros[k]], total = c.sola[h].reduce((x, y) => x + y, 0), vista = c.vista[h].reduce((x, y) => x + y, 0);
              // el video perdió la mano a mitad de la seña: no se sabe dónde estaba. Se lista, no se inventa
              if (!r) { if (entre[h][0] >= 0 && k > entre[h][0] && k < entre[h][1] && c.fuera[h] >= UV.fuera) falta("sin_dato", 1); return; }
              if (!r.ok[0]) return;
              if (c.fuera[h] >= UV.fuera) { falta(r.w[1] < -1.6 ? "fuera" : "cuelga", c.fuera[h]); return; }
              if (total < UV.minimo) return;
              if (vista < UV.mano * total) { const t = c.tapa[h], i = [t[0], t[1], t[2] + t[3], t[4]].reduce((m, x, j, A) => (x > A[m] ? j : m), 0); falta((["tronco", "cabeza", "brazo", "otra_mano"] as const)[i], 1 - vista / total); return; }
              for (let d = 1; d <= 4; d++) {
                const b = d * 4 + 1, D = r.dedos; if (![b, b + 1, b + 3].every((j) => r.ok[j]) || n2(D[b + 3], D[b]) < 0.7 * (d === 4 ? 0.7 : 0.9) || (r.dobla && r.dobla[d - 1] >= 75)) continue;   // el video lo muestra estirado y de lado a la cámara
                const L = c.largo[h][d - 1], espera = L * L * UV.anchoDedo; if (L < 8 || c.vista[h][d + 1] >= UV.dedo * espera) continue;
                falta(c.sola[h][d + 1] < UV.dedo * espera ? "dedo_propio" : "dedo_tapado", 1 - c.vista[h][d + 1] / espera);
              }
            });
            for (const x of hoy) f.causas[x] = (f.causas[x] ?? 0) + 1;
            for (const x of new Set([...hoy, ...(Object.keys(seg) as Causa[])])) { seg[x] = hoy.has(x) ? (seg[x] ?? 0) + 1 : 0; f.racha[x] = Math.max(f.racha[x] ?? 0, 2 * seg[x]!); }
          });
          T.push(f);
        }
      }
    }));
  } finally { await est.cerrar(); }
  writeFileSync(salida, JSON.stringify(T)); resumen(T); console.log(`${S.length} palabras, ${Math.round((Date.now() - t0) / 1000)} s`);
}
export function resumen(T: Fila[]) {
  const causas: Causa[] = ["tronco", "cabeza", "brazo", "otra_mano", "dedo_propio", "dedo_tapado", "fuera", "cuelga", "sin_dato", "hueco_tronco", "hueco_cabeza", "hueco_brazo", "hueco_manga"];
  for (const q of ["woman", "man"]) for (const c of causas) {
    const G = T.filter((f) => f.q === q && cuenta(f, c)).sort((a, b) => b.causas[c]! / b.n - a.causas[c]! / a.n);
    console.log(`${q.padEnd(5)} ${c.padEnd(12)} ${String(G.length).padStart(4)}  ${G.slice(0, 8).map((f) => `${f.glosa} ${Math.round((100 * f.causas[c]!) / f.n)}%@${f.peor[c]}`).join(", ")}`);
  }
}
