/**
 * P-30 (D-I8-58): la medida `contacto_cara` corregida. Las yemas que en el video están sobre la cara, contra la cabeza con su mentón, y solo si la seña no se hace en otro lugar.
 *   node tools/audit/cargador.mjs contacto.ts <palabras.json | control> <salida.json> [parte] [de]     control: 24 palabras de la cara con contacto, con las yemas 6 cm más lejos
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { type AvatarNode, cargarAvatar } from "./avatar";
import { type Animacion, buscar, cargarCatalogo, glb, palabra, QUIENES, type Quien } from "./catalogo";
import type { Lado } from "./geom";
import { recorrer, serieDe, tramoDe } from "./medir";
import { contactosPosibles, type Serie } from "./proyeccion";
import type { Referencia } from "./referencia";
import { type Lugar, lugarDe } from "./zonas";

const YEMAS = [4, 8, 12, 16, 20], LADOS: Lado[] = ["left", "right"];
type Cara = { c: [number, number]; rx: number; ry: number } | null;
/** dedos (1–5) cuya yema está en el óvalo de la cara en el cuadro `t` del video, o hasta 3 antes o después */
export function yemasEnCara(serie: Serie, cara: (t: number) => Cara, S: number, h: Lado, t: number): number[] {
  const J = new Set<number>();
  for (let u = Math.max(0, t - 3); u <= Math.min(serie.T - 1, t + 3); u++) {
    const c = serie.mano[h][u], f = cara(u); if (!c || !f || !c.ok[0]) continue;
    YEMAS.forEach((j, k) => { if (c.ok[j] && (((c.w[0] + c.dedos[j][0] * serie.razon - f.c[0]) * S) / f.rx) ** 2 + (((c.w[1] + c.dedos[j][1] * serie.razon - f.c[1]) * S) / f.ry) ** 2 <= 0.9) J.add(k + 1); });
  }
  return [...J];
}
/** distancia (m) en el peor contacto posible, hasta 0,04; NaN si no hay ninguno o si la seña se hace en otro lugar */
export function contactoCara(av: AvatarNode, a: Animacion & { ref: Referencia | null }, L: Lugar = lugarDe(a.glosa), lejos = 0): number {
  if (!a.ref || (L && L.zona !== "cara")) return NaN;
  const S = a.ref.hombros, { serie, cara } = serieDe(a, a.ref), pos = contactosPosibles(serie, cara, S, tramoDe(a)).cara, D: Record<Lado, number[]> = { left: [], right: [] };
  if (!LADOS.some((h) => pos[h].length)) return NaN;
  recorrer(av, a, (t) => { for (const h of LADOS) if (pos[h].some((x) => t >= x.a - 3 && t < x.b + 3)) D[h][t] = av.yemasACabeza(h, yemasEnCara(serie, cara, S, h, t), lejos); });
  return Math.max(...LADOS.flatMap((h) => pos[h].map((x) => Math.min(0.04, ...D[h].slice(Math.max(0, x.a - 3), x.b + 3).filter((d) => d !== undefined)))));
}
export default async function ([lista, salida, parte = "0", de = "1"]: string[]) {
  const cat = await cargarCatalogo(), h = (g: string) => createHash("sha256").update(`P30-control:${g}`).digest("hex"), out: unknown[] = [], control = lista === "control", red = (x: number) => (Number.isFinite(x) ? Math.round(1000 * x) / 1000 : null);
  const G = control ? cat.signs.map((s) => s.glosa).filter((g) => { const L = lugarDe(g); return L?.zona === "cara" && L.toca; }).sort((x, y) => (h(x) < h(y) ? -1 : 1)).slice(0, 72) : (JSON.parse(readFileSync(lista, "utf8")) as string[]);
  const av = Object.fromEntries(await Promise.all(QUIENES.map(async (q) => [q, await cargarAvatar(glb(q))]))) as Record<Quien, AvatarNode>;
  for (const [i, g] of G.entries()) {
    if (i % Number(de) !== Number(parte)) continue;
    const a = await palabra(cat, buscar(cat, g)!), v = Object.fromEntries(QUIENES.map((q) => [q, red(contactoCara(av[q], a))])), pasa = QUIENES.every((q) => v[q] !== null && v[q]! <= 0.025);
    out.push({ i, glosa: g, sha256: a.sha256, ...v, ...(control && pasa ? { lejos: Object.fromEntries(QUIENES.map((q) => [q, red(contactoCara(av[q], a, undefined, 0.06))])) } : {}) });
  }
  writeFileSync(salida, JSON.stringify(out));
}
