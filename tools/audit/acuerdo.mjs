#!/usr/bin/env node
// Compara el juicio a ojo (docs/audit/revision_visual.json) con el banco: calibra umbrales y mide el acuerdo (D-I8-12).
//   node tools/audit/acuerdo.mjs <medidas.json> [--ronda 1]        acuerdo por aspecto y por estado, con los umbrales del archivo
//   node tools/audit/acuerdo.mjs <medidas.json> --forma --ronda 1  desacuerdos de forma para cada par yemas / p90
import { readFileSync } from "node:fs";
import path from "node:path";

const a = process.argv.slice(2), ronda = Number(a[a.indexOf("--ronda") + 1]) || 0, R = path.resolve(import.meta.dirname, "../..");
const M = JSON.parse(readFileSync(a[0], "utf8")), V = JSON.parse(readFileSync(path.join(R, "docs/audit/revision_visual.json"), "utf8")), C = M.columnas_de_valores_en_palabras;
const ASPECTO = { forma: ["yemas", "yemas_p90", "dedos"], orientacion: ["palma"], lugar: ["posicion", "contacto_cara", "contacto_manos", "en_tronco"], movimiento: ["amplitud", "desfase"] };
const filas = V.palabras.filter((x) => !ronda || x.ronda === ronda).flatMap((x) => { const p = M.palabras.find((q) => q.glosa === x.glosa); return p ? ["woman", "man"].map((q) => ({ g: x.glosa, q, ojo: x[q], f: p[q].fallas, v: (id) => p[q].valores[C.indexOf(id)] })) : []; });

if (a.includes("--forma")) {
  const malos = (y, p9) => filas.filter((x) => x.ojo[0] !== null && (x.ojo[0] === 2) !== (x.v("yemas") > y || x.v("yemas_p90") > p9 || x.v("dedos") < 0.9)).length;
  const Y = Array.from({ length: 14 }, (_, i) => (13 + i) / 100), P = Array.from({ length: 16 }, (_, i) => (28 + i) / 100);
  console.log("p90 \\ yemas", Y.join(" ")); for (const p of P) console.log(String(p).padEnd(11), Y.map((y) => String(malos(y, p)).padStart(4)).join(" "));
  process.exit(0);
}
const cuenta = { si: 0, n: 0 }, tabla = {};
for (const [k, ids] of Object.entries(ASPECTO)) {
  const i = V.orden.indexOf(k), t = (tabla[k] = { "ojo 2, banco falla": 0, "ojo 2, banco pasa": 0, "ojo 0-1, banco falla": 0, "ojo 0-1, banco pasa": 0 });
  for (const x of filas) if (x.ojo[i] !== null) t[`ojo ${x.ojo[i] === 2 ? "2" : "0-1"}, banco ${ids.some((id) => x.f.includes(id)) ? "falla" : "pasa"}`]++;
}
console.table(tabla);
const palabras = [...new Set(filas.map((x) => x.g))].map((g) => { const f = filas.filter((x) => x.g === g), ojo = f.some((x) => x.ojo.includes(2)), banco = f.some((x) => x.f.length); cuenta.n++; if (ojo === banco) cuenta.si++; return { seña: g, ojo: ojo ? "ROJA" : "AMARILLA", banco: banco ? "ROJA" : "AMARILLA", acuerdo: ojo === banco ? "sí" : "NO", fallas: [...new Set(f.flatMap((x) => x.f))].join(" ") }; });
const letras = V.letras.filter((x) => !ronda || x.ronda === ronda).flatMap((x) => { const p = M.letras.find((q) => q.glosa === x.letra); if (!p) return []; const ojo = x.woman === 2 || x.man === 2, F = [...new Set([...p.woman.fallas, ...p.man.fallas])]; return [{ seña: x.letra, ojo: ojo ? "ROJA" : "AMARILLA", banco: F.length ? "ROJA" : "AMARILLA", acuerdo: ojo === !!F.length ? "sí" : "NO", fallas: F.join(" ") }]; });
console.table([...palabras, ...letras]);
const n = (x) => `${x.filter((y) => y.acuerdo === "sí").length} de ${x.length}`;
console.log(`Mismo estado: palabras ${n(palabras)}; letras ${n(letras)}`);
