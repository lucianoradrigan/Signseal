/**
 * Mide clips candidatos de una palabra sin activarlos (T10, THANK YOU), con sus láminas.
 *   node tools/audit/cargador.mjs candidatos.ts <índice en private/i8/palabras> [id del diccionario, para medir también su clip limpio] [sin-laminas]
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { LP_PREFIX, type LpEntry } from "@/lib/lifeprint";
import type { Sign } from "@/lib/signs";
import { cargarAvatar } from "./avatar";
import { cargarCatalogo, glb, palabra, PUBLICO, QUIENES, RELEASE } from "./catalogo";
import { hacerLaminas, type Pedido, pedidoPalabra } from "./laminas";
import { medirPalabra } from "./medir";
import { cargarModelos } from "./modelos";

export default async function ([indice, dic, modo]: string[]) {
  const cat = await cargarCatalogo(), mod = await cargarModelos(), pedidos: Pedido[] = [], S: Sign[] = [];
  if (dic) S.push((JSON.parse(readFileSync(path.join(RELEASE, "datos/lexico.json"), "utf8")) as { senas: Sign[] }).senas.find((s) => s.sign_id === dic)!);
  if (dic) cat.byId.delete(dic);
  for (const e of (JSON.parse(readFileSync(path.join(PUBLICO, "avatars/private/i8/palabras", indice), "utf8")) as { senas: (LpEntry & { origen: string })[] }).senas) {
    const id = LP_PREFIX + e.origen; cat.byId.set(id, { ...e, glosa: e.origen, i8: true }); S.push({ sign_id: id, glosa: e.origen, variantes_de_glosa: [], plantilla_validada: false, plantilla: null, limitacion: null });
  }
  for (const s of S) {
    const a = await palabra(cat, s);
    console.log(`\n${s.glosa} · ${a.fuente} · ${a.poses.length} cuadros · ${a.sha256}`);
    for (const q of QUIENES) {
      const m = await medirPalabra(await cargarAvatar(glb(q)), dic ? { ...a, sign: dic } : a, mod), R = [...m.s1, ...m.s2], v = (id: string) => R.find((r) => r.id === id)?.valor;
      console.log(`  ${q.padEnd(5)} fallas: ${R.filter((r) => r.ok === false).map((r) => `${r.id} ${r.valor}`).join(", ") || "ninguna"} | yemas ${v("yemas")} p90 ${v("yemas_p90")} cara ${v("contacto_cara")} amplitud ${v("amplitud")} posición ${v("posicion")} | medible ${m.medible} | M2 ${m.s4?.top1 ?? "—"} ${m.s4?.p ?? ""}`);
    }
    if (modo !== "sin-laminas") pedidos.push(pedidoPalabra(a, 8));
  }
  if (pedidos.length) for (const [id, r] of await hacerLaminas(pedidos, 2)) console.log(id, r.archivo);
}
