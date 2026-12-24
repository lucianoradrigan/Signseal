#!/usr/bin/env node
// Respuesta de la persona a P-25 (D-I8-47): las AMARILLA que T12 ajustó por D-I8-40 vuelven a su clip anterior; los clips nuevos quedan como candidatos.
//   node tools/audit/p25.mjs revertir                 una sola vez: private/i8/activos.json vuelve al clip de antes de T12, y las entradas nuevas pasan a palabras/candidatas_p25.json
//   node tools/audit/p25.mjs muestra [40]             las palabras de la prueba, por hash `P25-40:<palabra>` (semilla fija)
//   node tools/audit/p25.mjs manifiesto <ruta>        manifiesto de prueba con las candidatas puestas, para SIGNSEAL_ACTIVOS; no toca el de la app
//   node tools/audit/p25.mjs activar '["glosa"]'      activa, una por una, las candidatas que cumplieron D-I8-48
//   node tools/audit/p25.mjs descartar                las candidatas que quedan pasan a "descartada" (la prueba de D-I8-48 no pasó, D-I8-49); no cambia lo que se ve
// No borra ningún clip. `lotes.mjs` no deja que estas palabras entren en otro lote mientras sigan en docs/audit/p25.json.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const R = path.resolve(import.meta.dirname, "../.."), I8 = path.join(R, "apps/web/public/avatars/private/i8"), PRIV = path.dirname(I8), REG = path.join(R, "docs/audit/lotes.json"), F = path.join(R, "docs/audit/p25.json");
const ACT = path.join(I8, "activos.json"), AJ = path.join(I8, "palabras/ajustadas.json"), CAND = "palabras/candidatas_p25.json", INDICE = "palabras/indice.json", ANTES = "db3d49f";
const json = (f) => JSON.parse(readFileSync(f, "utf8")), escribir = (f, x) => writeFileSync(f, `${JSON.stringify(x, null, 1)}\n`), sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex").slice(0, 12), hash = (s) => createHash("sha256").update(s).digest("hex");
/** los clips se llaman por su palabra, salvo BEFORE, que usa la entrada `past` */
const clave = (g) => (g === "before" ? "past" : g);
/** cambia el resultado de unas entradas de lotes.json sin tocar el formato: una palabra por línea */
const enLotes = (cambio) => { const t = readFileSync(REG, "utf8").split("\n"); let ajuste = 0, n = 0; const o = t.map((l) => { const c = /^\{ "lote": (\d+),/.exec(l); if (c) ajuste = Number(c[1]); if (!l.startsWith(' {"glosa"')) return l; const coma = l.endsWith(","), p = JSON.parse(coma ? l.slice(0, -1) : l), q = cambio(p, ajuste); if (!q) return l; n++; return ` ${JSON.stringify(q)}${coma ? "," : ""}`; });
  const L = JSON.parse(o.join("\n")).lotes, cuenta = new Map(L.map((l) => [l.lote, l.palabras.filter((p) => p.resultado === "activada")]));
  writeFileSync(REG, o.map((l) => l.replace(/^(\{ "lote": (\d+),.*"activadas": )\d+(, "sin_fallas": )\d+/, (_, a, k, b) => `${a}${cuenta.get(Number(k)).length}${b}${cuenta.get(Number(k)).filter((p) => !p.quedan).length}`)).join("\n")); return n; };
const guardar = (d) => writeFileSync(F, `{\n"_": ${JSON.stringify(d._)},\n"palabras": [\n${d.palabras.map((p) => JSON.stringify(p)).join(",\n")}\n]\n}\n`);
const [orden, arg] = process.argv.slice(2);
if (orden === "revertir") {
  if (existsSync(F)) throw new Error("ya se revirtió: existe docs/audit/p25.json");
  const L = json(REG).lotes, primero = new Map(); for (const l of L) if (l.ajuste === 8) for (const p of l.palabras) if (p.resultado === "activada") primero.set(p.glosa, l.lote);
  const vieja = new Map(JSON.parse(execFileSync("git", ["show", `${ANTES}:docs/audit/fidelidad_medida.json`], { cwd: R, encoding: "utf8", maxBuffer: 1 << 28 })).palabras.map((p) => [p.glosa, p]));
  const act = json(ACT), aj = json(AJ), I = new Map(json(path.join(I8, INDICE)).senas.map((e) => [e.glosa, e])), cand = [], filas = [];
  for (const [g, lote] of primero) {
    const k = clave(g), e = aj.senas.find((x) => x.glosa === k), v = vieja.get(g), previo = v.i8 ? path.join(PRIV, I.get(k).file) : path.join(PRIV, e.ajustado_de.file);
    if (!e || act.palabras[k] !== "palabras/ajustadas.json") throw new Error(`${g}: no está activa`);
    if (sha(previo) !== v.sha256) throw new Error(`${g}: el clip anterior no es el que se veía antes de T12`);
    const otros = L.filter((l) => l.lote > lote && l.palabras.some((p) => p.glosa === g && p.resultado === "activada")).map((l) => l.ajuste);
    if (v.i8) act.palabras[k] = INDICE; else delete act.palabras[k];
    cand.push(e); filas.push({ glosa: g, lote, ...(otros.length ? { otros_ajustes: otros } : {}), antes: v.sha256, candidata: sha(path.join(PRIV, e.file)), estado: "candidata" });
  }
  aj.senas = aj.senas.filter((e) => !cand.includes(e));
  escribir(path.join(I8, CAND), { fuente: aj.fuente, senas: cand }); escribir(AJ, aj); escribir(ACT, act);
  const n = enLotes((p, lote) => (primero.has(p.glosa) && lote >= primero.get(p.glosa) && p.resultado === "activada" ? { ...p, resultado: "candidata" } : null));
  guardar({ _: "Palabras AMARILLA que T12 ajustó por D-I8-40 y volvieron a su clip anterior por decisión de la persona (P-25, D-I8-47). antes y candidata: sha256 de cada clip; otros_ajustes: vueltas posteriores que la candidata también lleva. Lo escribe tools/audit/p25.mjs", palabras: filas.sort((a, b) => (a.glosa < b.glosa ? -1 : 1)) });
  console.log(`${filas.length} palabras vuelven a su clip anterior (${filas.filter((f) => f.otros_ajustes).length} llevaban otro ajuste encima); ${n} entradas de lotes.json pasan a "candidata"`);
} else if (orden === "muestra") console.log(json(F).palabras.map((p) => p.glosa).sort((a, b) => (hash(`P25-40:${a}`) < hash(`P25-40:${b}`) ? -1 : 1)).slice(0, Number(arg ?? 40)).join(","));
else if (orden === "manifiesto") { const a = json(ACT); for (const p of json(F).palabras) if (p.estado !== "activada") a.palabras[clave(p.glosa)] = CAND; escribir(path.resolve(arg), a); }
else if (orden === "activar") {
  const G = JSON.parse(arg), d = json(F), act = json(ACT), aj = json(AJ), cand = json(path.join(I8, CAND)).senas;
  for (const g of G) { const p = d.palabras.find((x) => x.glosa === g), k = clave(g), e = cand.find((x) => x.glosa === k); if (p?.estado !== "candidata" || !e) throw new Error(`${g}: no es candidata`); if (sha(path.join(PRIV, e.file)) !== p.candidata) throw new Error(`${g}: cambió su clip`); aj.senas = [...aj.senas.filter((x) => x.glosa !== k), e]; act.palabras[k] = "palabras/ajustadas.json"; p.estado = "activada"; }
  escribir(AJ, aj); escribir(ACT, act); enLotes((p) => (G.includes(p.glosa) && p.resultado === "candidata" ? { ...p, resultado: "activada" } : null)); guardar(d); console.log(`${G.length} activadas`);
} else if (orden === "descartar") { const d = json(F); let n = 0; for (const p of d.palabras) if (p.estado === "candidata") { p.estado = "descartada"; n++; } guardar(d); console.log(`${n} descartadas`); }
else { console.error(readFileSync(import.meta.filename, "utf8").split("\n").slice(1, 9).map((l) => l.slice(3)).join("\n")); process.exit(2); }
