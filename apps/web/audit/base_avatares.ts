/**
 * Láminas de la base del ciclo de realismo (D-I8-72): cada palabra de frente, a 45°, en el zoom y de cerca (`giro120` o `cara-45`: otro ángulo). Uso:
 *   node tools/audit/cargador.mjs base_avatares.ts <carpeta> <woman,man> <cuerpo,giro,mano,cara> [realismo] palabra[@cuadro] …   (letter_X para una letra; `tree@40p`: al 40 % de la seña)
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { cargarCatalogo, letra, palabra } from "./catalogo";
import type { Toma } from "./estudio";
import { fotografiar, pedidoPalabra } from "./laminas";
import { ASL_MODELS, ASL_REALISM } from "@/lib/playerPoses";
export default async function ([dir, quienes, vistas, ...g]: string[]) {
  mkdirSync(dir, { recursive: true }); const cat = await cargarCatalogo(), L: { f: string; t: Toma }[] = [], modo = g[0] === "realismo" ? g.shift() : undefined;
  for (const x of g) {
    const [w, c] = x.split("@"), let_ = /^letter_(.)$/.exec(w)?.[1], s = cat.signs.find((y) => y.glosa === w.replaceAll("_", " ")); if (!let_ && !s) { console.log(`¿${w}?`); continue; }
    const a = let_ ? letra(cat, let_) : await palabra(cat, s!), P = let_ ? null : pedidoPalabra(a as never), e = P?.instantes[1], i = c?.endsWith("p") ? Math.round((parseFloat(c) / 100) * (a.poses.length - 1)) : c ? +c : e?.i ?? a.poses.length >> 1, lado = e?.lado ?? "right", poses = a.poses.slice(Math.max(0, i - 8), i + 1);
    for (const q of quienes.split(",")) for (const v of vistas.split(","))
      L.push({ f: path.join(dir, `${w}${c?.endsWith("p") ? `-${c}` : ""}.${q}.${v}.png`), t: { url: (modo ? ASL_REALISM : ASL_MODELS)[q as "man"], poses, lado, vista: /^giro/.test(v) ? "cuerpo" : (v.replace(/-?\d+$/, "") as "mano"), giro: v === "giro" ? 45 : +(/-?\d+$/.exec(v)?.[0] ?? 0), sola: !!let_, W: 640, H: 640, realismo: !!modo } });
  }
  await fotografiar(L, 6);
}
