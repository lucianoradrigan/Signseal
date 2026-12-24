/**
 * Escribe las letras nuevas de los avatares activos en `private/i8/` (fuera de git) y el manifiesto con el que la app las elige.
 *
 *   node tools/audit/cargador.mjs generar_i8.ts                    clips_i8.json desde tools/avatars/letras_i8.json y trazo_J.json
 *   node tools/audit/cargador.mjs generar_i8.ts activar B,D        además deja activas solo esas letras
 *   node tools/audit/cargador.mjs generar_i8.ts ajustar B,D 1 80   busca otra vez los ángulos (semilla, inicios) y los imprime; no escribe
 *
 * Volver a las letras de antes es borrar `private/i8/activos.json`.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type ClipFile, encodeClip, NB } from "@signseal/asl-core";
import { ajustar, type Forma, pose } from "./ajuste";
import { cargarAvatar, sha256 } from "./avatar";
import { glb, PUBLICO, QUIENES } from "./catalogo";
import { PLANES } from "./letras";
import { clipJ, type Trazo } from "./trazo";

const I8 = path.join(PUBLICO, "avatars/private/i8"), CLIPS = "letras/clips_i8.json";
export const FORMAS = (JSON.parse(readFileSync(path.join(PUBLICO, "../../../tools/avatars/letras_i8.json"), "utf8")) as { letters: Record<string, Forma> }).letters;
export function clipsI8(trazo: Trazo): ClipFile {
  const clips = Object.fromEntries(Object.entries(FORMAS).map(([L, f]) => [`letter_${L}`, encodeClip([pose(f)])]));
  clips.letter_J = encodeClip(clipJ(FORMAS.I, trazo));
  return { version: 1, fps: 30, nb: NB, clips };
}
export default async function ([orden, letras = "", semilla = "1", inicios = "80"]: string[]) {
  const lista = letras.split(",").filter(Boolean);
  if (orden === "ajustar") {
    const avs = await Promise.all(QUIENES.map((q) => cargarAvatar(glb(q))));
    for (const L of lista) { const r = ajustar(L, PLANES[L], avs, Number(semilla), Number(inicios)); console.log(L, r.costo.toFixed(2), JSON.stringify(r.forma)); }
    return;
  }
  const lib = clipsI8(JSON.parse(readFileSync(path.join(I8, "letras/trazo_J.json"), "utf8")) as Trazo), f = path.join(I8, CLIPS);
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(lib));
  console.log(`${CLIPS} ${sha256(f)}: ${Object.keys(lib.clips).map((k) => k.slice(7)).sort().join(" ")}`);
  if (orden === "activar") {
    const faltan = lista.filter((L) => !lib.clips[`letter_${L}`]); if (faltan.length) throw new Error(`sin versión nueva: ${faltan.join(", ")}`);
    writeFileSync(path.join(I8, "activos.json"), `${JSON.stringify({ version: 1, letras: Object.fromEntries(lista.map((L) => [L, CLIPS])) }, null, 1)}\n`);
    console.log(`activas: ${lista.join(" ")}`);
  }
}
