/**
 * Comprobación independiente (P-22 y P-25, D-I8-48): lee cada palabra con señales que el ajuste de la mano NO persigue. MediaPipe sobre el avatar dibujado
 * contra MediaPipe sobre el video en los mismos instantes, contactos, recorrido y temblor. No activa nada ni decide estados.
 *   SIGNSEAL_ACTIVOS=<manifiesto> node tools/audit/cargador.mjs independiente.ts <palabras.json> <salida.json> <prefijo de láminas> [parte] [de]
 * La llama tools/audit/independiente.mjs. Las láminas quedan en tools/audit/out/laminas (fuera de git).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cargarAvatar } from "./avatar";
import { buscar, cargarCatalogo, glb, palabra, type Quien, QUIENES } from "./catalogo";
import { hacerLaminas, type Pedido, pedidoPalabra } from "./laminas";
import { medirPalabra } from "./medir";

const INSTANTES = 9, IDS = ["contacto_cara", "contacto_manos", "amplitud", "temblor", "temblor_video"];
export default async function ([lista, salida, prefijo, parte = "0", de = "1"]: string[]) {
  const G = (JSON.parse(readFileSync(lista, "utf8")) as string[]).filter((_, i) => i % Number(de) === Number(parte)), cat = await cargarCatalogo(), pedidos: Pedido[] = [], filas: Record<string, unknown>[] = [];
  const av = Object.fromEntries(await Promise.all(QUIENES.map(async (q) => [q, await cargarAvatar(glb(q))]))) as Record<Quien, Awaited<ReturnType<typeof cargarAvatar>>>;
  for (const g of G) {
    const s = buscar(cat, g); if (!s) throw new Error(`${g}: no está entre las palabras visibles`);
    const a = await palabra(cat, s), f: Record<string, unknown> = { glosa: g, id: a.id, sha256: a.sha256 };
    for (const q of QUIENES) { const m = await medirPalabra(av[q], a, null), t = [...m.s1, ...m.s2]; f[q] = Object.fromEntries(IDS.map((id) => { const v = t.find((r) => r.id === id)?.valor; return [id, Number.isFinite(v) ? v : null]; })); }
    const p = pedidoPalabra(a, INSTANTES); pedidos.push({ ...p, nombre: `${prefijo}_${p.nombre}` }); filas.push(f);
  }
  const r = await hacerLaminas(pedidos, 2);
  for (const f of filas) { const x = r.get(f.id as string)!; for (const q of QUIENES) Object.assign(f[q] as object, { mp_error: x[q].yemas, mp_deteccion: x[q].deteccion }); f.mp_video = x.video; f.lamina = x.archivo; }
  writeFileSync(salida, JSON.stringify(filas));
}
