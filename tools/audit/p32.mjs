#!/usr/bin/env node
// P-32 (D-I8-60): la imagen a ciegas de todas las AMARILLA que pasan lo demás. No activa nada.
//   node tools/audit/p32.mjs sorteo                    mezcla las AMARILLA de hoy con 48 ROJA de control; escribe tools/audit/out/p32/{mezcla,control}.json (no abrirlos antes de juzgar)
//   node tools/audit/p32.mjs juzgar <juicios.json>     {"1": 0, …}, una nota por número; escribe docs/audit/imagen_ciega.json. Después, pnpm audit:states
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const R = path.resolve(import.meta.dirname, "../.."), OUT = path.join(import.meta.dirname, "out/p32"), json = (f) => JSON.parse(readFileSync(path.resolve(R, f), "utf8")), [orden, ...args] = process.argv.slice(2);
const AV = ["woman", "man"], hash = (s) => createHash("sha256").update(s).digest("hex"), porHash = (pre) => (a, b) => (hash(`${pre}:${a}`) < hash(`${pre}:${b}`) ? -1 : 1), CONTROLES = 48;
const M = json("docs/audit/fidelidad_medida.json"), medida = new Map(M.palabras.map((p) => [p.glosa, p]));

if (orden === "sorteo") {
  const T = json("apps/web/src/lib/fidelity.json"), de = (e) => M.palabras.filter((p) => (p.i8 ? T.signs_i8 : T.signs)[p.id] === e), FORMA = new Set(["yemas", "yemas_p90", "palma", "posicion"]);
  const A = de("AMARILLA").map((p) => p.glosa), C = de("ROJA").filter((p) => AV.some((q) => p[q].fallas.some((x) => FORMA.has(x)))).map((p) => p.glosa).sort(porHash("P32-control")).slice(0, CONTROLES);
  mkdirSync(OUT, { recursive: true }); writeFileSync(path.join(OUT, "control.json"), JSON.stringify(C)); writeFileSync(path.join(OUT, "mezcla.json"), JSON.stringify([...A, ...C].sort(porHash("P32-orden")))); console.log(`${A.length} AMARILLA y ${C.length} ROJA de control`);
} else if (orden === "juzgar") {
  const J = json(args[0]), L = json(path.join(OUT, "mezcla.json")), C = new Set(json(path.join(OUT, "control.json")));
  const F = L.map((glosa, i) => { const imagen = J[i + 1], plan = json(path.join(OUT, "ciego", `${i}.json`)); if (![0, 1, 2].includes(imagen)) throw new Error(`n.º ${i + 1}: falta el juicio`); if (plan.sha256 !== medida.get(glosa).sha256) throw new Error(`${glosa}: la lámina es de otro clip`); return { glosa, sha256: plan.sha256, imagen, ...(C.has(glosa) ? { control: true } : {}) }; });
  const dos = (xs) => xs.filter((x) => x.imagen === 2).length, ctl = F.filter((x) => x.control), otras = F.filter((x) => !x.control), a = dos(ctl) / ctl.length, b = dos(otras) / otras.length, distingue = a > b, r = { controles: ctl.length, distintos_en_controles: dos(ctl), palabras: otras.length, distintas: dos(otras), el_ojo_distingue: distingue };
  writeFileSync(path.join(R, "docs/audit/imagen_ciega.json"), `{\n "_": "Imagen a ciegas de las AMARILLA que pasan las demás señales, mezcladas con ROJA de control (P-32, D-I8-60). 0 igual, 1 diferencias pequeñas, 2 distinta. Lo juzgó Claude, que no domina ASL: no es una validación. Lo escribe tools/audit/p32.mjs juzgar; lo lee tools/audit/estados.mjs, donde un 2 es ROJA mientras siga con ese clip.",\n "resumen": ${JSON.stringify(r)},\n "palabras": [\n${(distingue ? F : []).sort((x, y) => (x.glosa < y.glosa ? -1 : 1)).map((x) => `  ${JSON.stringify(x)}`).join(",\n")}\n ]\n}\n`);
  console.log(r);
} else { console.error(readFileSync(import.meta.filename, "utf8").split("\n").slice(1, 4).map((l) => l.slice(3)).join("\n")); process.exit(2); }
