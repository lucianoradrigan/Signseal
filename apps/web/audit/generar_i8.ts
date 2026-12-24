/**
 * Escribe las letras nuevas de los avatares activos en `private/i8/` (fuera de git) y el manifiesto con el que la app las elige.
 *
 *   node tools/audit/cargador.mjs generar_i8.ts                    clips_i8.json desde tools/avatars/letras_i8.json y trazo_{J,Z}.json
 *   node tools/audit/cargador.mjs generar_i8.ts activar B,D        además deja activas solo esas letras
 *   node tools/audit/cargador.mjs generar_i8.ts ajustar B,D 1 80   busca otra vez los ángulos (semilla, inicios) y los imprime; no escribe
 *   node tools/audit/cargador.mjs generar_i8.ts trazo               vuelve a ajustar la Z contra el video y escribe trazo_Z.json
 *
 * Volver a las letras de antes es borrar `private/i8/activos.json`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type ClipFile, encodeClip, NB } from "@signseal/asl-core";
import { ajustar, type Forma, pose } from "./ajuste";
import { cargarAvatar, sha256 } from "./avatar";
import { glb, PUBLICO, QUIENES } from "./catalogo";
import { PLANES } from "./letras";
import { ajustarZ } from "./ajuste_trazo";
import { refLetras } from "./referencia";
import { clipTrazo, type ConTrazo, type Trazo } from "./trazo";

const I8 = path.join(PUBLICO, "avatars/private/i8"), CLIPS = "letras/clips_i8.json", TRAZO = (L: ConTrazo) => path.join(I8, `letras/trazo_${L}.json`);
export const FORMAS = (JSON.parse(readFileSync(path.join(PUBLICO, "../../../tools/avatars/letras_i8.json"), "utf8")) as { letters: Record<string, Forma> }).letters;
/** los trazos de J y Z, que no están en git */
export const leerTrazos = () => Object.fromEntries((["J", "Z"] as const).map((L) => [L, JSON.parse(readFileSync(TRAZO(L), "utf8"))])) as Record<ConTrazo, Trazo>;
/** el manifiesto actual: activar letras no quita las palabras (T10) */
const activos = () => { const f = path.join(I8, "activos.json"); return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as object) : {}; };
export function clipsI8(trazos: Record<ConTrazo, Trazo>): ClipFile {
  const clips = Object.fromEntries(Object.entries(FORMAS).map(([L, f]) => [`letter_${L}`, encodeClip([pose(f)])]));
  clips.letter_J = encodeClip(clipTrazo("J", FORMAS.I, trazos.J));
  clips.letter_Z = encodeClip(clipTrazo("Z", FORMAS.Z, trazos.Z));
  return { version: 1, fps: 30, nb: NB, clips };
}
export default async function ([orden, letras = "", semilla = "1", inicios = "80"]: string[]) {
  const lista = letras.split(",").filter(Boolean);
  if (orden === "ajustar") {
    const avs = await Promise.all(QUIENES.map((q) => cargarAvatar(glb(q))));
    for (const L of lista) { const r = ajustar(L, PLANES[L], avs, Number(semilla), Number(inicios)); console.log(L, r.costo.toFixed(2), JSON.stringify(r.forma)); }
    return;
  }
  if (orden === "trazo") {
    const { trazo, costo } = ajustarZ(FORMAS.Z, refLetras()!.Z); writeFileSync(TRAZO("Z"), JSON.stringify(trazo)); console.log(`trazo_Z.json: costo ${costo.toFixed(2)}`);
    return;
  }
  const lib = clipsI8(leerTrazos()), f = path.join(I8, CLIPS);
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(lib));
  console.log(`${CLIPS} ${sha256(f)}: ${Object.keys(lib.clips).map((k) => k.slice(7)).sort().join(" ")}`);
  if (orden === "activar") {
    const faltan = lista.filter((L) => !lib.clips[`letter_${L}`]); if (faltan.length) throw new Error(`sin versión nueva: ${faltan.join(", ")}`);
    writeFileSync(path.join(I8, "activos.json"), `${JSON.stringify({ version: 1, ...activos(), letras: Object.fromEntries(lista.map((L) => [L, CLIPS])) }, null, 1)}\n`);
    console.log(`activas: ${lista.join(" ")}`);
  }
}
