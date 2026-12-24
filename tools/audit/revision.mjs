#!/usr/bin/env node
// Lista de revisión de P-22 y comprobación independiente de 60 AMARILLA (T14, D-I8-56 y D-I8-57). No activa nada.
//   node tools/audit/revision.mjs sorteo                                    elige las 60 y los 15 controles sobre el estado de hoy, y los mezcla; escribe tools/audit/out/revision/sorteo.json
//   node tools/audit/revision.mjs evaluar <senales.json> <juicios.json>     aplica los límites y escribe docs/audit/comprobacion_60.json; después, pnpm audit:states
//   node tools/audit/revision.mjs lista                                     escribe docs/audit/revision_p22.json: qué mirar y en qué orden
// Las señales salen de tools/audit/independiente.mjs y las láminas a ciegas, de tools/audit/ciego.py. Lo versionado solo lleva glosas, números y juicios.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const R = path.resolve(import.meta.dirname, "../.."), OUT = path.join(import.meta.dirname, "out/revision"), json = (f) => JSON.parse(readFileSync(path.resolve(R, f), "utf8")), [orden, ...args] = process.argv.slice(2);
const F60 = "docs/audit/comprobacion_60.json", FP22 = "docs/audit/revision_p22.json", AV = ["woman", "man"], hash = (s) => createHash("sha256").update(s).digest("hex"), porHash = (pre) => (a, b) => (hash(`${pre}:${a}`) < hash(`${pre}:${b}`) ? -1 : 1);
const M = json("docs/audit/fidelidad_medida.json"), T = json("apps/web/src/lib/fidelity.json"), estado = new Map(M.palabras.map((p) => [p.glosa, (p.i8 ? T.signs_i8 : T.signs)[p.id]])), medida = new Map(M.palabras.map((p) => [p.glosa, p]));
const escribir = (f, cab, filas) => writeFileSync(path.join(R, f), `{\n${Object.entries(cab).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join("\n")}\n "palabras": [\n${filas.map((x) => `  ${JSON.stringify(x)}`).join(",\n")}\n ]\n}\n`);

/** D-I8-57 */
const LIM = { mediapipe: 0.22, deteccion: 2, contacto: 0.025, amplitud: [0.81, 1.21], temblor: 0.02 }, N = 60, CONTROLES = 15;
const wilson = (k, n, z = 1.96) => { const p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), e = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n)); return [(c - e) / d, (c + e) / d].map((x) => Math.round(1000 * x) / 10); };
/** cada señal: true pasa, false falla, null no se puede medir */
export function senales(f, juicio) {
  const cada = (g) => { const r = AV.map((q) => g(f[q])).filter((x) => x !== null); return r.length ? r.every(Boolean) : null; }, vale = (x) => x !== null && x !== undefined;
  return {
    mediapipe: cada((x) => (vale(x.mp_error) ? x.mp_error <= LIM.mediapipe : null)),
    deteccion: vale(f.mp_video) ? cada((x) => x.mp_deteccion > 0 && Math.round(9 * (f.mp_video - x.mp_deteccion)) <= LIM.deteccion) : null,
    contactos: cada((x) => { const c = [x.contacto_cara, x.contacto_manos].filter(vale); return c.length ? Math.max(...c) <= LIM.contacto : null; }),
    amplitud: cada((x) => (vale(x.amplitud) ? x.amplitud >= LIM.amplitud[0] && x.amplitud <= LIM.amplitud[1] : null)),
    temblor: cada((x) => (vale(x.temblor) && vale(x.temblor_video) ? x.temblor <= x.temblor_video + LIM.temblor : null)),
    imagen: juicio !== 2,
  };
}

// ---------- "por poco" (D-I8-56)
/** ¿la condición pasaba su margen como mucho al doble? false si es de otra clase */
export function porPoco(motivo) {
  if (!motivo) return false;
  return motivo.replace(/^en el repaso \([^)]*\): /, "").split("; ").every((m) => {
    const [a, b] = [.../(-?\d+(?:\.\d+)?) → (-?\d+(?:\.\d+)?)/.exec(m) ?? []].slice(1).map(Number), uno = Number(/se mueve (\d+(?:\.\d+)?) m en un cuadro/.exec(m)?.[1]), eps = 1e-9;
    if (/^recorrido /.test(m)) return Math.abs(b / a - 1) <= 0.1 + eps;
    if (/^los dedos se atraviesan /.test(m)) return b - a <= 0.1 + eps;
    if (/^temblor /.test(m)) return b - a <= 0.04 + eps;
    if (/^la mano se hunde /.test(m)) return b - a <= 0.1 + eps;
    if (/^la mano salta /.test(m)) return b <= 0.16 + eps;
    if (/^el codo salta /.test(m)) return b <= 0.2 + eps;
    return /^(la mano|el codo) se mueve /.test(m) ? uno <= 0.3 + eps : false;
  });
}

if (orden === "sorteo") {
  const de = (e) => [...estado].filter(([, x]) => x === e).map(([g]) => g), FORMA = new Set(["yemas", "yemas_p90", "palma", "posicion"]);
  const sesenta = de("AMARILLA").sort(porHash("T14-60")).slice(0, N), control = de("ROJA").filter((g) => AV.some((q) => medida.get(g)[q].fallas.some((x) => FORMA.has(x)))).sort(porHash("T14-60-control")).slice(0, CONTROLES);
  mkdirSync(OUT, { recursive: true }); writeFileSync(path.join(OUT, "sorteo.json"), JSON.stringify({ sesenta, control }));
  writeFileSync(path.join(OUT, "mezcla.json"), JSON.stringify([...sesenta, ...control].sort(porHash("T14-60-orden")))); console.log(`${sesenta.length} AMARILLA y ${control.length} ROJA de control · ${path.relative(R, OUT)}/sorteo.json y mezcla.json (no abrirlos antes de juzgar)`);
} else if (orden === "evaluar") {
  const S = new Map(json(args[0]).map((f) => [f.glosa, f])), J = json(args[1]), { sesenta, control } = json(path.join(OUT, "sorteo.json")), mezcla = json(path.join(OUT, "mezcla.json"));
  const de = (g) => { const f = S.get(g), j = J[mezcla.indexOf(g) + 1]; if (!f || ![0, 1, 2].includes(j)) throw new Error(`${g}: falta su señal o su juicio`); if (f.sha256 !== medida.get(g).sha256) throw new Error(`${g}: las señales son de otro clip`); const s = senales(f, j); return { glosa: g, sha256: f.sha256, resultado: Object.values(s).includes(false) ? "falla" : "pasa", falla: Object.keys(s).filter((k) => s[k] === false), sin_medir: Object.keys(s).filter((k) => s[k] === null), imagen: j, mediapipe: AV.map((q) => f[q].mp_error ?? null) }; };
  const filas = sesenta.map(de), C = control.map(de), pasan = filas.filter((x) => x.resultado === "pasa").length, cuenta = (k) => ({ falla: filas.filter((x) => x.falla.includes(k)).length, sin_medir: filas.filter((x) => x.sin_medir.includes(k)).length }), dos = (xs) => xs.filter((x) => x.imagen === 2).length;
  escribir(F60, { _: "Comprobación independiente de 60 AMARILLA al azar (D-I8-57). Lo escribe tools/audit/revision.mjs evaluar; lo lee tools/audit/estados.mjs: las que fallan son ROJA. mediapipe: error [Woman, Man] en palmas; imagen: juicio a ciegas de Claude (0 igual, 1 diferencias pequeñas, 2 distinta). Pasar no significa que la seña sea correcta.",
    limites: LIM, pasan, de: filas.length, porcentaje: Math.round((1000 * pasan) / filas.length) / 10, ic95: wilson(pasan, filas.length), por_senal: Object.fromEntries(["mediapipe", "deteccion", "contactos", "amplitud", "temblor", "imagen"].map((k) => [k, cuenta(k)])), imagen_distinta: { de_las_60: dos(filas), de_los_15_controles: dos(C) }, controles_que_fallan: C.filter((x) => x.resultado === "falla").length, controles: C.map((x) => x.glosa) }, filas);
  console.log(`${pasan} de ${filas.length} pasan (${Math.round((1000 * pasan) / filas.length) / 10} %, IC 95 % ${wilson(pasan, filas.length).join("–")}). Controles que fallan: ${C.filter((x) => x.resultado === "falla").length} de ${C.length}; vistos distintos: ${dos(C)} de ${C.length} controles y ${dos(filas)} de ${filas.length}`);
} else if (orden === "lista") {
  const lotes = json("docs/audit/lotes.json").lotes, vig = new Map(), intentos = new Map();
  for (const l of lotes) for (const p of l.palabras) { if (p.resultado === "activada") vig.set(p.glosa, { ...p, regla: p.desde === "el de hoy" ? vig.get(p.glosa)?.regla ?? l.regla : l.regla, desde: p.desde === "el de hoy" ? vig.get(p.glosa)?.desde ?? p.desde : p.desde }); else (intentos.get(p.glosa) ?? intentos.set(p.glosa, []).get(p.glosa)).push({ lote: l.lote, motivo: p.motivo }); }
  const visible = (g) => ["ROJA", "AMARILLA"].includes(estado.get(g)), ya = new Set(), grupo = (nombre, xs) => xs.filter((x) => visible(x.glosa) && !ya.has(x.glosa)).map((x) => { ya.add(x.glosa); return { ...x, grupo: nombre, estado: estado.get(x.glosa), sha256: medida.get(x.glosa).sha256 }; });
  const datos = path.join(process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset", "raw/asllex/Data Files/signdata.csv"); if (!existsSync(datos)) throw new Error(`falta ${datos}`);
  const csv = (t) => t.split(/\r?\n/).map((l) => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, "")).slice(0, -1)), [cab, ...filas] = csv(readFileSync(datos, "latin1")), col = (n) => cab.findIndex((x) => x.replace(/^\W+/, "") === n), limpia = (s) => s.toLowerCase().replace(/[_\W]+/g, " ").trim(), frec = new Map();
  for (const r of filas) { const v = Number(r[col("SignFrequency(M)")]); if (v) for (const g of new Set([limpia((r[col("EntryID")] ?? "").replace(/_\d+$/, "")), limpia(r[col("DominantTranslation")] ?? "")])) if (v > (frec.get(g) ?? 0)) frec.set(g, v); }
  const otro = [...vig.values()].filter((p) => p.desde === "otro video").map((p) => ({ glosa: p.glosa })).sort((a, b) => (a.glosa < b.glosa ? -1 : 1)), c60 = existsSync(path.join(R, F60)) ? json(F60).palabras.map((p) => ({ glosa: p.glosa, comprobacion: p.resultado })) : [];
  const poco = [...intentos].filter(([g]) => estado.get(g) === "ROJA").flatMap(([glosa, xs]) => { const x = xs.filter((y) => porPoco(y.motivo)).at(-1); return x ? [{ glosa, incumplia: x.motivo, lote: x.lote }] : []; }).sort((a, b) => (a.glosa < b.glosa ? -1 : 1));
  const SIN_MP = ["contactos", "amplitud", "temblor", "imagen"], g0 = grupo("fallan sin contar MediaPipe", existsSync(path.join(R, F60)) ? json(F60).palabras.filter((p) => p.falla.some((k) => SIN_MP.includes(k))).map((p) => ({ glosa: p.glosa, falla: p.falla.filter((k) => SIN_MP.includes(k)) })) : []), g1 = grupo("cambió de tramo de video", otro), g2 = grupo("60 al azar", c60), g3 = grupo("más comunes", [...estado.keys()].filter((g) => frec.has(limpia(g)) && visible(g) && !ya.has(g)).sort((a, b) => frec.get(limpia(b)) - frec.get(limpia(a)) || (a < b ? -1 : 1)).slice(0, 60).map((glosa) => ({ glosa }))), g4 = grupo("por poco", poco), todas = [...g0, ...g1, ...g2, ...g3, ...g4];
  // solo las de clip rehecho: las demás palabras de esos lotes se midieron con la regla de siempre
  const aparte = [...vig.values()].filter((p) => p.regla === "D-I8-33" && p.desde === "rehecho").map((p) => p.glosa).sort(), ea = (e) => aparte.filter((g) => estado.get(g) === e).length;
  escribir(FP22, { _: "Qué revisar y en qué orden (P-22 y P-32, D-I8-57 y D-I8-60): primero, de las 60 al azar, las que fallan sin contar MediaPipe. Lo escribe tools/audit/revision.mjs lista. Se mira en tools/audit/out/revision/index.html (fuera de git), que enseña primero el avatar sin la palabra, el estado ni el video. Ninguna de estas señas está validada.",
    total: todas.length, por_grupo: { "fallan sin contar MediaPipe": g0.length, "cambió de tramo de video": g1.length, "60 al azar": g2.length, "más comunes": g3.length, "por poco": g4.length }, por_poco_en_total: poco.length,
    regla_aparte: { _: "P-24: clips que estaban cortados y se activaron con la regla de D-I8-33", palabras: aparte, ROJA: ea("ROJA"), AMARILLA: ea("AMARILLA"), DELETREADA: ea("DELETREADA") } }, todas.map(({ grupo: gr, glosa, estado: e, ...x }, i) => ({ orden: i + 1, grupo: gr, glosa, estado: e, ...x })));
  console.log(`${todas.length} palabras: ${g0.length} que fallan sin MediaPipe, ${g1.length} con otro tramo de video, ${g2.length} de las 60, ${g3.length} comunes y ${g4.length} por poco (${poco.length} en total) · regla aparte (P-24): ${aparte.length}, ${ea("ROJA")} ROJA y ${ea("AMARILLA")} AMARILLA`);
} else if (import.meta.filename === process.argv[1]) { console.error(readFileSync(import.meta.filename, "utf8").split("\n").slice(1, 6).map((l) => l.slice(3)).join("\n")); process.exit(2); }
