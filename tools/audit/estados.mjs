#!/usr/bin/env node
// Asigna el estado inicial de cada letra y palabra visible (D-I8-12, punto 5) y los avisos que lee la interfaz.
//   pnpm audit:states                 escribe FIDELIDAD.md (entre las marcas), fidelity.json y avatarFlags.json
//   pnpm audit:states --comprobar     no escribe; termina con error si alguno no corresponde a las medidas (lo usa fidelity.test.ts)
// Entradas: docs/audit/{fidelidad_medida,revision_visual}.json y docs/ida_y_vuelta{,_mano_plantilla}.json.
// Nunca asigna VERDE ni VALIDADA: solo conserva las que una persona haya puesto en fidelity.json.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const R = path.resolve(import.meta.dirname, "../.."), lee = (f) => readFileSync(path.join(R, f), "utf8"), json = (f) => JSON.parse(lee(f));
const M = json("docs/audit/fidelidad_medida.json"), V = json("docs/audit/revision_visual.json"), UI = "apps/web/src/lib/fidelity.json", FL = "apps/web/src/lib/avatarFlags.json", MD = "docs/audit/FIDELIDAD.md";
const antes = json(UI), C = M.columnas_de_valores_en_palabras, AV = ["woman", "man"], DE_PERSONA = ["VERDE", "VALIDADA"], ESTADOS = ["ROJA", "AMARILLA", ...DE_PERSONA];
const n = (x) => String(x).replace(/\B(?=(\d{3})+$)/g, " ");

/** ids con el nombre que se lee en la tabla; (W) o (M) si solo pasa en un avatar */
const lista = (x, campo, nombre) => { const por = new Map(); for (const q of AV) for (const id of x[q][campo]) { const k = nombre(id); por.set(k, (por.get(k) ?? new Set()).add(q)); }
  return [...por].map(([k, s]) => k + (s.size === 2 ? "" : s.has("woman") ? " (W)" : " (M)")).join(", "); };
const estado = (x, ojo, previo) => (DE_PERSONA.includes(previo) ? previo : AV.some((q) => x[q].fallas.length) || ojo ? "ROJA" : "AMARILLA");

// una letra puede tener dos versiones: la de siempre y la nueva de private/i8 (D-I8-16). Cada una lleva su revisión, atada al hash del clip
const nueva = (x) => x.fuente === "clip i8", conEstado = (x) => {
  const v = V.letras.find((y) => y.letra === x.glosa && (nueva(x) ? y.clip_i8 === x.sha256 : !y.clip_i8)), ojo = !!v && (v.woman === 2 || v.man === 2);
  return { k: x.glosa, x, v, ojo, e: estado(x, ojo, nueva(x) ? antes.letters_i8?.[x.glosa] : antes.letters[x.glosa]) };
};
const letras = M.letras.map(conEstado), nuevas = letras.filter((y) => nueva(y.x)), deSiempre = [...letras.filter((y) => !nueva(y.x)), ...(M.letras_sin_i8 ?? []).map(conEstado)].sort((a, b) => (a.k < b.k ? -1 : 1));
const PAL = { yemas: "forma", yemas_p90: "forma en algunos tramos", dedos: "dedos abiertos o cerrados", palma: "palma", posicion: "lugar", contacto_cara: "contacto con la cara", contacto_manos: "contacto entre manos", en_tronco: "mano dentro del cuerpo", amplitud: "tamaño del recorrido", desfase: "desfase" };
const palabras = M.palabras.map((x) => {
  const v = V.palabras.find((y) => y.glosa === x.glosa), malos = v ? V.orden.filter((_, i) => AV.some((q) => v[q][i] === 2)) : [];
  const nulo = (id) => AV.every((q) => x[q].valores[C.indexOf(id)] === null), nada = Object.keys(PAL).every(nulo);
  const falta = nada ? "nada medible" : [nulo("yemas") && "forma", nulo("amplitud") && "recorrido"].filter(Boolean).join(" y ");
  return { k: x.id, x, v, malos, nada, falta, e: estado(x, malos.length > 0, antes.signs[x.id]) };
});

const fila = (nombre, xs) => `| ${nombre} | ${n(xs.length)} | 0 | ${ESTADOS.map((e) => { const c = xs.filter((y) => y.e === e).length; return DE_PERSONA.includes(e) && !c ? "—" : n(c); }).join(" | ")} |`;
const cuenta = (f) => palabras.filter(f).length, falla = (y, ...ids) => AV.some((q) => y.x[q].fallas.some((id) => ids.includes(id))), b = M.banco;
const m2 = (q) => { const s = M.palabras.map((x) => x[q].modelo).filter(Boolean); return `${s.filter((m) => m.ok).length} de ${s.length}`; }, m1 = (q) => { const s = M.letras.map((x) => x[q].modelo).filter(Boolean); return `${s.filter((m) => m.ok).length} de ${s.length}`; };
const dosVeces = letras.filter((y) => y.e === "ROJA" && y.ojo).map((y) => y.k), soloBanco = letras.filter((y) => y.e === "ROJA" && !y.ojo).map((y) => y.k);
const medLetra = (id) => (M.medidas.letra[id]?.mide ?? id).replace("y índice", "e índice"), limpio = (s) => s.replaceAll("|", "/");

const texto = `| Conjunto | Total | Sin medir | ROJA | AMARILLA | VERDE | VALIDADA |
|---|---|---|---|---|---|---|
${fila("Letras", letras)}
${fila("Palabras", palabras)}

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
| Solo a ojo: el banco no la detectó | ${n(cuenta((y) => y.malos.length && !AV.some((q) => y.x[q].fallas.length)))} |

- Se miraron a ojo ${V.palabras.length} palabras. En las demás, el estado sale solo del banco, que coincidió con el ojo en 8 de 10 palabras nuevas (D-I8-14).
- **AMARILLA no significa correcta:** ninguna medida automática falló. ${n(cuenta((y) => y.falta && !y.nada))} palabras tienen alguna parte sin medir, y en ${palabras.filter((y) => y.nada).map((y) => y.x.glosa.toUpperCase()).join(" y ")} no se pudo medir nada.
- M2 reconoce ${m2("woman")} palabras de su vocabulario en Woman y ${m2("man")} en Man. No decide el estado.

"Forma" es la mediana del error de las yemas; "forma en algunos tramos", su percentil 90. (W) o (M): solo en Woman o solo en Man.

| Palabra | Fuente | Estado | Qué falla en el banco | A ojo | Sin medir |
|---|---|---|---|---|---|
${palabras.map((y) => `| ${limpio(y.x.glosa)} | ${y.x.fuente} | ${y.e} | ${lista(y.x, "fallas", (id) => PAL[id] ?? id) || "—"} | ${y.v ? `${y.malos.length ? `Distinta: ${y.malos.join(", ")}. ` : ""}${limpio(y.v.nota)}${y.v.referencia ? ` ${limpio(y.v.referencia)}` : ""}` : ""} | ${y.falta} |`).join("\n")}`;

const [A, Z] = ["<!-- estados:inicio (lo escribe tools/audit/estados.mjs; no editar a mano) -->", "<!-- estados:fin -->"], md = lee(MD), i = md.indexOf(A), j = md.indexOf(Z);
if (i < 0 || j < i) throw new Error(`faltan las marcas de estados en ${MD}`);
const objeto = (xs) => `{\n${xs.map((y) => `    ${JSON.stringify(y.k)}: "${y.e}"`).join(",\n")}\n  }`;

const señas = json("docs/ida_y_vuelta_mano_plantilla.json"), let3 = json("docs/ida_y_vuelta.json");
const avisos = { _fuente: "docs/ida_y_vuelta_mano_plantilla.json (señas) y docs/ida_y_vuelta.json (letras): las que el modelo reconoce en el original y no en el avatar. Lo escribe tools/audit/estados.mjs",
  signs: señas.palabras.filas.filter((r) => r.empeora).map((r) => r.sign_id).sort(), letters: let3.letras.filas.filter((r) => r.empeora).map((r) => r.letra).sort() };

const salidas = { [MD]: `${md.slice(0, i)}${A}\n\n${texto}\n\n${md.slice(j)}`, [UI]: `{\n  "_": ${JSON.stringify(antes._)},\n  "letters": ${objeto(deSiempre)},\n  "letters_i8": ${nuevas.length ? objeto(nuevas) : "{}"},\n  "signs": ${objeto(palabras)}\n}\n`, [FL]: `${JSON.stringify(avisos, null, 1)}\n` };
const cambian = Object.keys(salidas).filter((f) => lee(f) !== salidas[f]);
if (process.argv.includes("--comprobar")) { if (cambian.length) { console.error(`No corresponden a las medidas: ${cambian.join(", ")}. Corre pnpm audit:states`); process.exit(1); } }
else for (const f of cambian) writeFileSync(path.join(R, f), salidas[f]);
for (const [t, xs] of [["letras", letras], ["palabras", palabras]]) console.log(`${t}: ${ESTADOS.map((e) => `${e} ${xs.filter((y) => y.e === e).length}`).join(" · ")}`);
for (const y of [...letras, ...palabras]) if (DE_PERSONA.includes(y.e) && AV.some((q) => y.x[q].fallas.length)) console.log(`ojo: ${y.k} está ${y.e} por una persona, pero el banco le encuentra fallas`);
