#!/usr/bin/env node
// Cejas y dedos cerrados de las siete preguntas (D-WH-01). Escribe `brows` y `folds` en la entrada de cada una de private/i8/palabras/ajustadas.json; no cambia ningún clip.
//   node tools/audit/preguntas.mjs           comprueba que cada pregunta lleve lo de esta tabla y que su clip sea el que se miró
//   node tools/audit/preguntas.mjs poner     lo escribe; repetirlo no cambia nada
//   node tools/audit/preguntas.mjs quitar    vuelve a las cejas y los dedos de antes, con los mismos clips
// Correrlo después de `lotes.mjs cerrar`, que escribe la entrada sin estos datos.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const I8 = path.resolve(import.meta.dirname, "../../apps/web/public/avatars/private/i8"), F = path.join(I8, "palabras/ajustadas.json"), orden = process.argv[2] ?? "comprobar";
/** cuánto bajan las cejas mientras dura la seña, y en cuántos cuadros llegan y se van */
const CEJAS = 1, RAMPA = 6;
/** clip mirado (sha256, 12 cifras) y dedos que su video muestra cerrados: mano, dedos (I, M, R, L) y cuadros */
const TABLA = {
  who: ["a2da393696bd", [["right", "MRL", 0, 40]]],
  what: ["a46fac86f4bc"],
  where: ["a5c7a6c42452", [["right", "MRL", 0, 60]]],
  when: ["2a5c8a2ba9ba", [["right", "MRL", 0, 66], ["left", "MRL", 0, 66]]],
  why: ["6973d1d4d104"],
  which: ["8e1f25f89a43"],
  how: ["2d1b3ba62234"],
};
if (!["comprobar", "poner", "quitar"].includes(orden)) { console.error("uso: preguntas.mjs [comprobar | poner | quitar]"); process.exit(2); }
const j = JSON.parse(readFileSync(F, "utf8")), mal = [];
for (const [glosa, [sha, dedos]] of Object.entries(TABLA)) {
  const e = j.senas.find((x) => x.glosa === glosa); if (!e) { mal.push(`${glosa}: no está en ajustadas.json`); continue; }
  const hoy = createHash("sha256").update(readFileSync(path.join(I8, "..", e.file))).digest("hex").slice(0, 12);
  if (orden === "quitar") { delete e.brows; delete e.folds; continue; }
  if (hoy !== sha) { mal.push(`${glosa}: el clip es ${hoy} y se miró ${sha}; hay que volver a mirarlo`); continue; }
  const brows = Array.from({ length: e.n }, (_, t) => +(CEJAS * Math.min(1, (t + 1) / RAMPA, (e.n - t) / RAMPA)).toFixed(2)), folds = dedos?.map(([side, fingers, from, to]) => ({ side, fingers, from, to }));
  if (orden === "comprobar") { if (JSON.stringify(e.brows) !== JSON.stringify(brows) || JSON.stringify(e.folds) !== JSON.stringify(folds)) mal.push(`${glosa}: le faltan las cejas o los dedos de la tabla`); continue; }
  e.brows = brows; if (folds) e.folds = folds; else delete e.folds;
}
if (mal.length) { console.error(`✗ ${mal.join("\n✗ ")}`); process.exit(1); }
if (orden !== "comprobar") writeFileSync(F, `${JSON.stringify(j, null, 1)}\n`);
console.log(`✓ ${Object.keys(TABLA).length} preguntas (${orden})`);
