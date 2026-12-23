/**
 * Ruido de la referencia (T06, D-I8-12): las dos detecciones independientes de un mismo video, comparadas entre sí con las mismas
 * medidas que el avatar. Ningún umbral puede ser más estricto que esto. Solo escribe cuantiles, nunca landmarks.
 */
import { writeFileSync } from "node:fs";
import { cargarCatalogo } from "./catalogo";
import { cuantil, type P3 } from "./geom";
import type { Cuadro } from "./avatar";
import { comparar, serieRef } from "./proyeccion";
import { detecciones } from "./referencia";

export async function ruido() {
  const cat = await cargarCatalogo(), por: Record<string, number[]> = {}; let n = 0;
  for (const s of cat.signs) {
    const lp = cat.byId.get(s.sign_id), d = lp && detecciones(lp); if (!d || d.junta.girada) continue;
    const T = d.junta.cuadros.length, i = (t: number) => t, A = serieRef(d.a, i, T), B = serieRef(d.b, i, T), J = serieRef(d.junta, i, T);
    // solo cuentan los puntos medibles de la unión, como en el avatar
    for (const S of [A, B]) for (const h of ["left", "right"] as const) S.mano[h] = S.mano[h].map((c, t) => { const j = J.mano[h][t]; return c && j ? { ...c, ok: j.ok } : null; });
    // donde una detección no vio la mano se repite la última vista: `comparar` espera siempre una mano, y ahí no hay puntos medibles
    const llenar = (h: "left" | "right") => { let u = B.mano[h].find(Boolean) ?? A.mano[h].find(Boolean)!; return B.mano[h].map((c) => (u = c ?? u)); };
    const lleno = { ...B, mano: { left: llenar("left"), right: llenar("right") } };
    // `dedos` necesita 3D: aquí no se puede medir, y se descarta
    const nada: P3[] = Array.from({ length: 21 }, () => [0, 0, 0]), C = Array.from({ length: T }, () => ({ mano: { left: nada, right: nada } }) as unknown as Cuadro);
    const m = comparar(A, lleno, C, { a: 0, b: T }); n++;
    for (const r of m.medidas) if (r.id !== "dedos" && Number.isFinite(r.valor)) (por[r.id] ??= []).push(r.valor);
  }
  return { palabras: n, cuantiles: Object.fromEntries(Object.entries(por).map(([k, v]) => [k, { n: v.length, ...Object.fromEntries([0.05, 0.5, 0.95].map((q) => [`p${q * 100}`, Math.round(cuantil(v, q) * 1000) / 1000])) }])) };
}
export default async function ([salida]: string[]) { const r = await ruido(); if (salida) writeFileSync(salida, `${JSON.stringify(r, null, 1)}\n`); console.log(JSON.stringify(r, null, 1)); }
