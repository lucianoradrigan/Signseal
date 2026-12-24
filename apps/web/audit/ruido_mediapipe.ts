/**
 * Cuánto se equivoca MediaPipe al leer una mano dibujada (D-I8-57): dibuja la vista de la mano y guarda dónde están de verdad la muñeca y las yemas del avatar.
 *   node tools/audit/cargador.mjs ruido_mediapipe.ts <palabras.json> <carpeta> [parte] [de]     y después: ruido_mediapipe.py <carpeta>
 * Una entrada `letra:A` es la letra quieta, dibujada sola como en Spelling (D-I8-60).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ASL_MODELS } from "@/lib/playerPoses";
import { cargarAvatar } from "./avatar";
import { buscar, cargarCatalogo, glb, letra, palabra, type Quien, QUIENES } from "./catalogo";
import type { P3 } from "./geom";
import { fotografiar, pedidoLetra, pedidoPalabra } from "./laminas";
import { recorrer } from "./medir";

const TAN = Math.tan((15 * Math.PI) / 180), PALMAS = 3.4, PUNTOS = [0, 4, 8, 12, 16, 20];
/** la cámara de la vista `mano` de estudio.ts: puntos en fracción del recorte, con Y hacia abajo */
export function enRecorte(m: P3[]): [number, number][] {
  const w = m[0], c = w.map((x, k) => x + (m[9][k] - x) * 0.95), L = Math.hypot(...w.map((x, k) => x - m[9][k])), d = (PALMAS * L) / 2 / TAN;
  return PUNTOS.map((j) => { const z = 2 * TAN * (d - (m[j][2] - c[2])); return [0.5 + (m[j][0] - c[0]) / z, 0.5 - (m[j][1] - c[1]) / z]; });
}
export default async function ([lista, dest, parte = "0", de = "1"]: string[]) {
  const G = (JSON.parse(readFileSync(lista, "utf8")) as string[]).filter((_, i) => i % Number(de) === Number(parte)), cat = await cargarCatalogo(); mkdirSync(dest, { recursive: true });
  const av = Object.fromEntries(await Promise.all(QUIENES.map(async (q) => [q, await cargarAvatar(glb(q))]))) as Record<Quien, Awaited<ReturnType<typeof cargarAvatar>>>, tomas: Parameters<typeof fotografiar>[0] = [], filas: unknown[] = [];
  for (const [n, g] of G.entries()) {
    const L = g.startsWith("letra:") ? g.slice(6) : null, a = L ? letra(cat, L) : await palabra(cat, buscar(cat, g)!), p = L ? pedidoLetra(a, L, null) : pedidoPalabra(a as Awaited<ReturnType<typeof palabra>>, 9);
    for (const q of QUIENES) { const C = recorrer(av[q], a); for (const [k, e] of p.instantes.entries()) {
      const f = `${parte}_${n}_${k}_${q}.png`; filas.push({ glosa: g, quien: q, f, real: enRecorte(C[e.i].mano[e.lado]) });
      tomas.push({ f: path.join(dest, f), t: { url: ASL_MODELS[q], poses: a.poses.slice(Math.max(0, e.i - 8), e.i + 1), vista: "mano", lado: e.lado, sola: p.sola, W: 420, H: 420 } });
    } }
  }
  await fotografiar(tomas, 2); writeFileSync(path.join(dest, `puntos_${parte}.json`), JSON.stringify(filas));
}
