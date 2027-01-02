/**
 * Lo que la app muestra en esta máquina, resuelto con el código de la app: las mismas reglas de palabras visibles, los mismos
 * archivos y las mismas poses. Aquí solo se cambia `fetch` por lecturas del disco.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { type HandLib, nFrames, type RigPose, TEMPLATE_ASPECT, VIDEO_STEPS, type WordSpec } from "@signseal/asl-core";
import { armadaPlan, type BaseHandPlan } from "@/avatar/baseHand";
import { type AlphaEntry, atPlayerSpeed, letterClip, signClip } from "@/lib/clips";
import { loadLifeprint, LP_PREFIX, type LpEntry, withLifeprint } from "@/lib/lifeprint";
import { ASL_ACTIVE, ASL_ARMS, ASL_MODELS, ASL_PREVIOUS, ASL_REALISM, ASL_SLEEVES, buildPoses, clipKey, type ClipLib, effectiveClips, hasCleanClip, isI8, loadClipLib, type PlayerClip } from "@/lib/playerPoses";
import { decodeF16, type Sign } from "@/lib/signs";
import { DATOS, type Entrada, original, type Referencia, refPalabra, refPlantilla } from "./referencia";

const PKG = "modelos-v1.0.1";
export const WEB = process.env.SIGNSEAL_WEB ?? process.cwd();
export const PUBLICO = path.join(WEB, "public");
export const RELEASE = process.env.SIGNSEAL_MODELS_DIR ?? path.join(DATOS, "release", PKG);
/** Qué avatares mide y dibuja el banco, sin cambiar los que usa la app: los activos (D-I8-92), o los que pida SIGNSEAL_AVATARES: `antes` (anteriores a D-I8-69), `i8` (T16), `r2`, `r3`, `r4`. La misma lista, en tools/audit/avatares.mjs */
const PARES = { antes: ASL_PREVIOUS, i8: { ...ASL_MODELS }, r2: ASL_REALISM, r3: ASL_ARMS, r4: ASL_SLEEVES, r4b: ASL_ACTIVE };
export const CUALES = (process.env.SIGNSEAL_AVATARES || "r4b") as keyof typeof PARES;
if (!PARES[CUALES]) throw new Error(`SIGNSEAL_AVATARES=${CUALES}: no existen esos avatares`);
Object.assign(ASL_MODELS, PARES[CUALES]);
export const ANTERIORES = CUALES === "antes";
/** desde los `_r2`, el paso entre señas es suave (D-I8-72) */
export const SUAVE = CUALES !== "antes" && CUALES !== "i8";
export type Quien = keyof typeof ASL_MODELS;
export const QUIENES = Object.keys(ASL_MODELS) as Quien[];
export const glb = (q: Quien) => path.join(PUBLICO, ASL_MODELS[q]);
export const hayPrivados = () => [glb("woman"), glb("man"), path.join(PUBLICO, "avatars/private/letras/clips.json")].every(existsSync);

/** `/artifacts/modelos-v1.0.1/…` sale de la release; el resto, de public/; la API no responde (vale el paquete) */
let sinManifiesto = false;
function leerUrl(u: string): Response {
  const r = u.split("?")[0], activos = r === "/avatars/private/i8/activos.json", f = activos && sinManifiesto ? null : activos && process.env.SIGNSEAL_ACTIVOS ? process.env.SIGNSEAL_ACTIVOS : r.startsWith(`/artifacts/${PKG}/`) ? path.join(RELEASE, r.slice(`/artifacts/${PKG}/`.length)) : r.startsWith("/avatars/") ? path.join(PUBLICO, decodeURIComponent(r)) : null;
  if (!f || !existsSync(f)) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(readFileSync(f)), { headers: { "content-type": f.endsWith(".json") ? "application/json" : "application/octet-stream" } });
}
const datos = <T,>(n: string) => JSON.parse(readFileSync(path.join(RELEASE, "datos", n), "utf8")) as T;

export interface Catalogo { lib: ClipLib; alpha: AlphaEntry[]; signs: Sign[]; byId: Map<string, LpEntry> }
const vocabulario = async () => withLifeprint(datos<{ senas: Sign[] }>("lexico.json").senas, await loadLifeprint(), () => null);   // también los clips que la app ya no muestra (P-21)
/** SIGNSEAL_CAMINO=filtro,contacto,formas,suave,profundidad,cara (o `hoy`): mide con otros pasos que los de la app, sin cambiarla (T10, D-I8-21) */
function camino(lib: ClipLib) {
  const p = process.env.SIGNSEAL_CAMINO?.split(","); if (!p) return;
  Object.assign(VIDEO_STEPS, { filter: p.includes("filtro"), contact: p.includes("contacto"), shapes: p.includes("formas"), soft: p.includes("suave"), depth: p.includes("profundidad"), face: p.includes("cara") });
  if (!VIDEO_STEPS.shapes) return;
  const A = path.join(WEB, "../../tools/avatars"), H = JSON.parse(readFileSync(path.join(A, "handshapes.json"), "utf8")) as HandLib;
  lib.shapes = Object.fromEntries(Object.values(JSON.parse(readFileSync(path.join(A, "manos_por_palabra.json"), "utf8")) as Record<string, WordSpec & { gloss?: string }>).filter((e) => e.gloss).map((e) => [LP_PREFIX + e.gloss, e.dom.map((s) => (H.shapes[s] ?? H.letters[s]).shape)]));
}
export async function cargarCatalogo(): Promise<Catalogo> {
  globalThis.fetch = (async (u: string) => leerUrl(String(u))) as typeof fetch;
  const lib = await loadClipLib();
  if (!lib) throw new Error("falta public/avatars/clips.json");
  camino(lib);
  const { all, byId } = await vocabulario();
  return { lib, alpha: datos<AlphaEntry[]>("alfabeto.json"), signs: all, byId };
}

/** el mismo catálogo con las letras y las palabras que se veían antes de I8: lo que devuelve la app sin `private/i8/activos.json` (i8.test.ts) */
export async function antesDeI8(cat: Catalogo): Promise<Catalogo> {
  sinManifiesto = true;
  try {
    const { all, byId } = await vocabulario();
    return { ...cat, signs: all, byId, lib: { ...cat.lib, i8: [], clips: { ...cat.lib.clips, ...(JSON.parse(readFileSync(path.join(PUBLICO, "avatars/private/letras/clips.json"), "utf8")) as ClipLib).clips } } };
  } finally { sinManifiesto = false; }
}

/** una seña lista para medir: sus poses, tal como las recibe el avatar */
export interface Animacion { id: string; /** id del diccionario, el que conoce M2 (el del clip es LP:… si es de video) */ sign?: string; glosa: string; fuente: string; /** palabra en su versión nueva (T10) */ i8?: boolean; sha256: string; clip: PlayerClip; /** landmarks de antes del ajuste de la mano (T11), a la velocidad del reproductor */ sinAjuste?: Float32Array; poses: RigPose[]; /** cuadros de cada extremo mezclados con el reposo */ mezcla: number;
  /** señas armadas (TOUCH): el reproductor coloca las dos manos después de las poses */ base: BaseHandPlan | null }
const corto = (d: string | NodeJS.ArrayBufferView) => createHash("sha256").update(d).digest("hex").slice(0, 12);

function animar(cat: Catalogo, c: PlayerClip) {
  const clips = effectiveClips([c], cat.lib), poses = buildPoses(clips, cat.lib, undefined, undefined, SUAVE);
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
  const de = (lp as Entrada | undefined)?.ajustado_de, sinAjuste = de && atPlayerSpeed({ ...c, touch: undefined, frames: decodeF16(new Uint8Array(readFileSync(path.join(PUBLICO, "avatars/private", original(lp as Entrada).file))).buffer) }).frames;
  return { id: c.id!, sign: s.sign_id, glosa: s.glosa, fuente: lp?.fuente ?? "plantilla", ...(lp?.i8 ? { i8: true } : {}), ...(sinAjuste ? { sinAjuste } : {}), sha256: corto(crudo), ...animar(cat, cambiar ? { ...c, frames: cambiar(c.frames) as typeof c.frames } : c), ref };
}
/** cuadro de la referencia (con decimales) que corresponde al cuadro `i` de la pantalla */
export function reloj(a: Animacion, ref: Referencia): (i: number) => number {
  const T = ref.cuadros.length, n = a.poses.length;
  if (n === T) return (i) => i;
  return a.mezcla ? (i) => (i * ref.fps) / 30 : (i) => (i * (T - 1)) / (n - 1);
}
export { nFrames };
