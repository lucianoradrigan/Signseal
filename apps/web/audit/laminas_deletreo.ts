/**
 * Láminas del deletreo a 4 letras por segundo (I8, T09), para mirar lo que mide deletreo.ts. Sin fotogramas de ningún video.
 *   node tools/audit/cargador.mjs laminas_deletreo.ts [palabras de la tira, con comas]
 * Escribe en tools/audit/out/laminas: deletreo_palabras_{woman_diestra,man_zurda}.jpg (cada letra a la mitad de su tiempo; la foto
 * centra la mano, así que el corrimiento de las dobles no se ve aquí: lo mide deletreo.ts), deletreo_zurda.jpg (26 letras, mano izquierda) y deletreo_tira_<palabra>.jpg (todos los cuadros).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { mirrorPose } from "@signseal/asl-core";
import { ASL_MODELS } from "@/lib/playerPoses";
import { SPELL_WORDS } from "@/lib/letters";
import { cargarCatalogo, letra, QUIENES, type Quien } from "./catalogo";
import { ABC, armar, type Deletreo } from "./deletreo";
import type { Toma } from "./estudio";
import { fotografiar, SALIDA } from "./laminas";

const PY = process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python";
export default async function ([tiras = "HELLO,DOG"]: string[]) {
  const cat = await cargarCatalogo(), tmp = path.join(SALIDA, `del_${process.pid}`), dest = path.join(SALIDA, "laminas"), tomas: { f: string; t: Toma }[] = [], hojas: { salida: string; cols: number; celdas: { f: string; texto: string }[] }[] = [];
  mkdirSync(tmp, { recursive: true }); mkdirSync(dest, { recursive: true });
  const foto = (q: Quien, zurda: boolean, d: Pick<Deletreo, "poses">, i: number, t: Partial<Toma> = {}) => {
    const f = `${tomas.length}.png`, ps = d.poses.slice(Math.max(0, i - 8), i + 1).map((p) => (zurda ? mirrorPose(p) : p));
    tomas.push({ f: path.join(tmp, f), t: { url: ASL_MODELS[q], poses: ps, vista: "mano", lado: zurda ? "left" : "right", sola: true, W: 260, H: 260, palmas: 2.9, ...t } }); return f;
  };
  for (const [q, zurda] of [["woman", false], ["man", true]] as const) hojas.push({ salida: path.join(dest, `deletreo_palabras_${q}_${zurda ? "zurda" : "diestra"}.jpg`), cols: 14, celdas: SPELL_WORDS.flatMap((w) => {
    const d = armar(cat, w, 4); return d.segs.filter((s) => !s.transition).map((s, k) => ({ f: foto(q, zurda, d, Math.floor((s.start + s.end - 1) / 2)), texto: `${w} ${k + 1}: ${w[k]}` }));
  }) });
  hojas.push({ salida: path.join(dest, "deletreo_zurda.jpg"), cols: 8, celdas: [...ABC].flatMap((L) => QUIENES.map((q) => { const a = letra(cat, L); return { f: foto(q, true, a, L === "J" || L === "Z" ? 0 : 30), texto: `${L} ${q} zurda` }; })) });
  for (const w of tiras.split(",")) for (const vista of ["mano", "cuerpo"] as const) {
    const d = armar(cat, w, 4), de = (i: number) => d.segs.find((s) => i >= s.start && i < s.end)!;
    hojas.push({ salida: path.join(dest, `deletreo_tira_${w}_${vista}.jpg`), cols: 14, celdas: d.poses.map((_, i) => ({ f: foto("woman", false, d, i, vista === "cuerpo" ? { vista, sola: false } : { palmas: 3.6 }), texto: `${i} ${de(i).transition ? ">" : ""}${w[de(i).clip]}` })) });
  }
  try {
    await fotografiar(tomas, 6);
    writeFileSync(path.join(tmp, "plan.json"), JSON.stringify(hojas));
    console.log(execFileSync(PY, [path.join(SALIDA, "../deletreo.py"), tmp], { encoding: "utf8" }).trim());
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
