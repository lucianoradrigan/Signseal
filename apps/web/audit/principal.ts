/** Lo que ejecuta cada proceso de `pnpm audit:fidelity` (tools/audit/fidelidad.mjs): lee un encargo y escribe su resultado. */
import { readFileSync, writeFileSync } from "node:fs";
import { autoprueba } from "./autoprueba";
import { cargarAvatar } from "./avatar";
import { type Capas, capas } from "./capas";
import { antesDeI8, buscar, cargarCatalogo, glb, letra, palabra, type Quien, QUIENES } from "./catalogo";
import { contraste } from "./contraste";
import { geometria } from "./geometria";
import { hacerLaminas, type Pedido, pedidoLetra, pedidoPalabra } from "./laminas";
import { type Medido, medirLetra, medirPalabra } from "./medir";
import { cargarModelos } from "./modelos";
import { refLetras } from "./referencia";
import { medirZonas } from "./zonas";

export interface Encargo { modo: "medir" | "lista" | "autoprueba" | "contraste" | "geometria"; letras?: string[]; palabras?: string[]; /** letras y palabras de antes, sin el manifiesto de i8 */ sinI8?: boolean; laminas?: boolean; /** instantes de la lámina larga de una palabra; 0 = inicio, pico y final */ tira?: number; avatar?: Quien; salida: string }
export interface Senal { tipo: "letra" | "palabra"; id: string; glosa: string; fuente: string; i8?: boolean; sha256: string; avatares: Record<Quien, Medido>; /** qué falla ya antes del avatar, si algo falla */ capas?: Capas; s3?: unknown; lamina?: string }
const POR_TANDA = 30;                                   // láminas por navegador: acota los archivos temporales

async function medir(e: Encargo): Promise<{ senas: Senal[]; faltan: string[] }> {
  const cat = e.sinI8 ? await antesDeI8(await cargarCatalogo()) : await cargarCatalogo(), mod = await cargarModelos(), refs = refLetras(), senas: Senal[] = [], faltan: string[] = [], pedidos: Pedido[] = [];
  const av = Object.fromEntries(await Promise.all(QUIENES.map(async (q) => [q, await cargarAvatar(glb(q))]))) as Record<Quien, Awaited<ReturnType<typeof cargarAvatar>>>;
  const tandas = async () => {
    if (!pedidos.length) return;
    for (const [id, r] of await hacerLaminas(pedidos.splice(0), 2)) { const { archivo, ...s3 } = r; Object.assign(senas.find((x) => x.id === id)!, { s3, lamina: archivo }); }
  };
  for (const L of e.letras ?? []) {
    const a = letra(cat, L), r = refs?.[L] ?? null, m = {} as Record<Quien, Medido>;
    for (const q of QUIENES) m[q] = await medirLetra(av[q], a, L, r, mod);
    senas.push({ tipo: "letra", id: a.id, glosa: L, fuente: a.fuente, sha256: a.sha256, avatares: m });
    if (e.laminas) pedidos.push(pedidoLetra(a, L, r));
  }
  for (const w of e.palabras ?? []) {
    const s = buscar(cat, w); if (!s) { faltan.push(w); continue; }
    const a = await palabra(cat, s), m = {} as Record<Quien, Medido>;
    for (const q of QUIENES) m[q] = await medirPalabra(av[q], a, mod);
    const zonas = medirZonas(av, a).medidas; for (const q of QUIENES) m[q].s2.push(...zonas[q]);
    senas.push({ tipo: "palabra", id: a.id, glosa: a.glosa, fuente: a.fuente, ...(a.i8 ? { i8: true } : {}), sha256: a.sha256, avatares: m, ...(a.ref && QUIENES.some((q) => [...m[q].s1, ...m[q].s2].some((r) => r.ok === false)) ? { capas: capas(a, a.ref) } : {}) });
    if (e.laminas) { pedidos.push(pedidoPalabra(a, e.tira)); if (pedidos.length >= POR_TANDA) await tandas(); }
  }
  await tandas();
  return { senas, faltan };
}

export default async function ([archivo]: string[]) {
  const e = JSON.parse(readFileSync(archivo, "utf8")) as Encargo;
  const r = e.modo === "medir" ? await medir(e) : e.modo === "lista" ? (await cargarCatalogo()).signs.map((s) => s.sign_id)
    : e.modo === "autoprueba" ? await autoprueba(e.avatar ? [e.avatar] : undefined) : e.modo === "contraste" ? await contraste() : await geometria();
  writeFileSync(e.salida, JSON.stringify(r));
}
