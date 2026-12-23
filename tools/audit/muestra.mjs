#!/usr/bin/env node
// Muestra para calibrar los umbrales (D-I8-12): 10 palabras, dos por cada quinto del error de yemas, elegidas por hash.
// Imprime solo los nombres, para juzgar a ojo sin conocer los valores. Uso: node tools/audit/muestra.mjs <ronda 1, 2 o 3> [medidas.json]
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

const ronda = Number(process.argv[2] ?? 1), f = process.argv[3] ?? path.resolve(import.meta.dirname, "../../docs/audit/fidelidad_medida.json");
const j = JSON.parse(readFileSync(f, "utf8")), k = j.columnas_de_valores_en_palabras.indexOf("yemas");
const VISTAS = ["boat", "curious", "e", "eat", "frog", "many", "mother", "motor mouth", "santa says goodbye", "ski", "sneakers", "y"];      // las miró T05
const orden = (g) => createHash("sha256").update(`T06:${g}`).digest("hex"), porHash = (a, b) => (orden(a) < orden(b) ? -1 : 1);
const P = j.palabras.filter((p) => p.fuente !== "plantilla" && !p.girada && !VISTAS.includes(p.glosa.replace(/_/g, " ")))
  .map((p) => ({ g: p.glosa, id: p.id, e: (p.woman.valores[k] + p.man.valores[k]) / 2, medible: p.woman.valores[k] !== null && p.man.valores[k] !== null })).filter((p) => p.medible).sort((a, b) => a.e - b.e || (a.id < b.id ? -1 : 1));
const quinto = Math.ceil(P.length / 5);
console.log("palabras:", [0, 1, 2, 3, 4].flatMap((q) => P.slice(q * quinto, (q + 1) * quinto).map((p) => p.g).sort(porHash).slice(2 * (ronda - 1), 2 * ronda)).sort().join(","));
console.log("letras:", [..."ABCDEFGHIKLMNOPQRSTUVWXY"].sort(porHash).slice(0, 5).sort().join(","));
