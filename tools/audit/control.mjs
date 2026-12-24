#!/usr/bin/env node
// Las 20 palabras de control de la Fase 4 (D-I8-21). Se eligen por hash dentro de cada grupo, sin mirar ningún valor: de las medidas
// solo se usa si la palabra se pudo medir y qué contactos posibles tiene su video.
//   node tools/audit/control.mjs            las muestra
//   node tools/audit/control.mjs --escribir  las guarda en docs/audit/control_palabras.json (solo si no existe)
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const R = path.resolve(import.meta.dirname, "../.."), json = (f) => JSON.parse(readFileSync(path.join(R, f), "utf8")), OUT = path.join(R, "docs/audit/control_palabras.json");
const M = json("docs/audit/fidelidad_medida.json"), I = json("docs/audit/inventario_visible.json"), spec = json("tools/avatars/manos_por_palabra.json");
const C = M.columnas_de_valores_en_palabras, hay = (p, id) => p.woman.valores[C.indexOf(id)] !== null, dur = new Map(I.palabras.map((p) => [`LP:${p.glosa}`, p]));
const orden = (p) => createHash("sha256").update(`T10:${p.glosa}`).digest("hex"), conForma = new Set(Object.values(spec).map((s) => s.gloss).filter(Boolean));
const P = M.palabras.filter((p) => p.fuente !== "plantilla" && !p.girada && hay(p, "yemas") && p.glosa.length > 1).sort((a, b) => (orden(a) < orden(b) ? -1 : 1)), usadas = new Set();
const toma = (n, si) => { const xs = P.filter((p) => !usadas.has(p.glosa) && si(p)).slice(0, n); xs.forEach((p) => usadas.add(p.glosa)); return xs.map((p) => p.glosa); };
const libre = (p) => !conForma.has(p.glosa), cara = (p) => hay(p, "contacto_cara"), manos = (p) => hay(p, "contacto_manos"), de = (f, si) => (p) => p.fuente === f && libre(p) && si(p), tope = (p) => p.fuente === "lhts" && (dur.get(p.id)?.cuadros ?? 0) >= 96;
const grupos = {
  "con forma de mano asignada (manos_por_palabra.json)": toma(4, (p) => conForma.has(p.glosa)),
  "contacto posible con la cara": [...toma(2, de("lifeprint", cara)), ...toma(2, de("lhts", (p) => cara(p) && !tope(p)))],
  "contacto posible entre manos": [...toma(2, de("lifeprint", (p) => manos(p) && !cara(p))), ...toma(2, de("lhts", (p) => manos(p) && !cara(p) && !tope(p)))],
  "sin contacto, con recorrido": [...toma(2, de("lifeprint", (p) => !manos(p) && !cara(p) && hay(p, "amplitud"))), ...toma(2, de("lhts", (p) => !manos(p) && !cara(p) && hay(p, "amplitud") && !tope(p)))],
  "mano casi quieta: importa la forma": toma(2, (p) => libre(p) && !hay(p, "amplitud") && !tope(p)),
  "clip que llegó al tope de 3 segundos": toma(2, (p) => libre(p) && tope(p)),
};
console.log(grupos, usadas.size);
if (process.argv.includes("--escribir")) { if (existsSync(OUT)) { console.error("ya existe: el conjunto de control no cambia"); process.exit(1); } writeFileSync(OUT, `${JSON.stringify({ _: "Conjunto fijo de la Fase 4 (D-I8-21), elegido por hash antes de medir. No se cambia. Lo escribe tools/audit/control.mjs", grupos }, null, 1)}\n`); }
