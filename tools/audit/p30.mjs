#!/usr/bin/env node
// P-30 (D-I8-58): ¿acierta `contacto_cara`? Compara la medida con lo que se anotó mirando 40 palabras. No activa nada ni cambia estados.
//   node tools/audit/p30.mjs sorteo      20 que fallan y 20 que pasan, mezcladas; escribe tools/audit/out/p30/mezcla.json (solo palabras, sin el resultado)
//   node tools/audit/p30.mjs comparar <nueva.json> <control.json>      la medida de hoy y la nueva contra docs/audit/contacto_40.json; escribe docs/audit/contacto_40_resultado.json
// Las láminas salen de apps/web/audit/contacto_visto.ts y tools/audit/contacto_visto.py.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const R = path.resolve(import.meta.dirname, "../.."), OUT = path.join(import.meta.dirname, "out/p30"), json = (f) => JSON.parse(readFileSync(path.resolve(R, f), "utf8")), [orden, ...args] = process.argv.slice(2);
const AV = ["woman", "man"], hash = (s) => createHash("sha256").update(s).digest("hex"), porHash = (pre) => (a, b) => (hash(`${pre}:${a}`) < hash(`${pre}:${b}`) ? -1 : 1);

if (orden === "sorteo") {
  const M = json("docs/audit/fidelidad_medida.json"), T = json("apps/web/src/lib/fidelity.json"), i = M.columnas_de_valores_en_palabras.indexOf("contacto_cara");
  const P = M.palabras.filter((p) => ["ROJA", "AMARILLA"].includes((p.i8 ? T.signs_i8 : T.signs)[p.id]) && AV.some((q) => p[q].valores[i] !== null)), falla = (p) => AV.some((q) => p[q].fallas.includes("contacto_cara"));
  const de = (si) => P.filter((p) => falla(p) === si).map((p) => p.glosa).sort(porHash("P30-40")).slice(0, 20);
  mkdirSync(OUT, { recursive: true }); writeFileSync(path.join(OUT, "mezcla.json"), JSON.stringify([...de(true), ...de(false)].sort(porHash("P30-orden"))));
  console.log(`40 palabras de ${P.length} medibles · ${path.relative(R, OUT)}/mezcla.json`);
} else if (orden === "comparar") {
  const M = json("docs/audit/fidelidad_medida.json"), hoy = new Map(M.palabras.map((p) => [p.glosa, p])), nueva = new Map(json(args[0]).map((p) => [p.glosa, p])), LIM = 0.025;
  const filas = json("docs/audit/contacto_40.json").palabras.map(({ glosa, tramos: T }) => {
    const p = hoy.get(glosa), x = nueva.get(glosa); if (p.sha256 !== x.sha256) throw new Error(`${glosa}: otro clip`);
    const falta = (v) => T.some((t) => t[0] === v && t.slice(1).includes("no"));
    return { glosa, visto: falta("sí") ? "defecto" : falta("duda") ? "duda" : "bien", hoy: AV.some((q) => p[q].fallas.includes("contacto_cara")) ? "falla" : "pasa", nueva: AV.some((q) => x[q] !== null && x[q] > LIM) ? "falla" : x.woman === null && x.man === null ? "no medible" : "pasa", valores: [x.woman, x.man] };
  });
  const claras = filas.filter((f) => f.visto !== "duda"), cuenta = (k) => { const fa = claras.filter((f) => f.visto === "bien" && f[k] === "falla").length, no = claras.filter((f) => f.visto === "defecto" && f[k] !== "falla").length; return { falsas_alarmas: fa, no_detectados: no, coincide: claras.length - fa - no }; };
  const C = json(args[1]).filter((x) => x.lejos).sort((a, b) => a.i - b.i).slice(0, 24), ctl = Object.fromEntries(AV.map((q) => [q, C.filter((x) => x.lejos[q] > LIM).length])), a = cuenta("hoy"), b = cuenta("nueva");
  const cumple = { menos_falsas_alarmas: b.falsas_alarmas < a.falsas_alarmas, menos_no_detectados: b.no_detectados < a.no_detectados, coincide_mas: b.coincide > a.coincide, contacto_quitado: C.length === 24 && AV.every((q) => ctl[q] >= 0.9 * C.length) }, se_adopta = Object.values(cumple).every(Boolean);
  writeFileSync(path.join(R, "docs/audit/contacto_40_resultado.json"), `{\n "_": "P-30, D-I8-58: contacto_cara de hoy y la corregida contra lo visto en 40 palabras. Lo escribe tools/audit/p30.mjs comparar.",\n "resumen": ${JSON.stringify({ claras: claras.length, defectos: claras.filter((f) => f.visto === "defecto").length, dudas: filas.length - claras.length, hoy: a, nueva: b, contacto_quitado: { de: C.length, ...ctl }, cumple, se_adopta })},\n "palabras": [\n${filas.map((f) => `  ${JSON.stringify(f)}`).join(",\n")}\n ]\n}\n`);
  console.log(JSON.stringify({ claras: claras.length, hoy: a, nueva: b, control: { de: C.length, ...ctl }, cumple, se_adopta }, null, 1)); console.table(filas.filter((f) => f.hoy !== f.nueva || (f.visto === "defecto") !== (f.nueva === "falla")));
} else { console.error(readFileSync(import.meta.filename, "utf8").split("\n").slice(1, 6).map((l) => l.slice(3)).join("\n")); process.exit(2); }
