/**
 * Lo que la app muestra en esta máquina, resuelto con el código de la app: las mismas reglas de palabras visibles, los mismos
 * archivos y las mismas poses. Aquí solo se cambia `fetch` por lecturas del disco.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { nFrames, type RigPose, TEMPLATE_ASPECT } from "@signseal/asl-core";
import { armadaPlan, type BaseHandPlan } from "@/avatar/baseHand";
import { type AlphaEntry, letterClip, signClip } from "@/lib/clips";
import { loadLifeprint, type LpEntry, withLifeprint } from "@/lib/lifeprint";
import { ASL_MODELS, buildPoses, clipKey, type ClipLib, effectiveClips, hasCleanClip, isI8, loadClipLib, type PlayerClip } from "@/lib/playerPoses";
import { decodeF16, type Sign } from "@/lib/signs";
import { DATOS, type Referencia, refPalabra, refPlantilla } from "./referencia";

const PKG = "modelos-v1.0.1";
export const WEB = process.env.SIGNSEAL_WEB ?? process.cwd();
export const PUBLICO = path.join(WEB, "public");
export const RELEASE = process.env.SIGNSEAL_MODELS_DIR ?? path.join(DATOS, "release", PKG);
export type Quien = keyof typeof ASL_MODELS;
export const QUIENES = Object.keys(ASL_MODELS) as Quien[];
export const glb = (q: Quien) => path.join(PUBLICO, ASL_MODELS[q]);
export const hayPrivados = () => [glb("woman"), glb("man"), path.join(PUBLICO, "avatars/private/letras/clips.json")].every(existsSync);

/** `/artifacts/modelos-v1.0.1/…` sale de la release; el resto, de public/; la API no responde (vale el paquete) */
function leerUrl(u: string): Response {
  const r = u.split("?")[0], f = r.startsWith(`/artifacts/${PKG}/`) ? path.join(RELEASE, r.slice(`/artifacts/${PKG}/`.length)) : r.startsWith("/avatars/") ? path.join(PUBLICO, decodeURIComponent(r)) : null;
  if (!f || !existsSync(f)) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(readFileSync(f)), { headers: { "content-type": f.endsWith(".json") ? "application/json" : "application/octet-stream" } });
}
const datos = <T,>(n: string) => JSON.parse(readFileSync(path.join(RELEASE, "datos", n), "utf8")) as T;

export interface Catalogo { lib: ClipLib; alpha: AlphaEntry[]; signs: Sign[]; byId: Map<string, LpEntry> }
export async function cargarCatalogo(): Promise<Catalogo> {
  globalThis.fetch = (async (u: string) => leerUrl(String(u))) as typeof fetch;
  const lib = await loadClipLib();
  if (!lib) throw new Error("falta public/avatars/clips.json");
  const { all, byId } = withLifeprint(datos<{ senas: Sign[] }>("lexico.json").senas, await loadLifeprint());
  return { lib, alpha: datos<AlphaEntry[]>("alfabeto.json"), signs: all, byId };
}

/** el mismo catálogo con las letras que se veían antes de I8: lo que devuelve la app sin `private/i8/activos.json` (i8.test.ts) */
export const antesDeI8 = (cat: Catalogo): Catalogo => ({ ...cat, lib: { ...cat.lib, i8: [], clips: { ...cat.lib.clips, ...(JSON.parse(readFileSync(path.join(PUBLICO, "avatars/private/letras/clips.json"), "utf8")) as ClipLib).clips } } });

/** una seña lista para medir: sus poses, tal como las recibe el avatar */
export interface Animacion { id: string; /** id del diccionario, el que conoce M2 (el del clip es LP:… si es de video) */ sign?: string; glosa: string; fuente: string; sha256: string; clip: PlayerClip; poses: RigPose[]; /** cuadros de cada extremo mezclados con el reposo */ mezcla: number;
  /** señas armadas (TOUCH): el reproductor coloca las dos manos después de las poses */ base: BaseHandPlan | null }
const corto = (d: string | NodeJS.ArrayBufferView) => createHash("sha256").update(d).digest("hex").slice(0, 12);

function animar(cat: Catalogo, c: PlayerClip) {
  const clips = effectiveClips([c], cat.lib), poses = buildPoses(clips, cat.lib);
  const limpio = hasCleanClip(cat.lib, c) && cat.lib.clips[clipKey(c)].n > 1;
  return { clip: clips[0], poses, mezcla: limpio || c.kind === "letter" ? 0 : Math.min(7, Math.floor(poses.length / 4)), base: c.kind === "sign" ? armadaPlan(c.label, poses) : null };
}
export function letra(cat: Catalogo, L: string): Animacion {
  const c = letterClip(L, cat.alpha, 60), k = cat.lib.clips[clipKey(c)];
  return { id: `letter_${L}`, glosa: L, fuente: isI8(cat.lib, c) ? "clip i8" : k ? "clip" : "asl-hg", sha256: corto(JSON.stringify(k ?? c.hand)), ...animar(cat, c) };
}
export const buscar = (cat: Catalogo, q: string) => {
  const n = q.toLowerCase().replace(/_/g, " ");
  return cat.signs.find((s) => s.sign_id === q) ?? cat.signs.find((s) => s.glosa.toLowerCase().replace(/_/g, " ") === n) ?? cat.signs.find((s) => s.variantes_de_glosa.some((v) => v.toLowerCase().replace(/_/g, " ") === n));
};
/** `cambiar`: para introducir un error en los landmarks antes del solver */
export async function palabra(cat: Catalogo, s: Sign, cambiar?: (f: Float32Array) => Float32Array): Promise<Animacion & { ref: Referencia | null }> {
  const lp = cat.byId.get(s.sign_id), c = await signClip(s, lp, PKG);
  const crudo = lp ? readFileSync(path.join(PUBLICO, "avatars/private", lp.file)) : readFileSync(path.join(RELEASE, "datos", s.plantilla!));
  const ref = lp ? refPalabra(lp) : refPlantilla(decodeF16(new Uint8Array(crudo).buffer), TEMPLATE_ASPECT);
  return { id: c.id!, sign: s.sign_id, glosa: s.glosa, fuente: lp?.fuente ?? "plantilla", sha256: corto(crudo), ...animar(cat, cambiar ? { ...c, frames: cambiar(c.frames) as typeof c.frames } : c), ref };
}
/** cuadro de la referencia (con decimales) que corresponde al cuadro `i` de la pantalla */
export function reloj(a: Animacion, ref: Referencia): (i: number) => number {
  const T = ref.cuadros.length, n = a.poses.length;
  if (n === T) return (i) => i;
  return a.mezcla ? (i) => (i * ref.fps) / 30 : (i) => (i * (T - 1)) / (n - 1);
}
export { nFrames };
