#!/usr/bin/env node
// Clips nuevos de palabras (T10): los mide sin activarlos y activa, uno por uno, los que cumplen D-I8-21 (punto 3).
//   node tools/audit/palabras_i8.mjs medir      escribe un manifiesto de prueba con todos y los mide junto a la versión de antes
//   node tools/audit/palabras_i8.mjs activar    aplica la regla y escribe private/i8/activos.json (conserva las letras) y docs/audit/clips_rehechos.json
//   node tools/audit/palabras_i8.mjs elegir <glosa> <origen>   pone en palabras/nuevas.json un candidato ya revisado de una palabra que no tenía clip
// Un clip rehecho se activa si ninguna medida que hoy pasa deja de pasar en ningún avatar. Volver atrás: quitar "palabras" del manifiesto.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const R = path.resolve(import.meta.dirname, "../.."), I8 = path.join(R, "apps/web/public/avatars/private/i8"), OUT = path.join(import.meta.dirname, "out/t10"), AV = ["woman", "man"];
const json = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null), INDICE = "palabras/indice.json", NUEVAS = "palabras/nuevas.json", PRUEBA = path.join(OUT, "activos_prueba.json"), MEDIDA = path.join(OUT, "rehechos.json");
const actual = json(path.join(I8, "activos.json")) ?? { version: 1 }, rehechos = json(path.join(I8, INDICE))?.senas ?? [], nuevas = json(path.join(I8, NUEVAS))?.senas ?? [], [orden, ...args] = process.argv.slice(2);
/** las de los lotes (T11) las decide `lotes.mjs`: aquí se conservan */
const deLotes = Object.fromEntries(Object.entries(actual.palabras ?? {}).filter(([, f]) => f === "palabras/ajustadas.json"));
/** el manifiesto, con una palabra por línea y las letras de siempre */
const escribir = (f, palabras) => writeFileSync(f, `${JSON.stringify({ ...actual, palabras }, null, 1)}\n`);
const todas = Object.fromEntries([...rehechos.map((e) => [e.glosa, INDICE]), ...nuevas.map((e) => [e.glosa, NUEVAS])]);
if (orden === "medir") {
  mkdirSync(OUT, { recursive: true }); escribir(PRUEBA, todas);
  execFileSync("node", [path.join(import.meta.dirname, "fidelidad.mjs"), "--nuevas", "--json", MEDIDA, ...args], { stdio: "inherit", env: { ...process.env, SIGNSEAL_ACTIVOS: PRUEBA } });
} else if (orden === "elegir") {
  const [glosa, origen] = args, e = readdirSync(path.join(I8, "palabras")).filter((f) => f.startsWith("candidatos_")).flatMap((f) => json(path.join(I8, "palabras", f)).senas).find((x) => x.glosa === glosa && x.origen === origen);
  if (!e) throw new Error(`no hay un candidato ${origen} para ${glosa}`);
  writeFileSync(path.join(I8, NUEVAS), `${JSON.stringify({ fuente: "Lifeprint y Learn How to Sign (derechos reservados): solo uso local", senas: [...nuevas.filter((x) => x.glosa !== glosa), e] }, null, 1)}\n`);
  console.log(`${glosa}: ${origen}`);
} else if (orden === "activar") {
  const m = json(MEDIDA), antes = new Map(m.palabras_sin_i8.map((x) => [x.glosa, x])), cortes = json(path.join(OUT, "cortes.json")), inf = new Map(rehechos.map((e) => [e.glosa, e])), activas = Object.fromEntries(nuevas.map((e) => [e.glosa, NUEVAS])), filas = [];
  const nuevaDe = new Map(m.palabras.filter((x) => x.i8).map((x) => [x.glosa, x])), fallas = (x) => AV.flatMap((q) => x[q].fallas.map((f) => `${f} (${q === "woman" ? "W" : "M"})`));
  for (const c of cortes.filter((x) => x.clase !== "completo")) {
    const e = inf.get(c.glosa), a = antes.get(c.glosa), n = nuevaDe.get(c.glosa), f = { glosa: c.glosa, corte: c.clase, s_antes: +(c.n / c.fps).toFixed(2) };
    if (!e) { filas.push({ ...f, resultado: "sin rehacer", motivo: c.final }); continue; }
    const pierde = fallas(n).filter((x) => !fallas(a).includes(x)), gana = fallas(a).filter((x) => !fallas(n).includes(x)), limpio = e.final !== "fin del capítulo", ok = !pierde.length && limpio;
    if (ok) activas[c.glosa] = INDICE;
    filas.push({ ...f, s_ahora: +(e.n / e.fps).toFixed(2), final: e.final, sha256: n.sha256, resultado: ok ? "activado" : "rehecho sin activar", ...(limpio ? {} : { motivo: "termina con el capítulo, sin pausa" }), ...(pierde.length ? { pierde } : {}), ...(gana.length ? { gana } : {}), pasa_todo: !fallas(n).length });
  }
  filas.sort((x, y) => (x.glosa < y.glosa ? -1 : 1)); escribir(path.join(I8, "activos.json"), { ...activas, ...deLotes });
  const cuenta = (k, v) => filas.filter((x) => x[k] === v).length, resumen = { recortados_a_3_s: cortes.length, completos: cortes.length - filas.length, cortados: filas.length, activados: cuenta("resultado", "activado"), rehechos_sin_activar: cuenta("resultado", "rehecho sin activar"), sin_rehacer: cuenta("resultado", "sin rehacer"), activados_que_pasan_todo: filas.filter((x) => x.resultado === "activado" && x.pasa_todo).length };
  writeFileSync(path.join(R, "docs/audit/clips_rehechos.json"), `{\n"_": "Clips de Learn How to Sign recortados a 3 s que terminaban cortados (T10, D-I8-21 a D-I8-23). Lo escribe tools/audit/palabras_i8.mjs. pierde y gana: medidas que dejan de pasar o empiezan a pasar",\n"resumen": ${JSON.stringify(resumen)},\n"clips": [\n${filas.map((x) => JSON.stringify(x)).join(",\n")}\n]\n}\n`);
  console.log(resumen);
} else { console.error(readFileSync(import.meta.filename, "utf8").split("\n").slice(1, 6).map((l) => l.slice(3)).join("\n")); process.exit(2); }
