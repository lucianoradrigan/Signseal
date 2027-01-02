#!/usr/bin/env node
// Inventario de lo que la plataforma muestra (I8 T01): cada letra y cada palabra visible, con el archivo del que sale su
// movimiento, su fps, sus cuadros, su duración y la resolución del video. Repite la regla de `withLifeprint`
// (apps/web/src/lib/lifeprint.ts) sobre los archivos de esta máquina. Solo lee.
//
//   node tools/audit/inventario.mjs [--json docs/audit/inventario_visible.json]
//
// La salida se puede versionar: solo glosas, números y nombres de fuente. No incluye landmarks, títulos ni
// identificadores de los videos de referencia (derechos reservados).
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const DATOS = process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset";
const REL = process.env.SIGNSEAL_MODELS_DIR ?? path.join(DATOS, "release/modelos-v1.0.1");
const PUB = path.join(ROOT, "apps/web/public");
const PRIV = path.join(PUB, "avatars/private");
const FR = 132 * 4 * 2;                                   // bytes por cuadro de un .f16
const json = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null);
const sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
const exige = (f) => { if (!existsSync(f)) { console.error(`falta ${f}`); process.exit(1); } return json(f); };
/** cuadros que muestra el reproductor (a 30 por segundo): misma regla que `resampleFps` de asl-core (D-I8-06) */
const mostrados = (n, fps) => { const span = ((n - 1) * 30) / fps; return Math.abs(span - (n - 1)) < 0.5 ? n : Math.round(span) + 1; };
const red = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;

const WH = new Set(["who", "what", "where", "when", "why", "how", "which"]);
const signs = exige(path.join(REL, "datos/lexico.json")).senas;
const plant = new Map(exige(path.join(REL, "datos/plantillas_index.json")).map((e) => [e.sign_id, e]));
const pub = exige(path.join(PUB, "avatars/clips.json")).clips;
const letrasPriv = json(path.join(PRIV, "letras/clips.json"))?.clips ?? {};
/** versiones nuevas elegidas letra por letra en private/i8/activos.json: misma regla que `loadClipLib` */
const letrasI8 = json(path.join(PRIV, "i8/activos.json"))?.letras ?? {}, clipI8 = (L) => (letrasI8[L] ? json(path.join(PRIV, "i8", letrasI8[L]))?.clips?.[`letter_${L}`] : undefined);

// ---------- palabras
const leer = (f, fuente) => (json(path.join(PRIV, f, "index.json"))?.senas ?? []).map((e) => ({ ...e, fuente }));
const lifeprint = leer("lifeprint", "lifeprint"), ya = new Set(lifeprint.map((e) => e.glosa));
const deSiempre = [...lifeprint, ...leer("lhts", "lhts").filter((e) => !ya.has(e.glosa))];
/** versiones nuevas elegidas palabra por palabra (T10): misma regla que `loadLifeprint` */
const palabrasI8 = json(path.join(PRIV, "i8/activos.json"))?.palabras ?? {}, nuevas = new Map();
for (const [g, f] of Object.entries(palabrasI8)) { const e = json(path.join(PRIV, "i8", f))?.senas.find((x) => x.glosa === g); if (e) nuevas.set(g, { ...e, i8: true }); }
const conocidas = new Set(deSiempre.map((e) => e.glosa));
const lp = [...deSiempre.map((e) => { const x = nuevas.get(e.glosa); return x ? { ...e, ...x, sign_id: e.sign_id, fuente: x.fuente ?? e.fuente } : e; }), ...[...nuevas.values()].filter((e) => !conocidas.has(e.glosa))];
const porGlosa = new Map(signs.map((s) => [s.glosa.toLowerCase().replace(/_/g, " "), s.sign_id]));
const byId = new Map(), extra = [];
for (const e of lp) {
  const sid = e.sign_id ?? (e.fuente === "lhts" ? porGlosa.get(e.glosa) : undefined);
  if (sid) { if (!byId.has(sid)) byId.set(sid, e); continue; }
  const id = `LP:${e.glosa}`;
  if (!byId.has(id)) { byId.set(id, e); extra.push({ sign_id: id, glosa: e.glosa }); }
}
const visibles = [...(lp.length ? signs.filter((s) => byId.has(s.sign_id) || WH.has(s.glosa.toLowerCase())) : signs), ...extra];
/** resolución del video de referencia, si sus metadatos están en la máquina */
function resolucion(e) {
  const m = json(e.fuente === "lhts" ? path.join(DATOS, "derived/learnhowtosign/landmarks", `${e.clip}.json`) : e.fuente === "aasd" || e.fuente === "deafining" ? path.join(DATOS, "derived", e.fuente === "aasd" ? "numeros" : "preguntas_wh", "landmarks", `${e.clip}.json`) : path.join(DATOS, "derived/lifeprint_signs", `${e.video_id}.json`));
  return m?.w ? `${m.w}x${m.h}` : null;
}
/** P-21: la app no muestra el clip de estas; DELETREADA se deletrea y TITULO no sale en Words. Misma regla que `notShown` (lib/fidelity.ts) */
const FUERA = { DELETREADA: "se deletrea", TITULO: "no sale en Words" }, estados = json(path.join(ROOT, "apps/web/src/lib/fidelity.json")), fuera = (e) => { const x = (e.i8 ? estados.signs_i8 : estados.signs)[`LP:${e.glosa}`]; return FUERA[x] ? { fuera: FUERA[x] } : {}; };
const avisos = [];
const palabras = visibles.map((s) => {
  const e = byId.get(s.sign_id);
  if (e) {
    const f = path.join(PRIV, e.file), n = existsSync(f) ? readFileSync(f).length / FR : null;
    if (n !== e.n) avisos.push(`${s.glosa}: el índice dice ${e.n} cuadros y el archivo tiene ${n}`);
    return { glosa: s.glosa, id: s.sign_id, fuente: e.fuente, ...(e.i8 ? { i8: true } : {}), ...fuera(e), sha256: n === null ? null : sha(f).slice(0, 12), fps: red(e.fps), cuadros: e.n,
      dur_video_s: red(e.n / e.fps), dur_mostrada_s: red(mostrados(e.n, e.fps) / 30), resolucion: resolucion(e) };
  }
  const p = plant.get(s.sign_id), limpio = pub[`sign_${s.sign_id}`];
  const n = limpio?.n ?? p.shape[0];
  return { glosa: s.glosa, id: s.sign_id, fuente: limpio ? "clip limpio público" : "plantilla asl-signs", sha256: sha(path.join(REL, "datos", p.archivo)).slice(0, 12),
    fps: p.fps, cuadros: n, dur_video_s: red(p.shape[0] / p.fps), dur_mostrada_s: red(n / 30), resolucion: null };
}).sort((a, b) => a.glosa.localeCompare(b.glosa) || a.id.localeCompare(b.id));

// ---------- letras
const letras = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((L) => {
  const i8 = clipI8(L), priv = i8 ?? letrasPriv[`letter_${L}`], c = priv ?? pub[`letter_${L}`];
  return { letra: L, fuente: i8 ? "letras i8" : priv ? "letras privadas" : "clips.json público", fps: 30, cuadros: c.n, dur_s: red(c.n / 30), movimiento: c.n > 1,
    igual_a_publica: JSON.stringify(c.q) === JSON.stringify(pub[`letter_${L}`]?.q) };
});

const cuenta = (xs, f) => Object.fromEntries([...xs.reduce((m, x) => m.set(String(f(x)), (m.get(String(f(x))) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]));
const rep = visibles.map((s) => s.glosa.toLowerCase()).filter((g, i, a) => a.indexOf(g) !== i);
const activos = Object.fromEntries(["models/avatar_asl_mujer_r4b.glb", "models/avatar_asl_hombre_r4b.glb", "avatars/clips.json", "avatars/private/letras/clips.json", ...[...new Set([...Object.values(letrasI8), ...Object.values(palabrasI8)])].map((f) => `avatars/private/i8/${f}`),
  "avatars/private/lifeprint/index.json", "avatars/private/lhts/index.json"].map((f) => [f, existsSync(path.join(PUB, f)) ? sha(path.join(PUB, f)) : null]));
const resumen = {
  letras: letras.length, letras_por_fuente: cuenta(letras, (x) => x.fuente), letras_iguales_a_las_publicas: letras.filter((x) => x.igual_a_publica).map((x) => x.letra),
  palabras: palabras.filter((p) => p.fuera !== FUERA.TITULO).length, deletreadas: palabras.filter((p) => p.fuera === FUERA.DELETREADA).length, titulos_fuera: palabras.filter((p) => p.fuera === FUERA.TITULO).length, palabras_por_fuente: cuenta(palabras, (x) => x.fuente), palabras_por_fps: cuenta(palabras, (x) => x.fps),
  palabras_por_resolucion: cuenta(palabras, (x) => x.resolucion), glosas_repetidas: rep,
  del_diccionario_de_205: visibles.filter((s) => !s.sign_id.startsWith("LP:")).length, solo_video: extra.length,
  diferencia_de_duracion_mayor_a_1_cuadro: palabras.filter((p) => Math.abs(p.dur_video_s - p.dur_mostrada_s) * 30 > 1).map((p) => p.glosa),
};
const i = process.argv.indexOf("--json");
if (i > 0) {
  const filas = (xs) => xs.map((x) => "  " + JSON.stringify(x)).join(",\n");
  writeFileSync(process.argv[i + 1], `{\n"activos": ${JSON.stringify(activos, null, 1)},\n"resumen": ${JSON.stringify(resumen)},\n"letras": [\n${filas(letras)}\n],\n"palabras": [\n${filas(palabras)}\n]\n}\n`);
}
console.log(JSON.stringify({ activos, resumen, avisos }, null, 1));
