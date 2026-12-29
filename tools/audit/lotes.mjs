#!/usr/bin/env node
// Lotes de palabras (T11, D-I8-28 y D-I8-29): cada palabra recibe un clip nuevo con la mano ajustada a la imagen de su video.
//   node tools/audit/lotes.mjs causas                         cuántas palabras ROJA quedan por causa, sin las de control ni las de lotes cerrados
//   node tools/audit/lotes.mjs preparar 1 solver [20]         elige el lote por hash, ajusta, mide y deja sus láminas en tools/audit/out/lotes/1/
//   node tools/audit/lotes.mjs preparar 9 --pedido x.json     lo mismo con una lista escrita: [{ "glosa", "indice", "origen", "base", "otra" }]
//   node tools/audit/lotes.mjs cerrar 1 '{"glosa":"motivo"}'  después de MIRAR las láminas: activa las que cumplen, menos las que se nombren, y anota todo en docs/audit/lotes.json
//   node tools/audit/lotes.mjs repasar                         vuelve a medir las palabras activadas con la regla de ahora (D-I8-31), menos las de la quinta vuelta en adelante; saca láminas de las que cambian de pasos
//   node tools/audit/lotes.mjs repasar aplicar '{"GLOSA": "motivo"}'   guarda los pasos que cambian y desactiva las que ya no cumplen, y las que se nombran
//   node tools/audit/lotes.mjs retirar '{"glosa":"motivo"}'    desactiva una palabra ya activada que rompe algo fuera del banco; luego hay que medir de nuevo
//   node tools/audit/lotes.mjs comprobar [ref]                 tras `audit:fidelity --todo --json docs/audit/fidelidad_medida.json`: control y palabras ajenas al lote, iguales que en git
//   node tools/audit/lotes.mjs preparar 80 --segunda 20       segundo ajuste (D-I8-34, pesos AJUSTE_2) de las palabras que no cumplieron porque los dedos se atraviesan
//   node tools/audit/lotes.mjs preparar 89 --tercera 20       tercero (D-I8-35, AJUSTE_3) de las rechazadas al mirarlas porque un puño o un dedo cerrado se abría
//   node tools/audit/lotes.mjs preparar 93 --cuarta 20        cuarto (D-I8-36) de las que no cumplieron la regla medida: además, la muñeca se queda donde la deja el clip de partida
//   node tools/audit/lotes.mjs preparar 107 --quinta 20       quinto (D-I8-37, T12) de las ya activadas que siguen sin tocar la cara: las yemas van a la piel de cada avatar
//   node tools/audit/lotes.mjs preparar 117 --sexta 20        sexto (D-I8-38, T12) de las que nunca se activaron y en el video tocan la cara: el contacto de la quinta vuelta
//   node tools/audit/lotes.mjs preparar 125 --septima 20      séptimo (D-I8-39, T12) de las ya activadas cuyas manos se tocan en el video y no en el avatar
//   node tools/audit/lotes.mjs preparar 128 --octava 20       octavo (D-I8-40, T12) de las AMARILLA que nunca se ajustaron: la forma de la mano
//   node tools/audit/lotes.mjs preparar 147 --novena 20       noveno (D-I8-42, T12) de las que nunca se activaron: solo una parte del ajuste, la que cumple la regla
//   node tools/audit/lotes.mjs preparar 165 --decima 20       décimo (D-I8-43, T12) de las que siguen sin tocar la cara, activadas o no: un contacto más lento o a medias
//   node tools/audit/lotes.mjs preparar 173 --undecima 20     undécimo (D-I8-44, T12) de las activadas en que una mano aparece de golpe o sube sin que el video la muestre
//   node tools/audit/lotes.mjs preparar 207 --decimotercera 20 decimotercero (D-I8-46, T12) de todas en las que se levanta un brazo que el video no muestra: solo se limpia el clip
//   node tools/audit/lotes.mjs preparar 190 --duodecima 20    duodécimo (D-I8-45, T12) de las activadas cuya mano queda lejos de su lugar o cuyo recorrido se encoge: la altura del video
//   node tools/audit/lotes.mjs preparar 227 --decimocuarta 20 decimocuarto (D-I8-50, T13) de las ROJA que nunca se activaron o que fallan en la forma: gira la mano entera y los dedos casi no cambian
//   node tools/audit/lotes.mjs preparar 229 --decimoquinta 20 decimoquinto (D-I8-51, T13) de las que tocan la cara en el video y no en el avatar: el hombro cede lo que el codo no puede
//   node tools/audit/lotes.mjs adoptar 246 candidatas_x.json medida.json "causa" ['{"glosa":"motivo de la excepción"}']   activa candidatas ya miradas y aprobadas por la persona (D-DIC-01); `medida`: su `fidelidad.mjs --json`
//   node tools/audit/lotes.mjs senales 227                    desde la decimocuarta vuelta, después de preparar: mide las señales independientes de D-I8-48 (hoy y nuevo) y deja las láminas a ciegas en out/lotes/227/ciego/
//   node tools/audit/lotes.mjs senales 227 '{"glosa":"A"}'    guarda los juicios a ciegas (A, B o =) y dice qué palabras cumplen; `cerrar` no activa las que no
// Una palabra vuelve a como estaba quitándola de "palabras" en private/i8/activos.json. Una de la quinta, la séptima, la décima, la undécima o la duodécima vuelta vuelve a su versión
// anterior poniendo ahí "palabras/ajustadas_antes.json". Nada se sobrescribe: los clips nuevos terminan en _aj.f16.
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
const AQUI = import.meta.dirname, R = path.resolve(AQUI, "../.."), I8 = path.join(R, "apps/web/public/avatars/private/i8"), PAL = path.join(I8, "palabras"), REG = path.join(R, "docs/audit/lotes.json"), MED = path.join(R, "docs/audit/fidelidad_medida.json"), R_AUDIT = path.join(R, "docs/audit"), correr = promisify(execFile);
const json = (f, si = null) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : si), hash = (s) => createHash("sha256").update(s).digest("hex"), [orden, lote, ...args] = process.argv.slice(2), DIR = path.join(AQUI, "out/lotes", String(lote ?? ""));
const registro = json(REG, { lotes: [] }), control = new Set(Object.values(json(path.join(R, "docs/audit/control_palabras.json")).grupos).flat()), AV = ["woman", "man"], PROCESOS = 8;
/** AMARILLA que volvieron a su clip anterior por decisión de la persona (P-25, D-I8-47): no entran en ningún lote */
for (const p of json(path.join(R, "docs/audit/p25.json"), { palabras: [] }).palabras) if (p.estado !== "activada") control.add(p.glosa);
/** EAT y CRY (del conjunto fijo) y HELP (de P-25), a pedido de la persona (D-DIC-01); preguntas de N06 (D-PN-17, punto 8) y números de N07 (D-PN-18, puntos 11 y 15) que se piden rehacer desde otro video: son las únicas de `control` que admiten un lote, y solo si cambia el video */
const OTRO_VIDEO = new Set(["when", "why", "which", "how", "six", "eight", "nine", "ten", "seventeen", "twenty", "eat", "help", "cry"]), fija = (x) => control.has(x.glosa) && !(OTRO_VIDEO.has(x.glosa) && x.indice && x.base === "otro video");
/** ART, EARRING, ENGINEERING y EYES (de P-25): otra forma de mano (EYES, también otro ajuste de su toma), a pedido de la persona (D-DIC-06, puntos 5, 9 y 13). Solo vale para `adoptar` y `comprobar` */
const PEDIDAS = new Set([...OTRO_VIDEO, "art", "earring", "engineering", "eyes"]);
const hechas = new Set(registro.lotes.flatMap((l) => l.palabras.map((p) => p.glosa)));
/** palabras ROJA que quedan, con su primera causa */
function quedan() {
  const f = path.join(AQUI, "out/causas.json"); execFileSync("node", [path.join(AQUI, "estados.mjs"), "--causas", f], { stdio: "ignore" });
  return json(f).filter((x) => x.estado === "ROJA" && !control.has(x.glosa) && !hechas.has(x.glosa));
}
/** palabras sin activar que admiten otro ajuste, una sola vez cada uno: 2, los dedos se atraviesan (D-I8-34); 3, un puño o un dedo cerrado se abría a la vista (D-I8-35); 4, no cumplió la regla medida: primero las del recorrido de la muñeca (D-I8-36) */
const VUELTAS = { 2: { causa: "segunda vuelta", desde: ["el de hoy", "rehecho"], si: /dedos se atraviesan/ }, 3: { causa: "tercera vuelta", desde: ["el de hoy", "rehecho", "otro video"], si: /^a la vista: .*(puño|cerrad|se abre|se estira|doblad|mano abierta|se pierde (la V|la pinza|el índice|la mano en Y)|dedos colgando|tres dedos|pierde el cierre|en gancho|como una O)/, no: /yemas|se mete|se hunde|malla|grieta|(manos|dedos) se atraviesan|atraviesa la otra/ }, 4: { causa: "cuarta vuelta", desde: ["el de hoy", "rehecho"], si: /^(?!a la vista|en el repaso)/, antes: /recorrido/ } };
/** la última vez que cada palabra se activó: una de la quinta vuelta ya tenía clip nuevo (D-I8-37) */
const vigentes = () => { const m = new Map(); for (const l of registro.lotes) for (const p of l.palabras) if (p.resultado === "activada") m.set(p.glosa, Object.defineProperty(p, "ajuste", { value: l.ajuste >= 11 ? m.get(p.glosa)?.ajuste ?? 4 : l.ajuste, enumerable: false, configurable: true })); return m; };   // la undécima y la duodécima no vuelven a ajustar la mano
/** palabras de los lotes anteriores a este que ya se prepararon y todavía no se cierran: se pueden preparar varios seguidos y mirarlos después */
const enCurso = () => Array.from({ length: Number(lote) - 107 }, (_, i) => i + 107).filter((n) => !registro.lotes.some((l) => l.lote === n)).flatMap((n) => json(path.join(AQUI, "out/lotes", String(n), "pedido.json"), { palabras: [] }).palabras.map((p) => p.glosa));
/** quinta vuelta (D-I8-37): activadas cuya medida de hoy falla en el contacto con la cara, una sola vez; la séptima (D-I8-39), en el de las dos manos. `previo`: con qué ajuste se hizo su primer clip */
const yaEn = (n) => new Set(registro.lotes.filter((l) => l.ajuste === n).flatMap((l) => l.palabras.map((p) => p.glosa)).concat(enCurso())), porHash = (a, b) => (hash(`T12-lote:${a.glosa}`) < hash(`T12-lote:${b.glosa}`) ? -1 : 1);
function sinTocar(ajuste = 5, falta = "contacto_cara") {
  const ya = yaEn(ajuste), falla = new Set(json(MED).palabras.filter((p) => AV.some((q) => p[q].fallas.includes(falta))).map((p) => p.glosa));
  return [...vigentes().values()].filter((p) => falla.has(p.glosa) && !ya.has(p.glosa) && !control.has(p.glosa)).sort(porHash).map((p) => ({ glosa: p.glosa, ajuste, base: p.desde, previo: p.ajuste >= 8 ? 4 : p.ajuste ?? 1 }));
}
/** octava vuelta (D-I8-40): las que pasan todas las medidas y nunca entraron en un lote; su mano sale de los landmarks sin ajustar a la imagen */
function sinAjustar() {
  const ya = yaEn(8); return json(MED).palabras.filter((p) => AV.every((q) => !p[q].fallas.length) && !hechas.has(p.glosa) && !ya.has(p.glosa) && !control.has(p.glosa)).sort(porHash).map((p) => ({ glosa: p.glosa, ajuste: 8, previo: 4 }));
}
/** de qué clip partió una palabra que no se activó, para volver a partir de él */
const partida = (p) => (p.desde === "rehecho" ? { indice: "indice.json", base: "rehecho" } : p.desde === "otro video" ? (({ glosa, ajuste, previo, ...x }) => x)(json(path.join(AQUI, "out/lotes", String(p.lote), "pedido.json"), { palabras: [] }).palabras.find((x) => x.glosa === p.glosa) ?? {}) : {});
/** la última entrada de cada palabra, con su lote */
const ultimas = () => new Map(registro.lotes.flatMap((l) => l.palabras.map((p) => [p.glosa, { ...p, lote: l.lote, ajuste: l.ajuste }])));
/** sexta vuelta (D-I8-38): las que nunca se activaron y en su video tocan la cara con una yema, una sola vez, con los pesos de su último intento */
function sinActivar() {
  const ya = yaEn(6), activas = vigentes(), f = path.join(AQUI, "out/candidatas.json"), g = path.join(AQUI, "out/tocan.json");
  writeFileSync(f, JSON.stringify([...ultimas().values()].filter((p) => !activas.has(p.glosa) && !ya.has(p.glosa) && !control.has(p.glosa) && p.sha256).sort(porHash).map((p) => ({ glosa: p.glosa, ajuste: 6, previo: p.ajuste ?? 1, ...partida(p) }))));
  execFileSync("node", [path.join(AQUI, "cargador.mjs"), "lotes.ts", "tocan", f, g], { stdio: "ignore" }); return json(g);
}
/** novena vuelta (D-I8-42): las que nunca se activaron, una sola vez, con una parte del ajuste; las rechazadas al mirarlas van al final */
const PARTES = [0.75, 0.5], aLaVista = (p) => Number(/^a la vista/.test(p.motivo ?? ""));
function enParte() {
  const ya = yaEn(9), activas = vigentes();
  return [...ultimas().values()].filter((p) => !activas.has(p.glosa) && !ya.has(p.glosa) && !control.has(p.glosa) && p.sha256).sort((a, b) => aLaVista(a) - aLaVista(b) || porHash(a, b)).map((p) => ({ glosa: p.glosa, ajuste: 9, previo: 4, ...partida(p), partes: PARTES }));
}
/** décima vuelta (D-I8-43): las activadas que siguen sin tocar la cara y, después, las que una medida dejó sin activar y en su video la tocan; una sola vez */
function aMedias() {
  const ya = yaEn(10), activas = vigentes(), f = path.join(AQUI, "out/candidatas.json"), g = path.join(AQUI, "out/tocan.json");
  writeFileSync(f, JSON.stringify([...ultimas().values()].filter((p) => !activas.has(p.glosa) && !ya.has(p.glosa) && !control.has(p.glosa) && p.sha256 && !aLaVista(p)).sort(porHash).map((p) => ({ glosa: p.glosa, ajuste: 10, previo: 4, ...partida(p), partes: [1, 0.75] }))));
  execFileSync("node", [path.join(AQUI, "cargador.mjs"), "lotes.ts", "tocan", f, g], { stdio: "ignore" }); return [...sinTocar(10), ...json(g)];
}
/** undécima vuelta (D-I8-44): las activadas con un salto de más de 0,15 m en un cuadro, o con tres cuadros supuestos o más, de más a menos salto; al final, las que nunca se activaron y un salto las dejó fuera */
async function deGolpe() {
  const ya = yaEn(11), activas = vigentes(), d = path.join(AQUI, "out/saltan"), F = path.join(d, "pedido.json"), P = PROCESOS, de = (p) => ({ glosa: p.glosa, ajuste: 11, previo: 4, ...partida(p), partes: [1, 0.75] });
  const f = path.join(d, "saltan.json"), o = json(f, {}), E = new Map(json(path.join(PAL, "ajustadas.json"), { senas: [] }).senas.map((e) => [e.glosa, hash(JSON.stringify(e))])), L = [...activas.keys()].filter((g) => !ya.has(g) && !control.has(g)), faltan = L.filter((g) => o[g]?.clip !== E.get(g));
  if (faltan.length) {                                                               // cada palabra se mide una vez por clip
    mkdirSync(d, { recursive: true }); writeFileSync(F, JSON.stringify({ salida: d, saltan: true, palabras: faltan.map((glosa) => ({ glosa })) }));
    await Promise.all(Array.from({ length: P }, (_, k) => correr("node", [path.join(AQUI, "cargador.mjs"), "lotes.ts", "medir", F, String(k), String(P)], { maxBuffer: 1 << 26 })));
    for (let k = 0; k < P; k++) for (const [g, x] of Object.entries(json(path.join(d, `saltan_${k}.json`)))) o[g] = { ...x, clip: E.get(g) }; writeFileSync(f, JSON.stringify(o));
  }
  return [...L.filter((g) => o[g]).map((g) => [g, o[g]]).filter(([, x]) => (x.salto > 0.15 || x.supuestas >= 3)).sort((a, b) => b[1].salto - a[1].salto).map(([glosa]) => ({ glosa, ajuste: 11 })),
    ...[...ultimas().values()].filter((p) => !activas.has(p.glosa) && !ya.has(p.glosa) && !control.has(p.glosa) && p.sha256 && /se mueve|salta/.test(p.motivo)).sort(porHash).map(de)];
}
/** duodécima vuelta (D-I8-45): las activadas que fallan en el lugar o en el recorrido; las que siguen sin tocar la cara; las que nunca se activaron porque una medida las dejó fuera; y las demás activadas que tienen la mano a más de LEJOS de su lugar en algún avatar, de más a menos */
const LEJOS = 0.12;
function deAltura() {
  const ya = yaEn(12), activas = vigentes(), m = json(MED), i = m.columnas_de_valores_en_palabras.indexOf("posicion"), lugar = (p) => Math.max(...AV.map((q) => p[q].valores[i] ?? 0)), falla = (p) => Number(AV.some((q) => p[q].fallas.some((x) => x === "posicion" || x === "amplitud")));
  const A = m.palabras.filter((p) => activas.has(p.glosa) && !ya.has(p.glosa) && !control.has(p.glosa)), pide = (p) => ({ glosa: p.glosa, ajuste: 12 }), rojas = new Set(m.palabras.filter((p) => AV.some((q) => p[q].fallas.length)).map((p) => p.glosa));
  return [...A.filter(falla).sort((a, b) => lugar(b) - lugar(a)).map(pide), ...sinTocar(12).map((p) => ({ ...p, piel: true })), ...[...ultimas().values()].filter((p) => rojas.has(p.glosa) && !activas.has(p.glosa) && !ya.has(p.glosa) && !control.has(p.glosa) && p.sha256 && !aLaVista(p)).sort(porHash).map((p) => ({ ...pide(p), previo: 4, ...partida(p), partes: [1, 0.75] })),
    ...A.filter((p) => !falla(p) && !AV.some((q) => p[q].fallas.includes("contacto_cara")) && lugar(p) > LEJOS).sort((a, b) => lugar(b) - lugar(a)).map(pide)];
}
/** decimotercera vuelta (D-I8-46): todas las palabras, ajustadas o no, en que se levanta un brazo que el video no muestra, de más a menos cuadros */
function brazoSuelto() {
  const ya = yaEn(13), d = path.join(AQUI, "out/sueltas"), f = path.join(d, "pedido.json"); mkdirSync(d, { recursive: true }); writeFileSync(f, JSON.stringify({ salida: d, sueltas: true, palabras: [] }));
  execFileSync("node", [path.join(AQUI, "cargador.mjs"), "lotes.ts", "medir", f, "0", "1"], { stdio: "ignore" });
  return Object.entries(json(path.join(d, "sueltas.json"))).filter(([g]) => !ya.has(g) && !control.has(g)).sort((a, b) => b[1] - a[1]).map(([glosa]) => ({ glosa, ajuste: 13 }));
}
/** estado de cada palabra según las medidas de ahora */
const rojas = () => { const f = path.join(AQUI, "out/causas.json"); execFileSync("node", [path.join(AQUI, "estados.mjs"), "--causas", f], { stdio: "ignore" }); return new Set(json(f).filter((x) => x.estado === "ROJA").map((x) => x.glosa)); };
/** decimocuarta vuelta (D-I8-50): las ROJA que nunca se activaron y, después, las activadas que fallan en la forma; una sola vez. No entran las que cambian de video */
function girar() {
  const ya = yaEn(14), activas = vigentes(), R = rojas(), forma = new Set(json(MED).palabras.filter((p) => AV.some((q) => p[q].fallas.some((x) => x.startsWith("yemas")))).map((p) => p.glosa)), orden = (a, b) => (hash(`T13-lote:${a.glosa}`) < hash(`T13-lote:${b.glosa}`) ? -1 : 1), va = (p) => R.has(p.glosa) && !ya.has(p.glosa) && !control.has(p.glosa);
  return [...[...ultimas().values()].filter((p) => va(p) && !activas.has(p.glosa) && p.sha256 && p.desde !== "otro video").sort(orden).map((p) => ({ glosa: p.glosa, ajuste: 14, previo: 4, ...partida(p) })), ...[...activas.values()].filter((p) => va(p) && forma.has(p.glosa)).sort(orden).map((p) => ({ glosa: p.glosa, ajuste: 14, previo: 4 }))];
}
/** decimoquinta vuelta (D-I8-51): las ROJA que en su video tocan la cara, o quizá, vistas una por una (`contacto_cara_visto.json`), y hoy no llegan; una sola vez */
function cediendo() {
  const ya = yaEn(15), R = rojas(), V = json(path.join(R_AUDIT, "contacto_cara_visto.json")), falla = new Set(json(MED).palabras.filter((p) => AV.some((q) => p[q].fallas.includes("contacto_cara"))).map((p) => p.glosa));
  return [...V.toca, ...V.dudosa].filter((g) => R.has(g) && falla.has(g) && !ya.has(g) && !control.has(g)).sort((a, b) => (hash(`T13-lote15:${a}`) < hash(`T13-lote15:${b}`) ? -1 : 1)).map((glosa) => ({ glosa, ajuste: 15, previo: 4 }));
}
function otraVuelta(n) {
  const v = VUELTAS[n], activas = vigentes(), ya = new Set(registro.lotes.filter((l) => l.ajuste === n).flatMap((l) => l.palabras.map((p) => p.glosa)));
  return [...ultimas().values()].filter((p) => !activas.has(p.glosa) && !ya.has(p.glosa) && !control.has(p.glosa) && p.sha256 && v.desde.includes(p.desde) && v.si.test(p.motivo) && !v.no?.test(p.motivo))
    .sort((a, b) => Number(!!v.antes?.test(b.motivo)) - Number(!!v.antes?.test(a.motivo)) || (hash(`T11-lote:${a.glosa}`) < hash(`T11-lote:${b.glosa}`) ? -1 : 1)).map((p) => ({ glosa: p.glosa, ajuste: n, ...partida(p) }));
}
/** una medida, [Woman, Man], hoy y nueva */
const antesYahora = (f, id) => ({ hoy: AV.map((q) => f.antes[q].v[id] ?? null), nuevo: AV.map((q) => f.nuevo[q].v[id] ?? null) });
const guardar = () => writeFileSync(REG, `{\n"_": ${JSON.stringify("Lotes de palabras corregidas (T11 a T13, D-I8-28 a D-I8-51). Lo escribe tools/audit/lotes.mjs al cerrar un lote, después de mirar sus láminas. sha256: clip nuevo; pasos: limpieza de videoPoses encendida solo en esa palabra; forma: error de las yemas [mediana, p90] de Woman, hoy y nuevo, en palmas. Una palabra de la quinta vuelta (ajuste 5) ya tenía clip nuevo: vale su última entrada activada")},\n"lotes": [\n${registro.lotes.map((l) => `{ "lote": ${l.lote}, "causa": ${JSON.stringify(l.causa)}, "fecha": "${l.fecha}",${l.ajuste ? ` "ajuste": ${l.ajuste},` : ""}${l.regla ? ` "regla": "${l.regla}",` : ""} "activadas": ${l.palabras.filter((p) => p.resultado === "activada").length}, "sin_fallas": ${l.palabras.filter((p) => p.resultado === "activada" && !p.quedan).length}, "palabras": [\n${l.palabras.map((p) => ` ${JSON.stringify(p)}`).join(",\n")}\n]}`).join(",\n")}\n]\n}\n`);

if (orden === "causas") {
  const c = {}; for (const x of quedan()) c[x.causas[0]] = (c[x.causas[0]] ?? 0) + 1; console.log(c);
} else if (orden === "preparar") {
  const i = args.indexOf("--pedido"), v = args.includes("--segunda") ? 2 : args.includes("--tercera") ? 3 : args.includes("--cuarta") ? 4 : args.includes("--quinta") ? 5 : args.includes("--sexta") ? 6 : args.includes("--septima") ? 7 : args.includes("--octava") ? 8 : args.includes("--novena") ? 9 : args.includes("--decima") ? 10 : args.includes("--undecima") ? 11 : args.includes("--duodecima") ? 12 : args.includes("--decimotercera") ? 13 : args.includes("--decimocuarta") ? 14 : args.includes("--decimoquinta") ? 15 : 0, causa = v === 5 ? "contacto con la cara" : v === 6 ? "sin activar que tocan la cara" : v === 7 ? "contacto entre las manos" : v === 8 ? "AMARILLA sin ajustar" : v === 9 ? "una parte del ajuste" : v === 10 ? "contacto a medias con la cara" : v === 11 ? "una mano aparece de golpe" : v === 12 ? "la mano queda baja" : v === 13 ? "un brazo que el video no muestra" : v === 14 ? "gira la mano, no los dedos" : v === 15 ? "el hombro cede para tocar la cara" : v ? VUELTAS[v].causa : i >= 0 ? args[i + 2] ?? "referencia" : args[0], tam = Number(args[1]) || 20;
  const palabras = v ? (v === 5 ? sinTocar() : v === 6 ? sinActivar() : v === 7 ? sinTocar(7, "contacto_manos") : v === 8 ? sinAjustar() : v === 9 ? enParte() : v === 10 ? aMedias() : v === 11 ? await deGolpe() : v === 12 ? deAltura() : v === 13 ? brazoSuelto() : v === 14 ? girar() : v === 15 ? cediendo() : otraVuelta(v)).slice(0, Number(args[1]) || 20) : i >= 0 ? json(path.resolve(args[i + 1])) : quedan().filter((x) => x.causas[0] === causa).sort((a, b) => (hash(`T11-lote:${a.glosa}`) < hash(`T11-lote:${b.glosa}`) ? -1 : 1)).slice(0, tam).map((x) => ({ glosa: x.glosa }));
  if (!palabras.length) { console.error(`no quedan palabras con la causa ${causa}`); process.exit(1); }
  const prohibidas = palabras.filter(fija); if (prohibidas.length) { console.error(`son del conjunto fijo (D-I8-28) o de P-25 (D-I8-47) y no entran en ningún lote: ${prohibidas.map((x) => x.glosa).join(", ")}`); process.exit(1); }
  if (registro.lotes.some((l) => l.lote === Number(lote))) { console.error(`el lote ${lote} ya está cerrado`); process.exit(1); }
  rmSync(DIR, { recursive: true, force: true }); mkdirSync(DIR, { recursive: true }); const P = Math.min(PROCESOS, palabras.length), t0 = Date.now();
  writeFileSync(path.join(DIR, "pedido.json"), JSON.stringify({ salida: DIR, causa, palabras }));
  const ts = (...a) => correr("node", [path.join(AQUI, "cargador.mjs"), "lotes.ts", ...a.map(String)], { maxBuffer: 1 << 26 });
  await Promise.all(Array.from({ length: P }, (_, k) => ts("medir", path.join(DIR, "pedido.json"), k, P)));
  await ts("fotos", DIR, P);
  const hojas = (await correr("/home/seven/asl/.venv/bin/python", ["-I", path.join(AQUI, "lamina_lote.py"), DIR])).stdout.trim(), filas = Array.from({ length: P }, (_, k) => json(path.join(DIR, `filas_${k}.json`))).flat().sort((a, b) => palabras.findIndex((p) => p.glosa === a.glosa) - palabras.findIndex((p) => p.glosa === b.glosa));
  writeFileSync(path.join(DIR, "filas.json"), JSON.stringify(filas));
  for (const f of filas) console.log(f.motivo ? `✗ ${f.glosa}: ${f.motivo}` : `${f.porque.length ? "✗" : "✓"} ${f.glosa}: ${AV.map((q) => `${f.antes[q].f.join(" ") || "0"} → ${f.nuevo[q].f.join(" ") || "0"}`).join(" / ")} | yemas ${f.antes.woman.v.yemas} → ${f.nuevo.woman.v.yemas}, p90 ${f.antes.woman.v.yemas_p90} → ${f.nuevo.woman.v.yemas_p90} | ${Object.keys(f.pasos).join("+") || "sin pasos"}${f.parte ? ` | ${100 * f.parte} % del ajuste` : ""}${f.porque.length ? ` | ${f.porque.join("; ")}` : ""}`);
  console.log(`${hojas}\n${filas.filter((f) => f.porque && !f.porque.length).length} de ${filas.length} cumplen la regla medida (${Math.round((Date.now() - t0) / 1000)} s). Falta mirar las láminas`);
} else if (orden === "senales") {
  // D-I8-50: lo que el ajuste no persigue (D-I8-48), palabra por palabra. Los juicios de la imagen se guardan antes de ver ningún número
  const filas = json(path.join(DIR, "filas.json")).filter((f) => f.porque && !f.porque.length), G = filas.map((f) => f.glosa), F = (n) => path.join(DIR, n), py = (...a) => correr("/home/seven/asl/.venv/bin/python", ["-I", ...a], { maxBuffer: 1 << 26 });
  if (!G.length) { console.log("ninguna palabra cumple la regla medida"); process.exit(0); }
  if (!args.length) {
    const F_C = path.join(PAL, "candidatas_t13.json"), cand = json(F_C, { fuente: "Lifeprint, Learn How to Sign y AASD (derechos reservados): solo uso local", senas: [] }), act = json(path.join(I8, "activos.json"), { version: 1, palabras: {} }), antes = structuredClone(act), nuevo = structuredClone(act);
    for (const f of filas) {
      const o = F(`${f.clave}.f16`), d = path.join(PAL, `${f.clave}.f16`), k = f.entrada.glosa; if (!existsSync(d)) copyFileSync(o, d); else if (hash(readFileSync(d)) !== hash(readFileSync(o))) throw new Error(`${d} ya existe con otro contenido`);
      cand.senas = [...cand.senas.filter((e) => e.glosa !== k), f.entrada]; nuevo.palabras[k] = "palabras/candidatas_t13.json"; if (f.base === "rehecho") antes.palabras[k] = "palabras/indice.json";
    }
    writeFileSync(F_C, `${JSON.stringify(cand, null, 1)}\n`); writeFileSync(F("activos_antes.json"), JSON.stringify(antes)); writeFileSync(F("activos_nuevo.json"), JSON.stringify(nuevo)); writeFileSync(F("lista.json"), JSON.stringify(G));
    const mide = (que, puerto) => correr("node", [path.join(AQUI, "independiente.mjs"), "medir", F(`ind_${que}.json`), G.join(","), `l${lote}${que}`], { maxBuffer: 1 << 26, env: { ...process.env, SIGNSEAL_ACTIVOS: F(`activos_${que}.json`), SIGNSEAL_AUDIT_PORT: String(puerto) } });
    const p0 = 5190 + 60 * (Number(lote) % 5); await Promise.all([mide("antes", p0), mide("nuevo", p0 + 30)]);
    await py(path.join(AQUI, "ciego.py"), F("ciego"), `l${lote}antes`, `l${lote}nuevo`, F("lista.json")); console.log(`${G.length} palabras medidas. Mirar ${F("ciego")} y guardar los juicios antes de abrir ningún número ni las hojas del lote`);
  } else {
    if (existsSync(F("juicios.json"))) throw new Error("los juicios ya están guardados");
    const J = JSON.parse(args[0]), mal = G.filter((g) => !["A", "B", "="].includes(J[g])); if (mal.length) throw new Error(`falta el juicio de: ${mal.join(", ")}`);
    writeFileSync(F("juicios.json"), JSON.stringify(J)); await py(path.join(AQUI, "p25_evaluar.py"), F("ind_antes.json"), F("ind_nuevo.json"), F("juicios.json"), F("senales.json"));
    const r = json(F("senales.json")); for (const p of r.palabras) console.log(`${p.cumple ? "✓" : "✗"} ${p.palabra}: MediaPipe ${p.mp_diferencia ?? "—"} | ${Object.entries(p.senales).map(([k, v]) => `${k} ${v > 0 ? "+" : v < 0 ? "−" : "="}`).join(" ")}`);
    console.log(JSON.stringify(r.senales), `cumplen ${r.palabras.filter((p) => p.cumple).length} de ${G.length}`);
  }
} else if (orden === "cerrar") {
  const F_SE = path.join(DIR, "senales.json"), senales = new Map(json(F_SE, { palabras: [] }).palabras.map((p) => [p.palabra, p])), independiente = json(path.join(DIR, "pedido.json")).palabras.some((p) => p.ajuste >= 14);
  /** D-I8-50: por qué una palabra que cumple la regla medida no cumple las señales independientes */
  const sinCumplir = (g) => { if (!independiente) return null; const p = senales.get(g); if (!p) throw new Error(`${g}: faltan sus señales independientes (lotes.mjs senales)`); const m = Object.keys(p.senales).filter((k) => p.senales[k] < 0); return p.cumple ? null : `señales independientes: ${m.length ? `empeora ${m.join(", ")}` : "ni MediaPipe ni la imagen mejoran"}`; };
  const no = JSON.parse(args[0] ?? "{}"), filas = json(path.join(DIR, "filas.json")), { causa, palabras: pedidas } = json(path.join(DIR, "pedido.json")); if (registro.lotes.some((l) => l.lote === Number(lote))) throw new Error(`el lote ${lote} ya está cerrado`);
  const faltan = Object.keys(no).filter((g) => !filas.some((f) => f.glosa === g)); if (faltan.length) throw new Error(`no están en el lote: ${faltan.join(", ")}`);
  const F_AJ = path.join(PAL, "ajustadas.json"), aj = json(F_AJ, { senas: [] }), F_ACT = path.join(I8, "activos.json"), act = json(F_ACT, { version: 1 }), antes = vigentes(), F_ANT = path.join(PAL, "ajustadas_antes.json"), viejas = json(F_ANT, { senas: [] }), palabras = [], par = (m) => [m.v.yemas ?? null, m.v.yemas_p90 ?? null];
  for (const f of filas) {
    const motivo = f.motivo ?? (f.porque.length ? f.porque.join("; ") : sinCumplir(f.glosa) ?? (no[f.glosa] ? `a la vista: ${no[f.glosa]}` : null)), p = { glosa: f.glosa, resultado: motivo ? (antes.has(f.glosa) ? "sigue la de antes" : "sin activar") : "activada", ...(motivo ? { motivo } : {}), desde: f.base };
    if (f.nuevo) {
      const o = path.join(DIR, `${f.clave}.f16`), d = path.join(PAL, `${f.clave}.f16`), sha = hash(readFileSync(o)), quedanF = [...new Set(AV.flatMap((q) => f.nuevo[q].f.map((id) => `${id} (${q === "woman" ? "W" : "M"})`)))];
      Object.assign(p, { sha256: sha.slice(0, 12), pasos: Object.keys(f.pasos).join("+") || "ninguno", ...(f.parte ? { parte: f.parte } : {}), ...(f.rigidez ? { rigidez: f.rigidez } : {}), ...(f.contacto ? { contacto: f.contacto } : {}), ...(senales.has(f.glosa) ? { independiente: { mediapipe: senales.get(f.glosa).mp_diferencia, ...senales.get(f.glosa).senales } } : {}), ...(f.supuestas ? { supuestas: f.supuestas } : {}), ...(f.pasos.entry ? { salto: [f.saltos.antes, f.saltos.nuevo].map((x) => +Math.max(...AV.flatMap((q) => [x[q].mano, x[q].codo])).toFixed(2)) } : {}), ...(f.pasos.high ? { lugar: antesYahora(f, "posicion"), recorrido: antesYahora(f, "amplitud") } : {}), forma: { hoy: par(f.antes.woman), nuevo: par(f.nuevo.woman) }, ...(f.gana.length ? { gana: f.gana } : {}), ...(!motivo && f.pierde.length ? { pierde: f.pierde } : {}), ...(!motivo && quedanF.length ? { quedan: quedanF } : {}) });
      if (!motivo) {
        if (existsSync(d) && hash(readFileSync(d)) !== sha) throw new Error(`${d} ya existe con otro contenido`);
        copyFileSync(o, d); const previa = antes.has(f.glosa) && aj.senas.find((e) => e.glosa === f.entrada.glosa); if (previa) { const v = viejas.senas.find((e) => e.glosa === f.entrada.glosa); if (v) (viejas.mas_antes ??= []).push(v); viejas.senas = [...viejas.senas.filter((e) => e.glosa !== f.entrada.glosa), previa]; }
        aj.senas = [...aj.senas.filter((e) => e.glosa !== f.entrada.glosa), f.entrada]; (act.palabras ??= {})[f.entrada.glosa] = "palabras/ajustadas.json";   // la clave es el nombre del clip: BEFORE usa el de PAST
      }
    }
    palabras.push(p);
  }
  if (viejas.senas.length) writeFileSync(F_ANT, `${JSON.stringify({ fuente: "Lifeprint, Learn How to Sign y AASD (derechos reservados): solo uso local", ...viejas }, null, 1)}\n`);
  writeFileSync(F_AJ, `${JSON.stringify({ fuente: "Lifeprint, Learn How to Sign y AASD (derechos reservados): solo uso local", ...aj }, null, 1)}\n`); writeFileSync(F_ACT, `${JSON.stringify(act, null, 1)}\n`);
  registro.lotes.push({ lote: Number(lote), causa, fecha: new Date().toISOString().slice(0, 10), ...(pedidas.some((p) => p.ajuste) ? { ajuste: Math.max(...pedidas.map((p) => p.ajuste ?? 0)) } : {}), ...(filas.some((f) => f.base === "rehecho") ? { regla: "D-I8-33" } : {}), palabras }); registro.lotes.sort((a, b) => a.lote - b.lote); guardar();
  console.log(`lote ${lote} (${causa}): ${palabras.filter((p) => p.resultado === "activada").length} activadas, ${palabras.filter((p) => p.resultado === "activada" && !p.quedan).length} sin ninguna falla, ${palabras.filter((p) => p.motivo).length} sin activar`);
} else if (orden === "adoptar") {
  // D-DIC-01: el clip o los dedos cerrados se eligieron con mirar.ts. No activa una que falle algo que hoy pasa, salvo las que la persona aceptó como excepción
  const [indice, medida, causa, exc = "{}"] = args, excepcion = JSON.parse(exc), E = json(path.join(PAL, indice)).senas, nueva = new Map(json(path.resolve(medida)).palabras.map((p) => [p.glosa, p])), hoy = new Map(json(MED).palabras.map((p) => [p.glosa, p])), C = json(MED).columnas_de_valores_en_palabras, i = [C.indexOf("yemas"), C.indexOf("yemas_p90")];
  if (!causa || registro.lotes.some((l) => l.lote === Number(lote))) throw new Error(causa ? `el lote ${lote} ya está cerrado` : "falta la causa");
  const F_AJ = path.join(PAL, "ajustadas.json"), F_ANT = path.join(PAL, "ajustadas_antes.json"), F_ACT = path.join(I8, "activos.json"), aj = json(F_AJ), ant = json(F_ANT), act = json(F_ACT), palabras = [];
  for (const e of E) {
    if (!/^i8\/palabras\/[\w-]+\.f16$/.test(e.file)) throw new Error(`${e.glosa}: su clip está en ${e.file} y la app solo acepta los de i8/palabras (D-DIC-04.11)`);
    const m = nueva.get(e.glosa), h = hoy.get(e.glosa), sha = hash(readFileSync(path.join(I8, "..", e.file))).slice(0, 12); if (!m || !h) throw new Error(`${e.glosa}: falta su medida`); if (m.sha256 !== sha) throw new Error(`${e.glosa}: se midió otro clip`);
    if (control.has(e.glosa) && !PEDIDAS.has(e.glosa)) throw new Error(`${e.glosa} es del conjunto fijo`);
    const pierde = AV.flatMap((q) => m[q].fallas.filter((x) => !h[q].fallas.includes(x)).map((x) => `${x} (${q === "woman" ? "W" : "M"})`)), quedan = AV.flatMap((q) => m[q].fallas.map((x) => `${x} (${q === "woman" ? "W" : "M"})`)); if (pierde.length && !excepcion[e.glosa]) throw new Error(`${e.glosa} deja de pasar ${pierde.join(", ")}: solo con una excepción de la persona`);
    const previa = aj.senas.find((x) => x.glosa === e.glosa); if (previa) { const v = ant.senas.find((x) => x.glosa === e.glosa); if (v) (ant.mas_antes ??= []).push(v); ant.senas = [...ant.senas.filter((x) => x.glosa !== e.glosa), previa]; }
    const { i8: _i, ...x } = e; aj.senas = [...aj.senas.filter((y) => y.glosa !== e.glosa), x]; act.palabras[e.glosa] = "palabras/ajustadas.json"; const par = (y) => i.map((k) => y.woman.valores[k]);
    palabras.push({ glosa: e.glosa, resultado: "activada", desde: previa?.file === e.file ? "el de hoy" : "otro video", sha256: sha, pasos: Object.keys(e.steps ?? {}).filter((k) => e.steps[k]).join("+") || "ninguno", ...(e.folds ? { dedos: e.folds } : {}), forma: { hoy: par(h), nuevo: par(m) }, ...(pierde.length ? { pierde, excepcion: excepcion[e.glosa] } : {}), ...(quedan.length ? { quedan } : {}) });
  }
  writeFileSync(F_ANT, `${JSON.stringify(ant, null, 1)}\n`); writeFileSync(F_AJ, `${JSON.stringify(aj, null, 1)}\n`); writeFileSync(F_ACT, `${JSON.stringify(act, null, 1)}\n`);
  registro.lotes.push({ lote: Number(lote), causa, fecha: new Date().toISOString().slice(0, 10), palabras }); guardar(); console.log(`lote ${lote}: ${palabras.length} activadas (${palabras.map((p) => p.glosa).join(", ")})`);
} else if (orden === "repasar") {
  const D = path.join(AQUI, "out/lotes/repaso"), activas = [...vigentes().values()].filter((p) => (p.ajuste ?? 1) < 5), P = Math.min(10, activas.length), clave = (o) => Object.keys(o).join("+") || "ninguno";
  if (lote !== "aplicar") {
    rmSync(D, { recursive: true, force: true }); mkdirSync(D, { recursive: true }); writeFileSync(path.join(D, "pedido.json"), JSON.stringify({ salida: D, causa: "repaso", palabras: activas.map((p) => ({ glosa: p.glosa, repaso: p.pasos, ...(p.ajuste ? { ajuste: p.ajuste } : {}) })) }));
    const ts = (...a) => correr("node", [path.join(AQUI, "cargador.mjs"), "lotes.ts", ...a.map(String)], { maxBuffer: 1 << 26 });
    await Promise.all(Array.from({ length: P }, (_, k) => ts("medir", path.join(D, "pedido.json"), k, P))); await ts("fotos", D, P);
    writeFileSync(path.join(D, "filas.json"), JSON.stringify(Array.from({ length: P }, (_, k) => json(path.join(D, `filas_${k}.json`))).flat()));
  }
  const filas = json(path.join(D, "filas.json")), no = JSON.parse(lote === "aplicar" ? args[0] ?? "{}" : "{}"), F_AJ = path.join(PAL, "ajustadas.json"), F_ACT = path.join(I8, "activos.json"), aj = json(F_AJ), act = json(F_ACT); let cambian = 0, salen = 0;
  for (const p of activas) {
    const f = filas.find((x) => x.glosa === p.glosa); if (!f || f.motivo) throw new Error(`${p.glosa}: ${f?.motivo ?? "sin medir"}`);
    if (hash(readFileSync(path.join(D, `${f.clave}.f16`))).slice(0, 12) !== p.sha256) throw new Error(`${p.glosa}: el ajuste ya no da el mismo clip`);
    const motivo = f.porque.length ? f.porque.join("; ") : no[p.glosa] ? `a la vista: ${no[p.glosa]}` : null, pasos = clave(f.pasos), quedan = [...new Set(AV.flatMap((q) => f.nuevo[q].f.map((id) => `${id} (${q === "woman" ? "W" : "M"})`)))]; if (!motivo && pasos === p.pasos) continue;
    console.log(motivo ? `✗ ${p.glosa}: ${motivo}` : `~ ${p.glosa}: ${p.pasos} → ${pasos}${quedan.length ? ` | quedan ${quedan.join(", ")}` : ""}`); motivo ? salen++ : cambian++; if (lote !== "aplicar") continue;
    if (motivo) { const e = aj.senas.find((x) => x.glosa === p.glosa); aj.senas = aj.senas.filter((x) => x !== e); if (e.ajustado_de.i8 && p.desde === "el de hoy") act.palabras[p.glosa] = "palabras/indice.json"; else delete act.palabras[p.glosa]; Object.assign(p, { resultado: "sin activar", motivo: `en el repaso (D-I8-31): ${motivo}` }); delete p.quedan; delete p.pierde; }
    else { aj.senas = aj.senas.map((x) => (x.glosa === p.glosa ? f.entrada : x)); Object.assign(p, { pasos, forma: { hoy: p.forma.hoy, nuevo: [f.nuevo.woman.v.yemas ?? null, f.nuevo.woman.v.yemas_p90 ?? null] }, gana: f.gana }); if (quedan.length) p.quedan = quedan; else delete p.quedan; }
  }
  if (lote === "aplicar") { writeFileSync(F_AJ, `${JSON.stringify(aj, null, 1)}\n`); writeFileSync(F_ACT, `${JSON.stringify(act, null, 1)}\n`); guardar(); }
  console.log(`${activas.length} activadas: ${cambian} cambian de pasos, ${salen} dejan de estar activas${lote === "aplicar" ? " (aplicado)" : ". Falta mirar las que cambian"}`);
} else if (orden === "retirar") {
  // una palabra que se activó por primera vez en la quinta vuelta o después y rompe algo fuera del banco: vuelve a su clip de partida, que sigue en su sitio
  const no = JSON.parse(lote ?? "{}"), F_AJ = path.join(PAL, "ajustadas.json"), F_ACT = path.join(I8, "activos.json"), aj = json(F_AJ), act = json(F_ACT), veces = (g) => registro.lotes.flatMap((l) => l.palabras).filter((p) => p.glosa === g && p.resultado === "activada").length;
  for (const [g, motivo] of Object.entries(no)) {
    const p = vigentes().get(g), e = aj.senas.find((x) => x.glosa === g); if (!p || !e || veces(g) !== 1 || p.desde !== "el de hoy" || e.ajustado_de.i8) throw new Error(`${g}: solo se retira así una palabra activada una vez desde su clip privado; las demás vuelven con "palabras/ajustadas_antes.json"`);
    aj.senas = aj.senas.filter((x) => x !== e); delete act.palabras[g]; Object.assign(p, { resultado: "sin activar", motivo: `retirada: ${motivo}` }); delete p.quedan; delete p.pierde; console.log(`✗ ${g}: ${p.motivo}`);
  }
  writeFileSync(F_AJ, `${JSON.stringify(aj, null, 1)}\n`); writeFileSync(F_ACT, `${JSON.stringify(act, null, 1)}\n`); guardar();
} else if (orden === "comprobar") {
  // lo que no es del lote no debe cambiar: ni el control ni ninguna otra letra o palabra
  const viejos = new Set(JSON.parse(execFileSync("git", ["show", `${lote ?? "HEAD"}:docs/audit/lotes.json`], { cwd: R, encoding: "utf8", maxBuffer: 1 << 28 })).lotes.map((l) => l.lote)), delLote = new Set(registro.lotes.filter((l) => !viejos.has(l.lote)).flatMap((l) => l.palabras.filter((p) => p.resultado === "activada").map((p) => p.glosa)));
  const antes = JSON.parse(execFileSync("git", ["show", `${lote ?? "HEAD"}:docs/audit/fidelidad_medida.json`], { cwd: R, encoding: "utf8", maxBuffer: 1 << 28 })), ahora = json(MED), C = ahora.columnas_de_valores_en_palabras, previa = JSON.stringify(antes.columnas_de_valores_en_palabras) === JSON.stringify(C), M = (x) => new Map([...x.letras, ...x.palabras].map((p) => [p.id, p])), a = M(antes), b = M(ahora), v = (x) => JSON.stringify(AV.map((q) => [x[q].fallas, x[q].valores]));
  const cambian = [...b.values()].filter((x) => a.has(x.id) && v(x) !== v(a.get(x.id))), mismos = cambian.filter((x) => x.sha256 === a.get(x.id).sha256), mismoClip = cambian.filter((x) => !delLote.has(x.glosa)), delControl = cambian.filter((x) => control.has(x.glosa) && !(PEDIDAS.has(x.glosa) && delLote.has(x.glosa))), agregadas = [...b.values()].filter((x) => !a.has(x.id)), ajenas = agregadas.filter((x) => !delLote.has(x.glosa)), /** una plantilla que pasa a tener video cambia de id: WHO (N06) */ perdidas = [...a.values()].filter((x) => !b.has(x.id) && !(delLote.has(x.glosa) && agregadas.some((y) => y.glosa === x.glosa))), nf = (x) => AV.reduce((k, q) => k + x[q].fallas.length, 0), peor = cambian.filter((x) => nf(x) > nf(a.get(x.id)));
  console.log(`cambian ${cambian.length} de ${b.size}; con el mismo clip ${mismos.length}; sin haberse activado en un lote nuevo ${mismoClip.length}; del control ${delControl.length}; nuevas ${agregadas.length}; fallan más que antes ${peor.length}${peor.length ? ` (${peor.map((x) => x.glosa).join(", ")})` : ""}`);
  // cada palabra activada muestra el clip de su lote; si no, se activó con otro nombre y la app sigue con el de antes
  const medida = new Map(ahora.palabras.map((p) => [p.glosa, p.sha256])), sinEfecto = [...vigentes().values()].filter((p) => !medida.get(p.glosa)?.startsWith(p.sha256)).map((p) => p.glosa); if (sinEfecto.length) { console.error(`✗ activadas que no muestran el clip de su lote: ${sinEfecto.join(", ")}`); process.exit(1); }
  const F = "apps/web/src/lib/fidelity.json", ea = JSON.parse(execFileSync("git", ["show", `${lote ?? "HEAD"}:${F}`], { cwd: R, encoding: "utf8", maxBuffer: 1 << 28 })), eb = json(path.join(R, F)), e = (t, id) => t.signs_i8?.[id] ?? t.signs[id], aRoja = ahora.palabras.filter((p) => e(ea, p.id) && e(ea, p.id) !== "ROJA" && e(eb, p.id) === "ROJA").map((p) => p.glosa);
  if (aRoja.length) console.log(`⚠ pasan a ROJA ${aRoja.length}: ${aRoja.join(", ")}`);
  const roto = !previa || ajenas.length || mismoClip.length || delControl.length || perdidas.length; if (roto) { console.error("✗ hay regresiones o cambios ajenos al lote", [...mismoClip, ...ajenas, ...perdidas].slice(0, 10).map((x) => x.glosa)); process.exit(1); } console.log("✓ el control y todo lo que no es de un lote da los mismos valores");
} else { console.error(readFileSync(import.meta.filename, "utf8").split("\n").slice(1, 10).map((l) => l.slice(3)).join("\n")); process.exit(2); }
