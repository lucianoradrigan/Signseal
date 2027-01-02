/**
 * Cruces de brazos en todo el diccionario (rutina R3): qué desaparece, cuánto entra una parte en otra y quién va delante. Con la tarjeta gráfica.
 *   [SIGNSEAL_AVATARES=r2|r3] node tools/audit/cargador.mjs cruces.ts <salida.json> [palabra,palabra… | n repartidas | 0 = todas]
 *   … cruces.ts autoprueba            errores puestos a propósito: brazos que se atraviesan, orden invertido y una manga recortada
 *   PARTE=i/n reparte el diccionario entre procesos; `cruces.ts unir a.json b.json …` junta los resultados
 */
import { writeFileSync, readFileSync } from "node:fs";
import { sha256 } from "./avatar";
import { cargarCatalogo, glb, palabra, QUIENES } from "./catalogo";
import { ASL_MODELS } from "@/lib/playerPoses";
import { type Cuadro, NOMBRES, PARES, type Romper } from "./cruces_dibujo";
import { abrirEstudio } from "./laminas";
import { tramoDe } from "./medir";

/** escritos antes de medir (D-I8-77): un cruce son 60 píxeles o más de los dos lados a la vez (de 73 920); una parte falta si se ve menos de la mitad; una entra si pasa de 5 mm. Cuenta con 3 cuadros seguidos; `paso`, uno de cada cuántos se dibuja */
export const UC = { cruce: 60, falta: 0.5, minimo: 60, mm: 5, seguidos: 3, cuadros: 0.1, paso: 2, hueco: 15, claro: 0.65 } as const;
export interface Fila { glosa: string; q: string; n: number; /** cuadros con cruce */ cruza: number; /** por parte 1–6: cuadros en que falta por culpa de [propio, otro brazo, otra mano, tronco, cabeza], y la racha más larga de las cuatro últimas */ falta: number[][]; racha: number[]; /** por par: peor mm, mm sostenido 3 cuadros, cuadro peor */ mm: [number, number, number][]; /** lo mismo contra los triángulos */ fino: [number, number, number][]; /** quién va delante en cada cruce: + izquierda, − derecha, y cuántas veces cambia */ orden: { a: number; b: number; izq: number; cambios: number }[]; reves: number; /** fracción media que se ve de cada parte cuando hay cruce */ ve: number[] }
export function resumir(glosa: string, q: string, C: Cuadro[], I: number[]): Fila {
  const f: Fila = { glosa, q, n: C.length, cruza: 0, falta: Array.from({ length: 7 }, () => Array(5).fill(0)), racha: Array(7).fill(0), mm: PARES.map(() => [0, 0, 0]), fino: [0, 1, 2, 3, 4].map(() => [0, 0, 0]), orden: [], reves: C.filter((c) => c.reves > UC.hueco).length, ve: Array(7).fill(0) }, seg = Array(7).fill(0); let abierto = false, signo = 0; const sv = Array.from({ length: 7 }, () => [0, 0]);
  C.forEach((c, k) => {
    for (let p = 1; p <= 6; p++) {
      const mal = c.sola[p] >= UC.minimo && c.vista[p] < UC.falta * c.sola[p]; let j = -1; if (mal) { j = c.tapa[p].indexOf(Math.max(...c.tapa[p])); f.falta[p][j]++; } seg[p] = mal && j > 0 ? seg[p] + 1 : 0; f.racha[p] = Math.max(f.racha[p], seg[p] * UC.paso);
      if (c.cruce >= UC.cruce && c.sola[p]) { sv[p][0] += c.vista[p]; sv[p][1] += c.sola[p]; }
    }
    PARES.forEach((_, j) => { const x = c.mm[j]; if (x > f.mm[j][0]) { f.mm[j][0] = x; f.mm[j][2] = I[k]; } if (k) f.mm[j][1] = Math.max(f.mm[j][1], Math.min(x, C[k - 1].mm[j])); });
    f.fino.forEach((g, j) => { const x = c.fino[j]; if (x > g[0]) { g[0] = x; g[2] = I[k]; } if (k) g[1] = Math.max(g[1], Math.min(x, C[k - 1].fino[j])); });
    if (c.cruce >= UC.cruce) {
      f.cruza++; const r = c.izq / c.cruce, s = r > UC.claro ? 1 : r < 1 - UC.claro ? -1 : 0; if (!abierto) { f.orden.push({ a: I[k], b: I[k], izq: 0, cambios: 0 }); signo = 0; } const o = f.orden.at(-1)!; o.b = I[k]; o.izq += s; if (s && signo && s !== signo) o.cambios++; if (s) signo = s; abierto = true;
    } else abierto = false;
  });
  f.ve = sv.map(([a, b]) => (b ? Math.round((100 * a) / b) / 100 : 1)); return f;
}
/** entra de verdad: más de 5 mm en 3 cuadros seguidos (dos dibujados), sin contar mano con mano, que puede ser contacto */
export const entra = (f: Fila) => Math.max(...f.mm.slice(0, 5).map((x) => x[1]));
export const entraFino = (f: Fila) => Math.max(...f.fino.map((x) => x[1]));
export const faltaParte = (f: Fila, p: number) => f.falta[p].slice(1).reduce((a, b) => a + b, 0) > UC.cuadros * f.n && f.racha[p] >= UC.seguidos;
export default async function ([salida, cuales = "0", ...mas]: string[]) {
  if (salida === "unir") { const J = [cuales, ...mas].filter(Boolean).flatMap((x) => JSON.parse(readFileSync(x, "utf8")) as Fila[]); informe(J); console.log(`${J.length / 2} palabras`); return; }
  const [pi, pn] = (process.env.PARTE ?? "0/1").split("/").map(Number);
  const auto = salida === "autoprueba", t0 = Date.now(), cat = await cargarCatalogo(), n = Number(auto ? NaN : cuales), lista = auto ? "hey_santa,kitchen,christmas_card,ornament" : cuales, S = Number.isNaN(n) ? lista.split(",").map((w) => cat.signs.find((s) => s.glosa === w.replaceAll("_", " "))!).filter(Boolean) : cat.signs.filter((_, k, a) => !n || k % Math.max(1, Math.floor(a.length / n)) === 0).filter((_, k) => k % pn === pi);
  for (const q of QUIENES) console.log(q, glb(q).split("/").at(-1), sha256(glb(q)).slice(0, 12));
  const est = await abrirEstudio(auto ? 1 : 10, true), cola = [...S], T: Fila[] = [];
  const una = async (pg: (typeof est.ps)[0], s: (typeof S)[0], romper?: Romper) => { const a = await palabra(cat, s), t = tramoDe(a), I = Array.from({ length: t.b - t.a }, (_, k) => t.a + k).filter((_, k) => k % UC.paso === 0); return Promise.all(QUIENES.map(async (q) => resumir(s.glosa, q, await pg.evaluate(([u, x]) => window.estudio!.cruces(u as string, x as never), [ASL_MODELS[q], { poses: a.poses, base: a.base, cuadros: I, romper }] as const) as Cuadro[], I))); };
  try {
    if (auto) { for (const s of S) { const [b, x, i, m] = [await una(est.ps[0], s), await una(est.ps[0], s, "atraviesa"), await una(est.ps[0], s, "invertido"), await una(est.ps[0], s, "manga")]; b.forEach((f, k) => { const o = (g: Fila) => g.orden.reduce((t, y) => t + y.izq, 0); console.log(s.glosa.padEnd(9), f.q.padEnd(5), `entra ${entra(f)} → atravesado ${entra(x[k])} mm · orden ${o(f)} → invertido ${o(i[k])} · antebrazo izq visible ${f.ve[2]} → manga recortada ${m[k].ve[2]}`, entra(x[k]) > 10 ? "✓" : "✗", o(f) * o(i[k]) < 0 ? "✓" : "✗", m[k].ve[2] < 0.1 ? "✓" : "✗"); }); } return; }
    await Promise.all(est.ps.map(async (pg) => { for (let s = cola.shift(); s; s = cola.shift()) T.push(...(await una(pg, s))); }));
  } finally { await est.cerrar(); }
  writeFileSync(salida, JSON.stringify(T)); informe(T); console.log(`${S.length} palabras, ${Math.round((Date.now() - t0) / 1000)} s`);
}
export function informe(T: Fila[]) {
  const ej = (G: Fila[], v: (f: Fila) => number) => G.sort((a, b) => v(b) - v(a)).slice(0, 8).map((f) => `${f.glosa} ${v(f)}`).join(", ");
  for (const q of QUIENES) {
    const G = T.filter((f) => f.q === q); console.log(`${q}: ${G.length} palabras, ${G.filter((f) => f.cruza * UC.paso >= 3).length} con cruce`);
    for (const p of [1, 4, 2, 5, 3, 6]) { const X = G.filter((f) => faltaParte(f, p)), por = ["otro brazo", "otra mano", "tronco", "cabeza"].map((n, j) => `${n} ${X.filter((f) => f.falta[p].slice(1).indexOf(Math.max(...f.falta[p].slice(1))) === j).length}`).join(", "); console.log(`  falta ${NOMBRES[p].padEnd(13)} ${String(X.length).padStart(4)}  (${por})  ${ej(X, (f) => Math.round((100 * f.falta[p].slice(1).reduce((a, b) => a + b, 0)) / f.n))}`); }
    PARES.forEach((n, j) => { const X = G.filter((f) => f.mm[j][1] > UC.mm); console.log(`  entra ${n.padEnd(20)} ${String(X.length).padStart(4)}  ${ej(X, (f) => f.mm[j][1])}`); });
    const Z = G.filter((f) => entraFino(f) > UC.mm); console.log(`  contra los triángulos: entra ${Z.length}, más de 15 mm ${Z.filter((f) => entraFino(f) > 15).length}: ${ej(Z, entraFino)}`);
    const E = G.filter((f) => entra(f) > UC.mm), C = G.filter((f) => f.orden.some((o) => o.cambios)); console.log(`  entra alguna (sin mano-mano) ${E.length} · el orden cambia dentro del cruce en ${C.length}: ${ej(C, (f) => Math.max(...f.orden.map((o) => o.cambios)))} · revés de la manga ${G.filter((f) => f.reves * UC.paso >= 3 && f.reves > UC.cuadros * f.n).length}`);
  }
}
