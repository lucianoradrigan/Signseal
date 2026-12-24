#!/usr/bin/env node
// P-30 (D-I8-58): ¿acierta `contacto_cara`? Compara la medida con lo que se anotó mirando 40 palabras. No activa nada ni cambia estados.
//   node tools/audit/p30.mjs sorteo      20 que fallan y 20 que pasan, mezcladas; escribe tools/audit/out/p30/mezcla.json (solo palabras, sin el resultado)
// Las láminas salen de apps/web/audit/contacto_visto.ts y tools/audit/contacto_visto.py.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const R = path.resolve(import.meta.dirname, "../.."), OUT = path.join(import.meta.dirname, "out/p30"), json = (f) => JSON.parse(readFileSync(path.resolve(R, f), "utf8")), [orden] = process.argv.slice(2);
const AV = ["woman", "man"], hash = (s) => createHash("sha256").update(s).digest("hex"), porHash = (pre) => (a, b) => (hash(`${pre}:${a}`) < hash(`${pre}:${b}`) ? -1 : 1);

if (orden === "sorteo") {
  const M = json("docs/audit/fidelidad_medida.json"), T = json("apps/web/src/lib/fidelity.json"), i = M.columnas_de_valores_en_palabras.indexOf("contacto_cara");
  const P = M.palabras.filter((p) => ["ROJA", "AMARILLA"].includes((p.i8 ? T.signs_i8 : T.signs)[p.id]) && AV.some((q) => p[q].valores[i] !== null)), falla = (p) => AV.some((q) => p[q].fallas.includes("contacto_cara"));
  const de = (si) => P.filter((p) => falla(p) === si).map((p) => p.glosa).sort(porHash("P30-40")).slice(0, 20);
  mkdirSync(OUT, { recursive: true }); writeFileSync(path.join(OUT, "mezcla.json"), JSON.stringify([...de(true), ...de(false)].sort(porHash("P30-orden"))));
  console.log(`40 palabras de ${P.length} medibles · ${path.relative(R, OUT)}/mezcla.json`);
} else { console.error(readFileSync(import.meta.filename, "utf8").split("\n").slice(1, 5).map((l) => l.slice(3)).join("\n")); process.exit(2); }
