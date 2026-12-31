/** Escribe qué hace Text to ASL con cada oración de un archivo (["…", …]): el estado de cada palabra, la glosa, la cara y los avisos. Uso: node tools/audit/cargador.mjs ver_oraciones.ts <archivo.json> */
import { readFileSync } from "node:fs";
import { translate } from "@/lib/englishToAsl";
import { buscador } from "./gramatica";
export default async function ([f]: string[]) {
  const find = buscador();
  for (const [n, t] of (JSON.parse(readFileSync(f, "utf8")) as string[]).entries()) for (const s of translate(t, find).sentences) console.log(`${n + 1}. ${t}\n   ${s.words.map((w) => `${w.text}:${w.states.join("+")}`).join(" ")}\n   = ${s.gloss.map((g) => g.label).join(" ")}  [${s.marks.map((m) => `${m.preset.replace("nmm_", "")} ${m.from}-${m.to}`).join(", ")}]${s.guides.length ? ` {${s.guides.map((g) => g.kind).join(",")}}` : ""}`);
}
