#!/usr/bin/env node
// Banco de fidelidad (I8, Fase 2): compara lo que hacen los avatares activos con sus videos de referencia.
//
//   pnpm audit:fidelity --letra T            una letra o varias (T,S,Z): S1–S4 y su lámina
//   pnpm audit:fidelity --palabra mother     una palabra o varias (mother,eat), por glosa o por id
//   pnpm audit:fidelity --todo               las 26 letras y todas las palabras visibles (S1, S2 y S4);
//                                            escribe docs/audit/fidelidad_medida.json
//   pnpm audit:fidelity --nuevas             solo las palabras que tienen versión nueva en activos.json, y cómo eran antes
//   pnpm audit:fidelity --autoprueba         introduce los cuatro errores conocidos y comprueba que se detectan
//   pnpm audit:fidelity --contraste          compara los huesos medidos con los de la app abierta en un navegador
//   pnpm audit:fidelity --geometria          topología de los GLB y distancias entre dedos de cada letra
//
//   --laminas      con --todo, también S3 (tarda y ocupa ~0,5 MB por seña)      --sin-laminas  con --letra o --palabra
//   --tira <n>     lámina larga de una palabra: n instantes seguidos, en dos archivos (cuerpo y mano)
//   SIGNSEAL_AVATARES=antes  mide los avatares anteriores a D-I8-69; escribe en tools/audit/out/t15, nunca en docs/audit
//   SIGNSEAL_AVATARES=r2|r3  mide los de realismo (D-I8-72) o los de la rutina R3; solo con --json
//   SIGNSEAL_ACTIVOS=<ruta>  mide con otro manifiesto, sin tocar el que usa la app (T10)
//   --json <ruta>  dónde escribir el resultado                                  --procesos <n> por defecto 6
//
// Las láminas quedan en tools/audit/out/laminas (ignorada por git: tienen fotogramas de videos con derechos reservados). El JSON
// lleva glosas, hashes y medidas (`leves`: pasa el umbral, pero no el valor de partida; en pantalla, ~): ni landmarks, ni imágenes, ni datos del video. Umbrales congelados: D-I8-13.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const RAIZ = path.resolve(import.meta.dirname, "../.."), OUT = path.join(import.meta.dirname, "out"), PUB = path.join(RAIZ, "apps/web/public");
const ANTES = process.env.SIGNSEAL_AVATARES === "antes", GLB = Object.fromEntries([["woman", "mujer"], ["man", "hombre"]].map(([q, n]) => [q, `models/avatar_asl_${n}${ANTES ? "" : /^r([234]|4b)$/.test(process.env.SIGNSEAL_AVATARES ?? "") ? `_${process.env.SIGNSEAL_AVATARES}` : "_i8"}.glb`]));
const AVATAR = ["woman", "man"], LETRAS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const { values: o } = parseArgs({ args: process.argv.slice(2).filter((x) => x !== "--"), options: { letra: { type: "string" }, palabra: { type: "string" }, todo: { type: "boolean" }, nuevas: { type: "boolean" }, autoprueba: { type: "boolean" }, contraste: { type: "boolean" },
  geometria: { type: "boolean" }, laminas: { type: "boolean" }, "sin-laminas": { type: "boolean" }, json: { type: "string" }, tira: { type: "string", default: "0" }, procesos: { type: "string", default: "6" } } });
const sale = (m) => { console.error(m); process.exit(2); };
if (!(o.letra || o.palabra || o.todo || o.nuevas || o.autoprueba || o.contraste || o.geometria)) sale(readFileSync(import.meta.filename, "utf8").split("\n").slice(1, 22).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
for (const f of [GLB.woman, GLB.man, "avatars/private/letras/clips.json"]) if (!existsSync(path.join(PUB, f))) sale(`Falta apps/web/public/${f}: el banco mide los avatares y las letras privados, y no están en esta máquina.`);

const tmp = path.join(OUT, `proc_${process.pid}`), t0 = Date.now(), ruta = (f) => path.relative(process.cwd(), f);
mkdirSync(tmp, { recursive: true });
let n = 0;
/** ejecuta un encargo en un proceso aparte y devuelve su resultado */
const encargar = (e) => new Promise((ok, mal) => {
  const k = n++, f = path.join(tmp, `${k}.json`), salida = path.join(tmp, `${k}_r.json`);
  writeFileSync(f, JSON.stringify({ ...e, salida }));
  const p = spawn(process.execPath, [path.join(import.meta.dirname, "cargador.mjs"), "principal.ts", f], { stdio: ["ignore", "pipe", "pipe"], env: process.env });
  let err = ""; p.stderr.on("data", (d) => { err += d; }); p.stdout.resume();
  p.on("close", (c) => (c === 0 && existsSync(salida) ? ok(JSON.parse(readFileSync(salida, "utf8"))) : mal(new Error(err.trim().split("\n").slice(-12).join("\n") || `el proceso terminó con código ${c}`))));
});
const marca = (r) => (r.ok === null ? "·" : r.leve ? "~" : r.ok ? "✓" : "✗"), sha = (f) => createHash("sha256").update(readFileSync(path.join(PUB, f))).digest("hex");
const git = (...a) => execFileSync("git", a, { cwd: RAIZ, encoding: "utf8" }).trim();
const segundos = () => `${Math.round((Date.now() - t0) / 1000)} s`;

/** letras y palabras que la app toma de la versión nueva (I8), según el manifiesto local; vacío si no hay */
const F_ACTIVOS = process.env.SIGNSEAL_ACTIVOS ?? path.join(PUB, "avatars/private/i8/activos.json"), ACTIVOS = existsSync(F_ACTIVOS) ? JSON.parse(readFileSync(F_ACTIVOS, "utf8")) : {}, I8 = ACTIVOS.letras ?? {}, I8P = ACTIVOS.palabras ?? {};
/** cabecera común: qué se midió y con qué código */
const cabecera = () => ({ generado: new Date().toISOString().slice(0, 10), commit: git("rev-parse", "--short", "HEAD") + (git("status", "--porcelain", "--", "apps/web/src", "apps/web/audit", "packages/asl-core/src") ? "+cambios" : ""),
  umbrales: "congelados (D-I8-13)", avatares: Object.fromEntries(AVATAR.map((q) => [q, { archivo: GLB[q], sha256: sha(GLB[q]) }])),
  letras_privadas_sha256: sha("avatars/private/letras/clips.json"), ...(Object.keys(I8).length ? { letras_i8: { activas: Object.keys(I8).sort().join(""), archivos: Object.fromEntries([...new Set(Object.values(I8))].map((f) => [f, sha(`avatars/private/i8/${f}`)])) } } : {}),
  ...(Object.keys(I8P).length ? { palabras_i8: { activas: Object.keys(I8P).length, archivos: Object.fromEntries([...new Set(Object.values(I8P))].map((f) => [f, sha(`avatars/private/i8/${f}`)])) } } : {}) });
/** una seña por línea: se puede versionar y comparar con diff. null = no medible */
function guardar(f, senas, antes = []) {
  const reglas = {}, columnas = [...new Set(senas.filter((s) => s.tipo === "palabra").flatMap((s) => [...s.avatares.woman.s1, ...s.avatares.woman.s2].map((r) => r.id)))], linea = (s) => {
    const x = { id: s.id, glosa: s.glosa, fuente: s.fuente, ...(s.i8 ? { i8: true } : {}), sha256: s.sha256, ...(s.avatares.woman.girada ? { girada: true } : {}), ...(s.capas ? { ya_falla: s.capas } : {}) };
    for (const q of AVATAR) {
      const m = s.avatares[q], todas = [...m.s1, ...m.s2];
      for (const r of todas) (reglas[s.tipo] ??= {})[r.id] ??= { mide: r.dice, regla: r.id === "entre" ? "entre los nudillos del medio y del índice" : r.regla };
      x[q] = { fallas: todas.filter((r) => r.ok === false).map((r) => r.id), leves: todas.filter((r) => r.leve).map((r) => r.id), valores: s.tipo === "letra" ? Object.fromEntries(todas.map((r) => [r.id, r.valor])) : columnas.map((c) => todas.find((r) => r.id === c)?.valor ?? null), ...(m.medible === undefined ? {} : { medible: m.medible }), ...(m.s4 ? { modelo: m.s4 } : {}), ...(s.s3 ? { render: s.s3[q] } : {}) };
    }
    return JSON.stringify(x);
  };
  const de = (t, S = senas) => S.filter((s) => s.tipo === t).map(linea).join(",\n"), L = de("letra"), P = de("palabra"), sinI8 = (t) => (antes.some((s) => s.tipo === t) ? `"${t}s_sin_i8": [\n${de(t, antes)}\n],\n` : "");
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, `{\n"banco": ${JSON.stringify(cabecera())},\n"medidas": {${Object.entries(reglas).map(([t, m]) => `"${t}": {\n${Object.entries(m).map(([k, v]) => ` "${k}": ${JSON.stringify(v)}`).join(",\n")}\n}`).join(",\n")}},\n"columnas_de_valores_en_palabras": ${JSON.stringify(columnas)},\n"letras": [\n${L}\n],\n${sinI8("letra")}${sinI8("palabra")}"palabras": [\n${P}\n]\n}\n`);
}
/** cuántas señas fallan cada medida */
function resumen(senas) {
  for (const t of ["letra", "palabra"]) for (const q of AVATAR) {
    const S = senas.filter((s) => s.tipo === t); if (!S.length) continue;
    const R = S.map((s) => [...s.avatares[q].s1, ...s.avatares[q].s2]), limpias = R.filter((r) => r.length && r.every((x) => x.ok !== false)).length, por = {};
    for (const r of R) for (const x of r) { const c = (por[x.id] ??= [0, 0]); if (x.ok !== null) c[1]++; if (x.ok === false) c[0]++; }
    const M = S.map((s) => s.avatares[q].s4).filter(Boolean);
    console.log(`\n${q} · ${S.length} ${t}s: ${limpias} sin fallas${M.length ? `; ${t === "letra" ? "M1" : "M2"} reconoce ${M.filter((m) => m.ok).length} de ${M.length}` : ""}`);
    console.log(Object.entries(por).filter(([, c]) => c[0]).sort((a, b) => b[1][0] - a[1][0]).slice(0, 12).map(([id, c]) => `  ${id}: falla en ${c[0]} de ${c[1]} medibles`).join("\n"));
  }
}
function detalle(s) {
  console.log(`\n${s.tipo === "letra" ? "Letra" : "Palabra"} ${s.glosa} · ${s.id} · ${s.fuente} · clip ${s.sha256}${s.avatares.woman.girada ? " · la persona no está de frente: distancias sin medir" : ""}`);
  const [a, b] = AVATAR.map((q) => s.avatares[q]);
  for (const k of ["s1", "s2"]) for (const [i, r] of a[k].entries()) {
    const m = b[k][i], v = (x) => `${marca(x)} ${x.valor ?? "no medible"}`.padEnd(14);
    console.log(`  ${k.toUpperCase()}  ${r.dice.padEnd(58)} ${v(r)} ${v(m)} ${r.regla === "informativa" ? "" : r.regla}`);
  }
  const S = (f) => AVATAR.map((q) => f(q).padEnd(14)).join(" ");
  if (s.s3) console.log(`  S3  ${"MediaPipe ve la mano dibujada (y la del video)".padEnd(58)} ${S((q) => `  ${s.s3[q].deteccion}`)} (${s.s3.video ?? "sin video"})\n  S3  ${"error mediano de yemas entre las dos (palmas)".padEnd(58)} ${S((q) => `  ${s.s3[q].yemas ?? "no medible"}`)}`);
  if (a.s4) console.log(`  S4  ${`${s.tipo === "letra" ? "M1" : "M2"} la lee como (probabilidad de la correcta)`.padEnd(58)} ${S((q) => `  ${s.avatares[q].s4.top1} ${s.avatares[q].s4.p}`)} solo alarma`);
  if (s.lamina) console.log(`  Lámina: ${ruta(s.lamina)}`);
}

let codigo = 0;
try {
  if (o.autoprueba) {
    const r = (await Promise.all(AVATAR.map((avatar) => encargar({ modo: "autoprueba", avatar })))).flat();
    for (const c of r) console.log(`${c.ok ? "✓" : "✗"} ${c.avatar.padEnd(5)} ${c.control}: ${c.detalle}`);
    if (o.json) writeFileSync(o.json, `${JSON.stringify({ banco: cabecera(), controles: r }, null, 1)}\n`);
    codigo = r.every((c) => c.ok) ? 0 : 1;
    console.log(`\n${codigo ? "El banco NO detecta todos los errores" : "El banco detecta los cuatro errores en los dos avatares"} (${segundos()})`);
  } else if (o.contraste) {
    const r = await encargar({ modo: "contraste" });
    for (const x of r) console.log(`${x.mm <= 1 ? "✓" : "✗"} ${x.avatar.padEnd(5)} ${x["seña"]}: ${x.mm} mm de diferencia máxima con la app`);
    codigo = r.every((x) => x.mm <= 1) ? 0 : 1;
  } else if (o.geometria) {
    const r = await encargar({ modo: "geometria" });
    for (const g of r.mallas) { console.log(`\n${g.archivo} (${g.sha256.slice(0, 12)})`); console.table(g.mallas); }
    for (const g of r.letras) { console.log(`\n${g.archivo} (${g.sha256.slice(0, 12)})`); console.table(g.letras); }
    if (o.json) writeFileSync(o.json, `${JSON.stringify({ generado: cabecera().generado, ...r }).replace(/(\{"(?:malla|letra|archivo)":)/g, "\n$1")}\n`);
  } else {
    const lista = (x) => (x ? x.split(",").map((y) => y.trim()).filter(Boolean) : []);
    const letras = o.todo ? LETRAS : lista(o.letra).map((x) => x.toUpperCase()), palabras = o.todo ? await encargar({ modo: "lista" }) : o.nuevas ? Object.keys(I8P) : lista(o.palabra);
    const malas = letras.filter((L) => !LETRAS.includes(L)); if (malas.length) sale(`No es una letra: ${malas.join(", ")}`);
    const laminas = o.todo || o.nuevas ? !!o.laminas : !o["sin-laminas"], P = Math.max(1, Math.min(Number(o.procesos) || 6, laminas ? 3 : 12, Math.ceil((letras.length + palabras.length) / 8)));
    const reparto = Array.from({ length: P }, (_, i) => encargar({ modo: "medir", laminas, tira: Number(o.tira) || 0, letras: letras.filter((_, k) => k % P === i), palabras: palabras.filter((_, k) => k % P === i) }));
    // lo que tiene versión nueva se mide también como era, para que quitar el manifiesto devuelva su aviso. Una palabra que antes no se veía no tiene versión anterior
    const orden = (a, b) => (a.tipo !== b.tipo ? (a.tipo === "letra" ? -1 : 1) : a.glosa !== b.glosa ? (a.glosa < b.glosa ? -1 : 1) : a.id < b.id ? -1 : 1), partes = await Promise.all(reparto), senas = partes.flatMap((x) => x.senas).sort(orden);
    const previas = Object.keys(I8).filter((L) => letras.includes(L)).sort(), previasP = senas.filter((s) => s.i8).map((s) => s.glosa), Q = previasP.length > 60 ? P : 1;
    const antes = previas.length || previasP.length ? (await Promise.all(Array.from({ length: Q }, (_, i) => encargar({ modo: "medir", sinI8: true, laminas: false, letras: i ? [] : previas, palabras: previasP.filter((_, k) => k % Q === i) })))).flatMap((x) => x.senas).sort(orden) : [];
    if (senas.length <= 8) senas.forEach(detalle); else resumen(senas);
    const faltan = partes.flatMap((x) => x.faltan); if (faltan.length) { console.error(`\nNo están en el diccionario visible: ${faltan.join(", ")}`); codigo = 1; }
    const f = path.resolve(o.json ?? (o.todo ? ANTES ? path.join(OUT, "t15/fidelidad.json") : path.join(RAIZ, "docs/audit/fidelidad_medida.json") : path.join(OUT, "ultima.json")));
    if (antes.length <= 40) for (const x of antes) { const y = senas.find((z) => z.id === x.id) ?? senas.find((z) => z.glosa === x.glosa), k = (s) => AVATAR.map((q) => [...s.avatares[q].s1, ...s.avatares[q].s2].filter((r) => r.ok === false).map((r) => r.id).join(" ") || "ninguna").join(" / "); console.log(`${x.glosa} fallas (woman / man): antes ${k(x)} → ahora ${k(y)}`); }
    if (senas.length) { guardar(f, senas, antes); console.log(`\n${senas.length} señas en ${segundos()} · ${ruta(f)}${laminas ? ` · láminas en ${ruta(path.join(OUT, "laminas"))}` : ""}`); }
  }
} catch (e) { console.error(e.message); codigo = 1; } finally { rmSync(tmp, { recursive: true, force: true }); }
process.exit(codigo);
