#!/usr/bin/env node
// Asigna el estado inicial de cada letra y palabra visible (D-I8-12, punto 5) y los avisos que lee la interfaz.
//   pnpm audit:states                 escribe FIDELIDAD.md (entre las marcas), fidelity.json y avatarFlags.json
//   pnpm audit:states --mostrar       no escribe: imprime el fidelity.json que saldría
//   pnpm audit:states --comprobar     no escribe; termina con error si alguno no corresponde a las medidas (lo usa fidelity.test.ts)
// Entradas: docs/audit/{fidelidad_medida,revision_visual,referencias,clips_rehechos,lotes,comprobacion_60,imagen_ciega}.json y docs/ida_y_vuelta{,_mano_plantilla}.json.
// Una palabra cuyo video no muestra su seña no lleva estado: es DELETREADA, o TITULO si es un título de capítulo, que no sale en Words (P-21, D-I8-55).
// Nunca decide una VERDE ni una VALIDADA: salen de docs/audit/aprobaciones.json, que copia `pnpm review approvals` de lo que aprobó la persona, y solo valen con el mismo
// clip y los mismos GLB que midió el banco (T20, D-I8-64). Una escrita a mano en fidelity.json no cuenta: no dice qué clip se vio.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { approvedLevel, readApprovals } from "./aprobaciones.mjs";

const R = path.resolve(import.meta.dirname, "../.."), lee = (f) => readFileSync(path.join(R, f), "utf8"), json = (f) => JSON.parse(lee(f));
const M = json("docs/audit/fidelidad_medida.json"), V = json("docs/audit/revision_visual.json"), REF = json("docs/audit/referencias.json"), CORTES = json("docs/audit/clips_rehechos.json"), LOTES = json("docs/audit/lotes.json"), UI = "apps/web/src/lib/fidelity.json", FL = "apps/web/src/lib/avatarFlags.json", MD = "docs/audit/FIDELIDAD.md";
// comprobación independiente de 60 AMARILLA (T14, D-I8-57): la que la falla es ROJA mientras siga con ese clip
const F60 = "docs/audit/comprobacion_60.json", C60 = existsSync(path.join(R, F60)) ? json(F60) : { palabras: [] }, noPasa = (x) => C60.palabras.find((p) => p.glosa === x.glosa && p.sha256 === x.sha256 && p.resultado === "falla");
// señales independientes sin MediaPipe, para todas las palabras (P-32, D-I8-60): recorrido, temblor y la imagen a ciegas de las que pasan lo demás
const FIM = "docs/audit/imagen_ciega.json", CIEGA = existsSync(path.join(R, FIM)) ? json(FIM) : { palabras: [] }, juicio = new Map(CIEGA.palabras.map((p) => [`${p.glosa} ${p.sha256}`, p.imagen])), LIM = { amplitud: [0.81, 1.21], temblor: 0.02 };
export const independientes = (x, C, ciega) => { const v = (q, id) => x[q].valores[C.indexOf(id)], hay = (y) => y !== null && y !== undefined; return Object.entries({
  amplitud: ["woman", "man"].some((q) => hay(v(q, "amplitud")) && (v(q, "amplitud") < LIM.amplitud[0] || v(q, "amplitud") > LIM.amplitud[1])),
  temblor: ["woman", "man"].some((q) => hay(v(q, "temblor")) && hay(v(q, "temblor_video")) && v(q, "temblor") > v(q, "temblor_video") + LIM.temblor + 1e-9), imagen: ciega === 2 }).filter(([, f]) => f).map(([k]) => k); };
const antes = json(UI), C = M.columnas_de_valores_en_palabras, AV = ["woman", "man"], DE_PERSONA = ["VERDE", "VALIDADA"], ESTADOS = ["ROJA", "AMARILLA", ...DE_PERSONA], FUERA = ["DELETREADA", "TITULO"];
const APR = readApprovals(process.env.SIGNSEAL_APROBACIONES ?? path.join(R, "docs/audit/aprobaciones.json")), deLaPersona = (kind, id, x) => approvedLevel(APR, kind, id, x, M.banco.avatares);
const n = (x) => String(x).replace(/\B(?=(\d{3})+$)/g, " ");

/** ids con el nombre que se lee en la tabla; (W) o (M) si solo pasa en un avatar */
const lista = (x, campo, nombre) => { const por = new Map(); for (const q of AV) for (const id of x[q][campo]) { const k = nombre(id); por.set(k, (por.get(k) ?? new Set()).add(q)); }
  return [...por].map(([k, s]) => k + (s.size === 2 ? "" : s.has("woman") ? " (W)" : " (M)")).join(", "); };
const estado = (x, ojo, aprobada) => (aprobada ? aprobada : AV.some((q) => x[q].fallas.length) || ojo ? "ROJA" : "AMARILLA");

// una letra puede tener dos versiones: la de siempre y la nueva de private/i8 (D-I8-16). Cada una lleva su revisión, atada al hash del clip
const nueva = (x) => x.fuente === "clip i8", conEstado = (x) => {
  const v = V.letras.find((y) => y.letra === x.glosa && (nueva(x) ? y.clip_i8 === x.sha256 : !y.clip_i8)), ojo = !!v && (v.woman === 2 || v.man === 2);
  return { k: x.glosa, x, v, ojo, e: estado(x, ojo, deLaPersona("letter", x.glosa, x)) };
};
const letras = M.letras.map(conEstado), nuevas = letras.filter((y) => nueva(y.x)), deSiempre = [...letras.filter((y) => !nueva(y.x)), ...(M.letras_sin_i8 ?? []).map(conEstado)].sort((a, b) => (a.k < b.k ? -1 : 1));
const PAL = { yemas: "forma", yemas_p90: "forma en algunos tramos", dedos: "dedos abiertos o cerrados", palma: "palma", posicion: "lugar", contacto_cara: "contacto con la cara", contacto_manos: "contacto entre manos", en_tronco: "mano dentro del cuerpo", amplitud: "tamaño del recorrido", desfase: "desfase", salto: "salto de la mano o del codo", brazo_de_mas: "brazo que el video no muestra", zona: "otra zona del cuerpo", zona_video: "otra zona que en el video (provisional)", contacto_cuerpo: "contacto con el cuello o el pecho" };
// causa de una palabra ROJA (D-I8-21, punto 5): la primera etapa donde aparece la falla. `ya_falla` trae lo que ya fallaba antes del avatar
const CAUSAS = { referencia: "Referencia", extraccion: "Extracción", solver: "Solver", malla: "Malla o retarget", contacto: "Contacto", ojo: "Solo a ojo", independiente: "Comprobación independiente" }, CONTACTO = ["contacto_cara", "contacto_manos", "contacto_cuerpo", "en_tronco"];
const cortados = new Map(CORTES.clips.map((c) => [c.glosa, c])), malaRef = new Map(REF.palabras.map((r) => [r.glosa, r]));
// clips con la mano ajustada (T11): los que salen de un clip vuelto a extraer, o de otro video de la misma seña, ya no están cortados; los demás heredan el defecto del suyo
// "el de hoy" es el clip que se veía entonces: si ya salía de otro tramo, sigue saliendo de él
const procede = new Map(), ajustada = new Map(LOTES.lotes.flatMap((l) => l.palabras.filter((p) => p.resultado === "activada").map((p) => { const desde = p.desde === "el de hoy" ? procede.get(p.glosa) ?? p.desde : p.desde; procede.set(p.glosa, desde); return [`${p.glosa} ${p.sha256}`, { ...p, desde }]; })));
function causas(x, ref, malos, no60) {
  const c = new Set(ref ? ["referencia"] : []), fallas = new Set(AV.flatMap((q) => x[q].fallas)), en = (k) => x.ya_falla?.[k] ?? [];
  if (fallas.size && (x.woman.medible ?? 1) < 0.5) c.add("extraccion");
  for (const f of fallas) c.add(CONTACTO.includes(f) ? "contacto" : en("landmarks").includes(f) ? "extraccion" : en("contrato").includes(f) ? "solver" : "malla");
  if (!c.size && malos.length) c.add("ojo");
  if (no60) c.add("independiente");
  return Object.keys(CAUSAS).filter((k) => c.has(k));
}
const conEstadoP = (x) => {
  const v = V.palabras.find((y) => y.glosa === x.glosa && (x.i8 ? y.clip_i8 === x.sha256 : !y.clip_i8)), aj = x.i8 && ajustada.get(`${x.glosa} ${x.sha256}`), otro = aj && aj.desde !== "el de hoy", c = cortados.get(x.glosa), corte = otro || (x.i8 && (!aj || c?.resultado === "activado")) ? null : c, r = aj?.desde === "otro video" ? null : malaRef.get(x.glosa), malos = v ? V.orden.filter((_, i) => AV.some((q) => v[q][i] === 2)) : [];
  const nulo = (id) => AV.every((q) => x[q].valores[C.indexOf(id)] === null), nada = Object.keys(PAL).every(nulo);
  const falta = nada ? "nada medible" : [nulo("yemas") && "forma", nulo("amplitud") && "recorrido"].filter(Boolean).join(" y ");
  const no60 = noPasa(x), ind = independientes(x, C, juicio.get(`${x.glosa} ${x.sha256}`)), ref = [r && r.motivo, corte && (corte.resultado === "sin rehacer" ? "clip cortado, sin pausa en 8 s" : corte.resultado === "activado" ? "clip cortado" : "clip cortado; el rehecho empeora otra medida")].filter(Boolean).join("; ");
  return { k: x.id, x, v, malos, nada, falta, ref, no60, ind, causas: causas(x, ref, malos, no60 || ind.length), e: malaRef.get(x.glosa)?.no_sale ? "TITULO" : r ? "DELETREADA" : estado(x, malos.length > 0 || !!ref || !!no60 || ind.length > 0, deLaPersona("sign", x.id, x)) };
};
// como en las letras: lo que se ve, y aparte la versión de antes de las palabras que tienen una nueva (T10)
// `clips`: todo lo medido; `palabras`: lo que el avatar muestra
const clips = M.palabras.map(conEstadoP), palabras = clips.filter((y) => !FUERA.includes(y.e)), deletreadas = clips.filter((y) => y.e === "DELETREADA"), titulos = clips.filter((y) => y.e === "TITULO"), palNuevas = clips.filter((y) => y.x.i8), nuevasVistas = palabras.filter((y) => y.x.i8), palDeSiempre = [...clips.filter((y) => !y.x.i8), ...(M.palabras_sin_i8 ?? []).map(conEstadoP)].sort((a, b) => (a.x.glosa !== b.x.glosa ? (a.x.glosa < b.x.glosa ? -1 : 1) : a.k < b.k ? -1 : 1));

// sin ninguna versión anterior; WHO sí la tiene, pero con otro id: era una plantilla (N06)
const sinAntes = palNuevas.filter((y) => !palDeSiempre.some((z) => z.x.glosa === y.x.glosa));
const fila = (nombre, xs, sin = []) => `| ${nombre} | ${n(xs.length + sin.length)} | 0 | ${ESTADOS.map((e) => { const c = xs.filter((y) => y.e === e).length; return DE_PERSONA.includes(e) && !c ? "—" : n(c); }).join(" | ")} | ${sin.length ? n(sin.length) : "—"} |`;
const cuenta = (f) => palabras.filter(f).length, falla = (y, ...ids) => AV.some((q) => y.x[q].fallas.some((id) => ids.includes(id))), b = M.banco;
const m2 = (q) => { const s = M.palabras.map((x) => x[q].modelo).filter(Boolean); return `${s.filter((m) => m.ok).length} de ${s.length}`; }, m1 = (q) => { const s = M.letras.map((x) => x[q].modelo).filter(Boolean); return `${s.filter((m) => m.ok).length} de ${s.length}`; };
const dosVeces = letras.filter((y) => y.e === "ROJA" && y.ojo).map((y) => y.k), soloBanco = letras.filter((y) => y.e === "ROJA" && !y.ojo).map((y) => y.k);
const QUE = { referencia: "El video no muestra bien la seña: clip cortado, dos personas, otra seña o una conversación", extraccion: "Los landmarks ya fallan, o el video deja ver menos de la mitad de las yemas", solver: "Los landmarks cumplen y la pose calculada no",
  malla: "La pose cumple y el avatar no: proporciones, retarget o piel", contacto: "Una mano no llega a tocar la cara o la otra mano, o se mete en el cuerpo", ojo: "El banco no la detectó; se vio distinta en la lámina", independiente: "Pasaba el banco y falló en alguna señal que el ajuste no persigue (D-I8-57 y D-I8-60)" };
const SENAL = { mediapipe: "MediaPipe lee otra forma", deteccion: "MediaPipe no ve la mano", contactos: "contacto", amplitud: "tamaño del recorrido", temblor: "temblor", imagen: "distinta a ciegas" };
const medLetra = (id) => (M.medidas.letra[id]?.mide ?? id).replace("y índice", "e índice"), limpio = (s) => s.replaceAll("|", "/");

const texto = `| Conjunto | Total | Sin medir | ROJA | AMARILLA | VERDE | VALIDADA | Deletreadas |
|---|---|---|---|---|---|---|---|
${fila("Letras", letras)}
${fila("Palabras", palabras, deletreadas)}

Medido el ${b.generado} en el commit \`${b.commit}\`, con umbrales ${b.umbrales}. Woman \`${b.avatares.woman.sha256.slice(0, 12)}\` · Man \`${b.avatares.man.sha256.slice(0, 12)}\` ·
letras privadas \`${b.letras_privadas_sha256.slice(0, 12)}\`. El hash de cada palabra está en \`fidelidad_medida.json\`.${nuevas.length ? `
La tabla cuenta lo que se ve en esta máquina: ${nuevas.map((y) => y.k).join(" ")} usan la versión nueva de \`private/i8\` (${Object.entries(b.letras_i8.archivos).map(([f, h]) => `\`${f}\` \`${h.slice(0, 12)}\``).join(", ")}). Si se borra
\`private/i8/activos.json\`, vuelven las de antes y sus avisos: ${deSiempre.filter((y) => nuevas.some((z) => z.k === y.k)).map((y) => `${y.k} ${y.e}`).join(", ")}.` : ""}

## Letras

${[dosVeces.length && `- **ROJA y además distinta a ojo (${dosVeces.length}):** ${dosVeces.join(" ")}. Son las primeras que conviene corregir.`,
  soloBanco.length && `- **ROJA solo por el banco (${soloBanco.length}):** ${soloBanco.join(" ")}. Incumplen un rasgo medido, pero a ojo se leyeron como la letra (D-I8-14).`].filter(Boolean).join("\n") || "Ninguna letra de las que se ven queda ROJA. Falta que las revise una persona que domine ASL."}

| Letra | Estado | Qué falla en el banco | A ojo | Justo dentro del límite |
|---|---|---|---|---|
${letras.map((y) => `| ${y.k} | ${y.e} | ${limpio(lista(y.x, "fallas", medLetra)) || "—"} | ${y.v ? `${y.ojo ? "Distinta. " : ""}${limpio(y.v.nota)}` : "sin mirar"} | ${limpio(lista(y.x, "leves", medLetra)) || "—"} |`).join("\n")}

M1 reconoce ${m1("woman")} letras en Woman y ${m1("man")} en Man. No decide el estado.

## Palabras

| Motivo de las ROJA (una palabra puede tener varios) | Palabras |
|---|---|
| Forma de la mano o dedos | ${n(cuenta((y) => falla(y, "yemas", "yemas_p90", "dedos")))} |
| Contacto con la cara perdido | ${n(cuenta((y) => falla(y, "contacto_cara")))} |
| Contacto entre manos perdido | ${n(cuenta((y) => falla(y, "contacto_manos")))} |
| Lugar de la mano | ${n(cuenta((y) => falla(y, "posicion")))} |
| Mano dentro del cuerpo | ${n(cuenta((y) => falla(y, "en_tronco")))} |
| Tamaño del recorrido | ${n(cuenta((y) => falla(y, "amplitud")))} |
| Desfase con el video | ${n(cuenta((y) => falla(y, "desfase")))} |
| Salto de la mano o del codo en un cuadro | ${n(cuenta((y) => falla(y, "salto")))} |
| Brazo levantado que el video no muestra | ${n(cuenta((y) => falla(y, "brazo_de_mas")))} |
| La mano cambia de zona: cara, cuello o pecho | ${n(cuenta((y) => falla(y, "zona")))} |
| Cambia de zona según el video, sin dato de ASL-LEX (provisional) | ${n(cuenta((y) => falla(y, "zona_video")))} |
| Contacto con el cuello o el pecho perdido | ${n(cuenta((y) => falla(y, "contacto_cuerpo")))} |
| El video no sirve de referencia | ${n(cuenta((y) => y.ref))} |
| Comprobación independiente: tamaño del recorrido | ${n(cuenta((y) => y.ind.includes("amplitud")))} |
| Comprobación independiente: temblor | ${n(cuenta((y) => y.ind.includes("temblor")))} |
| Comprobación independiente: se ve distinta a ciegas | ${n(cuenta((y) => y.ind.includes("imagen")))} |
| No pasó la comprobación de 60 AMARILLA al azar (D-I8-57) | ${n(cuenta((y) => y.no60))} |
| Solo a ojo: el banco no la detectó | ${n(cuenta((y) => y.malos.length && !y.ref && !AV.some((q) => y.x[q].fallas.length)))} |

**Causa** (D-I8-21): la primera etapa donde aparece cada falla. Toda palabra ROJA tiene al menos una.

| Causa | Es la primera | Aparece | Qué quiere decir |
|---|---|---|---|
${Object.entries(CAUSAS).map(([k, t]) => [k, t, cuenta((y) => y.causas[0] === k), cuenta((y) => y.causas.includes(k))]).filter(([, , , c]) => c).map(([k, t, a, c]) => `| ${t} | ${n(a)} | ${n(c)} | ${QUE[k]} |`).join("\n")}

${nuevasVistas.length ? `- ${n(nuevasVistas.length)} palabras usan la versión nueva de \`private/i8\` (marcadas "nuevo" en la fuente): ${n(nuevasVistas.filter((y) => y.e === "ROJA").length)} ROJA y ${n(nuevasVistas.filter((y) => y.e === "AMARILLA").length)} AMARILLA. Sin \`activos.json\` vuelven las de antes${sinAntes.length ? `; ${sinAntes.map((y) => y.x.glosa.toUpperCase()).join(", ")} se deletrea${sinAntes.length > 1 ? "n" : ""}` : ""}.
` : ""}- Se miraron a ojo ${V.palabras.length} palabras. En las demás, el estado sale solo del banco, que coincidió con el ojo en 8 de 10 palabras nuevas (D-I8-14). Aparte, en T11 y T12 se abrió la lámina de cada palabra antes de activarla (\`lotes.json\`): ${n(new Set(LOTES.lotes.flatMap((l) => l.palabras.filter((p) => p.resultado === "activada").map((p) => p.glosa))).size)} palabras.
${C60.palabras.length ? `- **De 60 AMARILLA al azar, ${C60.pasan} pasan la comprobación independiente: ${String(C60.porcentaje).replace(".", ",")} %** (IC 95 %: ${C60.ic95.map((v) => String(v).replace(".", ",")).join(" a ")} %). Las que no, son ROJA (\`comprobacion_60.json\`, D-I8-57). Buena parte de esa cifra es error de MediaPipe al leer una mano dibujada, así que ya no decide estados. A todas las AMARILLA se les aplican las otras señales: contactos, recorrido, temblor y la imagen a ciegas (D-I8-60).
` : ""}- **AMARILLA no significa correcta:** ninguna medida automática falló. ${n(cuenta((y) => y.falta && !y.nada))} palabras tienen alguna parte sin medir${palabras.some((y) => y.nada) ? `, y en ${palabras.filter((y) => y.nada).map((y) => y.x.glosa.toUpperCase()).join(" y ")} no se pudo medir nada` : ""}.
- M2 reconoce ${m2("woman")} palabras de su vocabulario en Woman y ${m2("man")} en Man. No decide el estado.

### Se deletrean (${n(deletreadas.length)})

El video no muestra su seña, así que la app no la muestra: la deletrea y avisa de que no hay seña disponible (P-21, D-I8-55).

${deletreadas.map((y) => `- **${limpio(y.x.glosa)}:** ${limpio(y.ref)}${malaRef.get(y.x.glosa).nota ? `. ${limpio(malaRef.get(y.x.glosa).nota)}` : ""}`).join("\n")}

**Fuera de Words (${n(titulos.length)}),** porque son títulos de capítulo de los videos y no palabras: ${titulos.map((y) => limpio(y.x.glosa)).join(", ")}.

### Palabra por palabra

"Forma" es la mediana del error de las yemas; "forma en algunos tramos", su percentil 90. (W) o (M): solo en Woman o solo en Man.

| Palabra | Fuente | Estado | Causa | Qué falla en el banco | A ojo | Sin medir |
|---|---|---|---|---|---|---|
${palabras.map((y) => `| ${limpio(y.x.glosa)} | ${y.x.fuente}${y.x.i8 ? ", nuevo" : ""} | ${y.e} | ${y.causas.map((c) => CAUSAS[c]).join(", ")}${y.ref ? ` (${y.ref})` : ""} | ${[lista(y.x, "fallas", (id) => PAL[id] ?? id), y.no60 && `comprobación independiente: ${y.no60.falla.map((k) => SENAL[k]).join(", ")}`, y.ind.some((k) => !y.no60?.falla.includes(k)) && `señal independiente: ${y.ind.filter((k) => !y.no60?.falla.includes(k)).map((k) => SENAL[k]).join(", ")}`].filter(Boolean).join("; ") || "—"} | ${y.v ? `${y.malos.length ? `Distinta: ${y.malos.join(", ")}. ` : ""}${limpio(y.v.nota)}${y.v.referencia ? ` ${limpio(y.v.referencia)}` : ""}` : ""} | ${y.falta} |`).join("\n")}`;

const [A, Z] = ["<!-- estados:inicio (lo escribe tools/audit/estados.mjs; no editar a mano) -->", "<!-- estados:fin -->"], md = lee(MD), i = md.indexOf(A), j = md.indexOf(Z);
if (i < 0 || j < i) throw new Error(`faltan las marcas de estados en ${MD}`);
const objeto = (xs) => `{\n${xs.map((y) => `    ${JSON.stringify(y.k)}: "${y.e}"`).join(",\n")}\n  }`;

const señas = json("docs/ida_y_vuelta_mano_plantilla.json"), let3 = json("docs/ida_y_vuelta.json");
const avisos = { _fuente: "docs/ida_y_vuelta_mano_plantilla.json (señas) y docs/ida_y_vuelta.json (letras): las que el modelo reconoce en el original y no en el avatar. Lo escribe tools/audit/estados.mjs",
  signs: señas.palabras.filas.filter((r) => r.empeora).map((r) => r.sign_id).sort(), letters: let3.letras.filas.filter((r) => r.empeora).map((r) => r.letra).sort() };

const iC = process.argv.indexOf("--causas");   // solo escribe la causa de cada palabra, para elegir los lotes (T11)
if (iC > 0) { writeFileSync(process.argv[iC + 1], JSON.stringify(clips.map((y) => ({ glosa: y.x.glosa, id: y.k, estado: y.e, causas: y.causas })))); process.exit(0); }
const salidas = { [MD]: `${md.slice(0, i)}${A}\n\n${texto}\n\n${md.slice(j)}`, [UI]: `{\n  "_": ${JSON.stringify(antes._)},\n  "letters": ${objeto(deSiempre)},\n  "letters_i8": ${nuevas.length ? objeto(nuevas) : "{}"},\n  "signs": ${objeto(palDeSiempre)},\n  "signs_i8": ${palNuevas.length ? objeto(palNuevas) : "{}"}\n}\n`, [FL]: `${JSON.stringify(avisos, null, 1)}\n` };
const cambian = Object.keys(salidas).filter((f) => lee(f) !== salidas[f]);
if (process.argv.includes("--mostrar")) { process.stdout.write(salidas[UI]); process.exit(0); }
for (const [t, k] of [["letters", "letra"], ["letters_i8", "letra"], ["signs", "palabra"], ["signs_i8", "palabra"]]) for (const [id, e] of Object.entries(antes[t] ?? {})) if (DE_PERSONA.includes(e) && JSON.parse(salidas[UI])[t][id] !== e) console.log(`ojo: la ${k} ${id} estaba ${e} y deja de estarlo: no hay una aprobación vigente de lo que se midió`);
if (process.argv.includes("--comprobar")) { if (cambian.length) { console.error(`No corresponden a las medidas: ${cambian.join(", ")}. Corre pnpm audit:states`); process.exit(1); } }
else for (const f of cambian) writeFileSync(path.join(R, f), salidas[f]);
for (const [t, xs] of [["letras", letras], ["palabras", palabras]]) console.log(`${t}: ${ESTADOS.map((e) => `${e} ${xs.filter((y) => y.e === e).length}`).join(" · ")}`);
console.log(`deletreadas: ${deletreadas.length} · títulos fuera de Words: ${titulos.length}`);
for (const y of [...letras, ...palabras]) if (y.causas && y.e === "ROJA" && !y.causas.length) throw new Error(`${y.k} está ROJA sin causa`); else if (DE_PERSONA.includes(y.e) && AV.some((q) => y.x[q].fallas.length)) console.log(`ojo: ${y.k} está ${y.e} por una persona, pero el banco le encuentra fallas`);
