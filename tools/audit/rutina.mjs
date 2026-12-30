#!/usr/bin/env node
// Rutina de revisión: cada palabra contra su video de referencia (D-DIC-02). La guía está en docs/audit/10_RUTINA_VIDEOS.md
//   pnpm audit:videos                                qué está al día, qué falta y qué cambió desde que se miró
//   pnpm audit:videos siguiente [12]                 prepara las láminas del próximo grupo; con --palabras eat,water, esas
//   pnpm audit:videos anotar <carpeta> <juicios.json>   guarda lo mirado: { "eat": { "forma": 0, "palma": 0, "lugar": 0, "movimiento": 1, "contacto": 0, "nota": "…" } }
//   pnpm audit:videos lista [mal|menor|bien]         las revisadas con ese resultado, con su nota
// 0 igual, 1 diferencia menor, 2 mal. Una revisión vale mientras no cambien el clip, sus ajustes ni los avatares. No activa ni aprueba nada: VERDE y VALIDADA son de una persona.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
const AQUI = import.meta.dirname, R = path.resolve(AQUI, "../.."), OUT = process.env.SIGNSEAL_RUTINA_OUT ?? path.join(AQUI, "out/rutina"), REG = path.join(R, "docs/audit/revision_videos.json"), correr = promisify(execFile);
const json = (f, si) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : si), sale = (m) => { console.error(m); process.exit(1); };
export const ASPECTOS = ["forma", "palma", "lugar", "movimiento", "contacto"];
/** medidas del banco que hablan de cada aspecto: se comparan con lo mirado, después de mirar */
const MIDE = { forma: ["yemas", "yemas_p90", "dedos"], palma: ["palma"], lugar: ["posicion", "zona", "zona_video", "en_tronco"], movimiento: ["amplitud", "desfase", "salto", "velocidad", "temblor", "brazo_de_mas"], contacto: ["contacto_cara", "contacto_manos", "contacto_cuerpo"] };
/** resultado de una palabra: el peor de sus aspectos */
export const peor = (j) => Math.max(...ASPECTOS.map((a) => j[a]));
/** por qué un juicio no se puede guardar, o null */
export const falta = (j) => { const m = ASPECTOS.filter((a) => ![0, 1, 2].includes(j?.[a])); return m.length ? `falta ${m.join(", ")} (0, 1 o 2)` : peor(j) > 0 && !j.nota?.trim() ? "falta la nota: qué se ve distinto" : null; };
/** orden: lo que cambió desde que se miró, lo que en la primera revisión se vio distinto, el resto de las ROJA y las demás; dentro de cada grupo, por nombre */
export function cola(hoy, registro, primera = {}, estado = {}) {
  const g = (p) => (registro[p] ? 0 : primera[p] === 2 ? 1 : estado[p] === "ROJA" ? 2 : 3);
  return Object.keys(hoy).filter((p) => registro[p]?.huella !== hoy[p].huella).sort((a, b) => g(a) - g(b) || (a < b ? -1 : 1));
}
async function ahora() {
  mkdirSync(OUT, { recursive: true }); const f = path.join(OUT, "huellas.json"); await correr("node", [path.join(AQUI, "cargador.mjs"), "rutina.ts", f], { maxBuffer: 1 << 26 });
  const x = json(f), F = json(path.join(R, "apps/web/src/lib/fidelity.json")), estado = {};
  for (const p of Object.keys(x.palabras)) { estado[p] = F.signs_i8?.[`LP:${p}`] ?? F.signs[`LP:${p}`]; if (["DELETREADA", "TITULO"].includes(estado[p])) delete x.palabras[p]; }   // no se muestran como seña
  return { ...x, estado };
}
async function main([orden = "estado", ...args]) {
  const reg = json(REG, { palabras: {}, primera: {} }), guardar = () => { const linea = (o) => Object.keys(o).sort().map((k) => ` ${JSON.stringify(k)}: ${JSON.stringify(o[k])}`).join(",\n"); writeFileSync(REG, `{\n"_": ${JSON.stringify("Revisión de cada palabra contra su video (D-DIC-02). La escribe tools/audit/rutina.mjs. 0 igual, 1 diferencia menor, 2 mal. La hace Claude, sin dominio de ASL: no es una validación. `primera`: la mirada del 2026-12-28, solo imagen fija; solo sirve para ordenar la cola")},\n"palabras": {\n${linea(reg.palabras)}\n},\n"primera": {\n${linea(reg.primera)}\n}\n}\n`); };
  if (orden === "estado") {
    const h = await ahora(), C = cola(h.palabras, reg.palabras, reg.primera, h.estado), dia = Object.keys(h.palabras).filter((p) => !C.includes(p)), n = (k) => dia.filter((p) => peor(reg.palabras[p]) === k).length, cambio = C.filter((p) => reg.palabras[p]);
    console.log(`${dia.length} de ${Object.keys(h.palabras).length} palabras revisadas y al día: ${n(0)} bien, ${n(1)} con diferencias menores, ${n(2)} mal`);
    for (const a of ASPECTOS) console.log(`  ${a}: ${dia.filter((p) => reg.palabras[p][a] === 2).length} mal, ${dia.filter((p) => reg.palabras[p][a] === 1).length} menores`);
    if (cambio.length) console.log(`cambiaron desde que se miraron: ${cambio.join(", ")}`); const otro = dia.filter((p) => reg.palabras[p].motor !== h.motor).length; if (otro) console.log(`${otro} se miraron con otra versión del reproductor: no se vuelven a pedir, pero conviene mirar algunas`);
    console.log(`faltan ${C.length}; siguen: ${C.slice(0, 12).join(", ")}`);
  } else if (orden === "siguiente") {
    const h = await ahora(), i = args.indexOf("--palabras"), L = i >= 0 ? args[i + 1].split(",") : cola(h.palabras, reg.palabras, reg.primera, h.estado).slice(0, Number(args[0]) || 12), mal = L.filter((p) => !h.palabras[p]); if (mal.length) sale(`no se muestran como seña o no tienen video: ${mal.join(", ")}`); if (!L.length) return console.log("no falta ninguna");
    let k = 1; const fecha = new Date().toISOString().slice(0, 10); while (existsSync(path.join(OUT, `${fecha}_${k}`))) k++; const d = path.join(OUT, `${fecha}_${k}`); mkdirSync(d); const P = Math.min(3, L.length);
    writeFileSync(path.join(d, "pedido.json"), JSON.stringify(L.map((p) => ({ nombre: p.toUpperCase(), glosa: p, vista: h.palabras[p].dosManos ? "manos" : "mano" })))); writeFileSync(path.join(d, "grupo.json"), JSON.stringify({ motor: h.motor, huellas: Object.fromEntries(L.map((p) => [p, h.palabras[p].huella])) }));
    await Promise.all(Array.from({ length: P }, (_, n) => correr("node", [path.join(AQUI, "cargador.mjs"), "mirar.ts", path.join(d, "pedido.json"), path.join(d, "tomas"), String(n), String(P)], { maxBuffer: 1 << 26 })));
    await correr("/home/seven/asl/.venv/bin/python", [path.join(AQUI, "mirar.py"), path.join(d, "tomas")]);
    console.log(`${L.length} palabras: ${L.join(", ")}\nMirar ${d}/tomas/hoja_*.jpg y guardar con: pnpm audit:videos anotar ${d} <juicios.json>`);
  } else if (orden === "anotar") {
    const [d, f] = args; if (!d || !f) sale("uso: anotar <carpeta> <juicios.json>"); const g = json(path.join(d, "grupo.json")), J = json(f), mal = Object.entries(J).map(([p, j]) => [p, g.huellas[p] ? falta(j) : "no está en este grupo"]).filter(([, m]) => m); if (mal.length) sale(mal.map(([p, m]) => `✗ ${p}: ${m}`).join("\n"));
    const h = await ahora(), M = new Map(json(path.join(R, "docs/audit/fidelidad_medida.json")).palabras.map((p) => [p.glosa, p]));
    for (const [p, j] of Object.entries(J)) {
      if (h.palabras[p]?.huella !== g.huellas[p]) { console.log(`✗ ${p}: cambió después de hacer la lámina; hay que volver a mirarla`); continue; }
      reg.palabras[p] = { ...Object.fromEntries(ASPECTOS.map((a) => [a, j[a]])), ...(j.nota ? { nota: j.nota } : {}), fecha: new Date().toISOString().slice(0, 10), huella: g.huellas[p], motor: g.motor };
      const m = M.get(p), F = m ? [...new Set([...m.woman.fallas, ...m.man.fallas])] : [], duda = ASPECTOS.filter((a) => (j[a] === 0 && F.some((x) => MIDE[a].includes(x))) || (j[a] === 2 && !F.some((x) => MIDE[a].includes(x))));
      console.log(`${["✓", "~", "✗"][peor(j)]} ${p}${duda.length ? ` | la medida y la vista no coinciden en ${duda.join(", ")}${F.length ? ` (falla ${F.join(", ")})` : " (no falla nada)"}` : ""}`);
    }
    guardar(); const faltan = Object.keys(g.huellas).filter((p) => !J[p]); if (faltan.length) console.log(`sin anotar: ${faltan.join(", ")}`);
  } else if (orden === "lista") {
    const k = { bien: 0, menor: 1, mal: 2 }[args[0] ?? "mal"]; for (const [p, j] of Object.entries(reg.palabras)) if (peor(j) === k) console.log(`${p}: ${ASPECTOS.filter((a) => j[a]).map((a) => `${a} ${j[a]}`).join(", ")}${j.nota ? ` — ${j.nota}` : ""}`);
  } else sale(readFileSync(import.meta.filename, "utf8").split("\n").slice(1, 7).map((l) => l.slice(3)).join("\n"));
}
if (process.argv[1] === import.meta.filename) await main(process.argv.slice(2).filter((x) => x !== "--"));
