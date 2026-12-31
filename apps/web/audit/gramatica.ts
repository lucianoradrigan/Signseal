/**
 * Banco de gramática del borrador Text to ASL (tools/audit/gramatica/LEEME.md): ¿el programa sigue las reglas de docs/GRAMATICA_ASL.md? No mide si es buen ASL.
 * Uso: node tools/audit/cargador.mjs gramatica.ts [trabajo|<archivo.json>] [--todo]      node tools/audit/cargador.mjs gramatica.ts ver "I went to the store."
 *      node tools/audit/cargador.mjs gramatica.ts senas      (reescribe senas.json con lo que hoy tiene la app: necesita los clips de esta máquina)
 * `reserva` se ejecuta una sola vez, al final de la tarea.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type AslSentence, englishToAsl, type FindSign, splitSentences, tokens } from "@/lib/englishToAsl";

export const DIR = path.resolve(import.meta.dirname, "../../../tools/audit/gramatica");
export interface Caso { id: string; text: string; cats: number[]; words: [string, string][]; face?: string; first?: string; last?: string; note?: string }
export const leer = (f: string) => JSON.parse(readFileSync(path.join(DIR, f), "utf8")) as Caso[];
export const buscador = (): FindSign => { const s = new Set(JSON.parse(readFileSync(path.join(DIR, "senas.json"), "utf8")) as string[]); return (w) => (s.has(w) ? w : null); };
const CARA: Record<string, string> = { yesno: "nmm_yes_no_question", wh: "nmm_wh_question", neg: "nmm_negation", if: "nmm_conditional", topic: "nmm_topic" };

/** lo que no cumple una oración; vacío si está bien */
export function fallos(c: Caso, find: FindSign): string[] {
  const s = englishToAsl(c.text, find), out = [...sinPerder(c.text, s)], norm = (x: string) => x.split("+").sort().join("+");
  if (c.words.length !== s.words.length || c.words.some(([w], i) => w.toLowerCase().replace(/[’‘]/g, "'") !== s.words[i].text.toLowerCase())) return [...out, `palabras: ${s.words.map((w) => w.text).join(" ")}`];
  c.words.forEach(([w, e], i) => { const hay = norm(s.words[i].states.join("+")); if (!e.split("|").some((x) => norm(x) === hay)) out.push(`${w}: ${hay}, se esperaba ${e}`); });
  if (c.face && !s.marks.some((m) => m.preset === CARA[c.face!])) out.push(`cara: ${s.marks.map((m) => m.preset).join(" ") || "ninguna"}, se esperaba ${c.face}`);
  const en = (g: number | undefined) => (g === undefined || !s.gloss[g] ? "" : s.words.filter((w) => w.gloss.includes(g)).map((w) => w.text.toLowerCase())), at = s.words.some((w) => w.gloss.length > 1 && w.gloss.includes(s.gloss.length - 1)) ? s.gloss.length - 2 : s.gloss.length - 1;
  if (c.first && !en(0).includes(c.first.toLowerCase())) out.push(`primero: ${en(0)}, se esperaba ${c.first}`);
  if (c.last && !en(s.gloss.length - 1).includes(c.last.toLowerCase()) && !en(at).includes(c.last.toLowerCase())) out.push(`último: ${en(at)}, se esperaba ${c.last}`);
  return out;
}
/** ninguna palabra se pierde, y todo lo que no se seña tal cual dice por qué */
export function sinPerder(text: string, s: AslSentence): string[] {
  const out: string[] = []; if (s.words.length !== tokens(text).length || s.words.map((w) => w.text).join("").toLowerCase() !== text.replace(/[’‘]/g, "'").replace(/'+(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])'+/gu, "").replace(/[^\p{L}\p{N}']/gu, "").toLowerCase()) out.push("se pierde una palabra");
  for (const w of s.words) {
    if (!w.states.length) out.push(`${w.text}: sin estado`);
    if (w.states[0] !== "signed" && !w.tip) out.push(`${w.text}: sin aviso`); if (w.states[0] !== "signed" && !w.rules.length) out.push(`${w.text}: sin regla`);
    if (w.states.includes("missing") && w.states.includes("skipped")) out.push(`${w.text}: faltante y omitida a la vez`);
    if (["signed", "changed", "moved", "replaced", "spelled"].includes(w.states[0]) && !w.gloss.length) out.push(`${w.text}: ${w.states[0]} y sin seña`); if (w.states[0] === "skipped" && w.gloss.length) out.push(`${w.text}: omitida y con seña`);
    if (w.states[0] === "missing" && /[a-z]/i.test(w.text) && !w.gloss.length) out.push(`${w.text}: faltante y sin deletrear`);
  }
  if (s.words.some((w) => w.states[0] === "face") && !s.marks.some((m) => m.preset === "nmm_yes_no_question")) out.push("dice que va en la cara y la cara no hace nada");
  return out;
}
export function resumen(casos: Caso[], find: FindSign, todo = true) {
  const cat = new Map<number, [number, number]>(), mal: { c: Caso; f: string[] }[] = []; let palabras = 0, bien = 0;
  for (const c of casos) { const f = fallos(c, find); if (f.length) mal.push({ c, f }); for (const k of c.cats) { const x = cat.get(k) ?? [0, 0]; cat.set(k, [x[0] + (f.length ? 0 : 1), x[1] + 1]); } palabras += c.words.length; bien += c.words.length - f.filter((x) => x.includes(", se esperaba ") && !/^(cara|primero|último)/.test(x)).length; }
  if (todo) for (const { c, f } of mal) console.log(`${c.id} [${c.cats}] ${c.text}\n     ${f.join(" · ")}  (${c.note ?? ""})`);
  console.log(`Oraciones: ${casos.length - mal.length} de ${casos.length} · palabras: ${bien} de ${palabras}\nPor categoría: ${[...cat].sort((a, b) => a[0] - b[0]).map(([k, [a, b]]) => `${k}: ${a}/${b}`).join(" · ")}`); return mal.length;
}
/** las señas que la página puede mostrar hoy en esta máquina, con la misma lista y el mismo buscador que ella */
export async function senasHoy(): Promise<string[]> {
  const { cargarCatalogo } = await import("./catalogo"), { finder, loadTakes } = await import("@/lib/pilot"), { loadLifeprint, signIndex, withLifeprint } = await import("@/lib/lifeprint");
  // la misma lista que la página: `cat.signs` trae además las palabras que la app deletrea porque su video no muestra la seña
  const cat = await cargarCatalogo(), lp = await loadLifeprint(), takes = await loadTakes(), p = withLifeprint(cat.signs.filter((x) => !x.sign_id.startsWith("LP:")), lp), find = finder(p, takes), v = [...new Set([...signIndex(p).keys(), ...takes.filter((t) => t.tipo === "sena").map((t) => t.glosa)])].filter((k) => find(k)).sort();
  return v;
}
export default async function ([que = "trabajo", ...resto]: string[]) {
  if (que === "senas") {
    const v = await senasHoy();
    writeFileSync(path.join(DIR, "senas.json"), `[\n${v.map((x) => JSON.stringify(x)).join(",\n")}\n]\n`); console.log(`${v.length} señas`); return;
  }
  const find = buscador();
  if (que === "ver") { for (const t of resto.flatMap((x) => splitSentences(x).list)) { const s = englishToAsl(t, find); console.log(`${t}\n  ${s.pattern ?? "SIN FORMA"} · ${s.gloss.map((g) => g.label).join(" ")} · ${s.marks.map((m) => `${m.preset.slice(4)} ${m.from}-${m.to}`).join(", ")}\n  ${s.words.map((w) => `${w.text}:${w.states.join("+")}`).join(" ")}\n  ${[...sinPerder(t, s), ...s.guides.map((g) => `${g.kind}${g.try ? ` → ${g.try}` : ""}`)].join(" · ")}`); } return; }
  resumen(leer(que.endsWith(".json") ? que : `${que}.json`), find);
}
