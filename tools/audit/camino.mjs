#!/usr/bin/env node
// Camino único (T10, D-I8-21 punto 4): compara, sobre las 20 palabras de control y los dos avatares, el camino de hoy con cada paso de
// `videoPoses` encendido por separado, y aplica los criterios. Uso: node tools/audit/camino.mjs [--json docs/audit/camino_unico.json] [--todas <medida>] [paso …]
//   --todas: resume además un `SIGNSEAL_CAMINO=… audit:fidelity --todo --json <medida>` contra docs/audit/fidelidad_medida.json
//   pasos: filtro, contacto, formas, suave, profundidad (los dos últimos, D-I8-24) o combinaciones con coma. `formas` solo cambia las cuatro palabras con forma asignada.
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
const R = path.resolve(import.meta.dirname, "../.."), OUT = path.join(import.meta.dirname, "out/t10"), correr = promisify(execFile), args = process.argv.slice(2), j = args.indexOf("--json"), json = j >= 0 ? args.splice(j, 2)[1] : null, j2 = args.indexOf("--todas"), todas = j2 >= 0 ? JSON.parse(readFileSync(args.splice(j2, 2)[1], "utf8")) : null;
const pasos = args.length ? args : ["filtro", "contacto", "formas", "suave", "profundidad", "suave,profundidad"], grupos = JSON.parse(readFileSync(path.join(R, "docs/audit/control_palabras.json"), "utf8")).grupos, P = Object.values(grupos).flat();
mkdirSync(OUT, { recursive: true });
const medir = async (c) => { const f = path.join(OUT, `camino_${c.replace(/,/g, "_")}.json`); await correr("node", [path.join(import.meta.dirname, "fidelidad.mjs"), "--palabra", P.join(","), "--sin-laminas", "--json", f, "--procesos", "2"], { env: { ...process.env, SIGNSEAL_CAMINO: c, SIGNSEAL_ACTIVOS: path.join(OUT, "ninguno.json") } }); return JSON.parse(readFileSync(f, "utf8")); };
const med = (x) => { const s = x.filter((v) => v !== null && Number.isFinite(v)).sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; }, r3 = (x) => (x === null ? null : Math.round(x * 1000) / 1000);
const [hoy, ...M] = await Promise.all(["hoy", ...pasos].map(medir)), C = hoy.columnas_de_valores_en_palabras, AV = ["woman", "man"], out = { generado: hoy.banco.generado, commit: hoy.banco.commit, palabras: P, criterios: "D-I8-21, punto 4", pasos: {} };
const val = (m, g, q, id) => m.palabras.find((x) => x.glosa === g)[q].valores[C.indexOf(id)], fal = (m, g, q) => m.palabras.find((x) => x.glosa === g)[q].fallas;
for (const [i, c] of pasos.entries()) {
  const m = M[i], K = (c === "formas" ? Object.entries(grupos).find(([k]) => k.startsWith("con forma"))[1] : P).flatMap((g) => AV.map((q) => [g, q])), mediana = (x, id) => r3(med(K.map(([g, q]) => val(x, g, q, id))));
  const contacto = (x) => r3(med(K.flatMap(([g, q]) => ["contacto_cara", "contacto_manos"].map((id) => val(x, g, q, id))))), fila = (f) => Object.fromEntries([["hoy", f(hoy)], ["nuevo", f(m)]]);
  const amp = K.map(([g, q]) => { const a = val(hoy, g, q, "amplitud"), b = val(m, g, q, "amplitud"); return a && b ? [b / a, g, q] : null; }).filter(Boolean), pierde = [], gana = [];
  for (const [g, q] of K) { const a = fal(hoy, g, q), b = fal(m, g, q); for (const id of b) if (!a.includes(id)) pierde.push(`${g} (${q}) ${id}`); for (const id of a) if (!b.includes(id)) gana.push(`${g} (${q}) ${id}`); }
  const r = { yemas: fila((x) => mediana(x, "yemas")), yemas_p90: fila((x) => mediana(x, "yemas_p90")), contacto: fila(contacto), contacto_cara: fila((x) => mediana(x, "contacto_cara")), desfase_abs: fila((x) => r3(med(K.map(([g, q]) => { const v = val(x, g, q, "desfase"); return v === null ? null : Math.abs(v); })))), temblor: fila((x) => mediana(x, "temblor")), posicion: fila((x) => mediana(x, "posicion")),
    amplitud_nueva_entre_vieja: { mediana: r3(med(amp.map((x) => x[0]))), minima: r3(Math.min(...amp.map((x) => x[0]))), de: amp.reduce((a, b) => (b[0] < a[0] ? b : a)).slice(1).join(" ") }, pierde, gana, sin_fallas: fila((x) => K.filter(([g, q]) => !fal(x, g, q).length).length), de: K.length };
  const baja = (k) => r[k].nuevo < r[k].hoy, casi = (k) => r[k].nuevo <= r[k].hoy + 0.005;
  r.cumple = { error: ["contacto", "profundidad"].includes(c) ? r.contacto.nuevo < r.contacto.hoy && casi("yemas") && casi("yemas_p90") : baja("yemas") && baja("yemas_p90"), amplitud: r.amplitud_nueva_entre_vieja.mediana >= 0.98 && r.amplitud_nueva_entre_vieja.minima >= 0.95,
    perdidas: new Set(pierde.map((x) => x.replace(/ \w+$/, ""))).size <= 1 && gana.length > pierde.length, desfase_y_temblor: r.desfase_abs.nuevo <= r.desfase_abs.hoy && (r.temblor.nuevo ?? 0) <= (r.temblor.hoy ?? 0) };
  r.adoptar = Object.values(r.cumple).every(Boolean); out.pasos[c] = r;
  console.log(`\n== ${c}: ${r.adoptar ? "CUMPLE" : "no cumple"} ${JSON.stringify(r.cumple)}`); for (const [k, v] of Object.entries(r)) if (!["cumple", "adoptar"].includes(k)) console.log(`  ${k}: ${JSON.stringify(v)}`);
}
if (todas) {
  const antes = JSON.parse(readFileSync(path.join(R, "docs/audit/fidelidad_medida.json"), "utf8")), de = (m) => [...(m.palabras_sin_i8 ?? []), ...m.palabras.filter((x) => !x.i8)], N = new Map(de(todas).map((x) => [x.id, x])), T = de(antes).filter((x) => N.has(x.id)).map((x) => [x, N.get(x.id)]), roja = (x) => AV.some((q) => x[q].fallas.length), cambia = {}, amp = [];
  for (const [x, y] of T) for (const q of AV) { for (const f of x[q].fallas) if (!y[q].fallas.includes(f)) (cambia[f] ??= { se_corrige: 0, aparece: 0 }).se_corrige++; for (const f of y[q].fallas) if (!x[q].fallas.includes(f)) (cambia[f] ??= { se_corrige: 0, aparece: 0 }).aparece++;
    const a = x[q].valores[C.indexOf("amplitud")], b = y[q].valores[C.indexOf("amplitud")]; if (a && b) amp.push(b / a); }
  out.todas = { pasos: "suave,profundidad", palabras: T.length, con_fallas: { hoy: T.filter(([x]) => roja(x)).length, nuevo: T.filter(([, y]) => roja(y)).length }, dejan_de_fallar: T.filter(([x, y]) => roja(x) && !roja(y)).length, empiezan_a_fallar: T.filter(([x, y]) => !roja(x) && roja(y)).map(([x]) => x.glosa), medidas_por_avatar: cambia,
    amplitud_nueva_entre_vieja: { mediana: r3(med(amp)), menos_de_095: amp.filter((x) => x < 0.95).length, menos_de_08: amp.filter((x) => x < 0.8).length, de: amp.length } };
  console.log(`\n== las ${T.length} palabras: ${JSON.stringify(out.todas, null, 1)}`);
}
if (json) writeFileSync(json, `${JSON.stringify(out, null, 1)}\n`);
