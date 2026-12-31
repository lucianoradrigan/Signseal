/**
 * I7: clips extraídos de los videos de Lifeprint (canal "Signs", Dr. Bill Vicars) que el usuario tiene en local.
 * Son la referencia del diccionario por decisión del usuario (2026-12-19), pero su licencia no es abierta: el índice y
 * los .f16 viven en /avatars/private/lifeprint/ (fuera de git) y solo se usan si están en esta máquina.
 * 2026-12-21: se suman, con el mismo trato, palabras nuevas de un segundo canal de referencia (/avatars/private/lhts/,
 * fuente "lhts"); una palabra que ya tiene video de Lifeprint conserva el de Lifeprint.
 * 2026-12-27 (N07): parte de los números sale de un tercer canal, "aasd" (Atlanta Area School for the Deaf); solo entra por `i8/activos.json`. Lo mismo "deafining" (DEAFining ASL), de donde salen las preguntas (D-WH-01).
 */
import { lexIndex, tokenize } from "@signseal/asl-core";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { type NotShown, notShown } from "@/lib/fidelity";
import { type Sign, useSigns } from "@/lib/signs";

export interface LpEntry {
  glosa: string; file: string; n: number; fps: number; aspect: number; sign_id: string | null; titulo: string; video_id: string;
  fuente?: "lifeprint" | "lhts" | "aasd" | "deafining"; variantes?: string[];
  /** es la versión nueva que elige `private/i8/activos.json`: su estado de fidelidad es otro */
  i8?: boolean;
  /** contacto pulgar–dedo por cuadro de un clip con la mano ajustada al video (T11) */
  touch?: { left?: string; right?: string };
  /** pasos de limpieza de `videoPoses` encendidos solo en esta palabra (T11): `soft` quita el retraso, `depth` lleva la mano hasta la cara, `face` usa las medidas de la cara del avatar, `skin` lleva la yema que toca hasta su piel, `hands` junta las dos manos donde se tocan, `entry` reparte el salto de una mano que aparece y `high` lleva la mano a la altura del video (T12) */
  steps?: { soft?: boolean; depth?: boolean; face?: boolean; skin?: boolean; shoulder?: boolean; hands?: boolean; entry?: boolean; high?: boolean };
  /** contacto con la cara (T12): tramos de cuadros del clip desde `t`, con las yemas que tocan y, por cuadro, [X, Y, peso] de `FaceTouch` */
  skin?: { left?: SkinSpan[]; right?: SkinSpan[] };
  /** contacto entre las manos (T12): tramos desde `t`, con el landmark de cada mano que toca y, por cuadro, [X, Y, peso] de `HandTouch` */
  hands?: HandSpan[];
  /** cuánto bajan las cejas en cada cuadro, de 0 a 1, contra el reposo de quien seña; solo lo traen las preguntas (D-WH-01) */
  brows?: number[];
  /** dedos que el video muestra cerrados contra la palma, y entre qué cuadros del clip; solo lo traen las preguntas (D-WH-01) */
  folds?: Fold[];
}
/** `fingers`: I, M, R y L (índice, medio, anular y meñique); con `shape` (una de `FOLD_SHAPES`), también T, el pulgar. Sin `shape`, el puño (D-DIC-06). `tilt`: grados que la muñeca se echa atrás, para que las yemas sigan donde apuntaban al doblar los nudillos (D-DIC-08) */
export interface Fold { side: "left" | "right"; fingers: string; from: number; to: number; shape?: string; tilt?: number; over?: boolean }
export interface HandSpan { t: number; l: number; r: number; at: [number, number, number][] }
export interface SkinSpan { t: number; tips: number[]; at: [number, number, number][] }
export const LP_PREFIX = "LP:";
export const isLp = (id?: string | null) => !!id && id.startsWith(LP_PREFIX);

async function leer<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { cache: "no-cache" });
    return r.ok && (r.headers.get("content-type") ?? "").includes("json") ? ((await r.json()) as T) : null;
  } catch { return null; }
}
const indice = async (url: string): Promise<LpEntry[]> => (await leer<{ senas?: LpEntry[] }>(url))?.senas ?? [];

/**
 * I8 (T10): `private/i8/activos.json` (solo en esta máquina) elige, palabra por palabra, el índice que trae su clip nuevo:
 * `{ "palabras": { "deposit": "palabras/indice.json" } }`. Cambia el movimiento y, si el clip nuevo es de otro canal, la fuente;
 * no a qué seña del diccionario corresponde. Una palabra que no estaba se añade. Sin manifiesto, o si falta el índice o la palabra, queda lo de siempre.
 */
async function conI8(lp: LpEntry[]): Promise<LpEntry[]> {
  if (!lp.length) return lp;
  const m = await leer<{ palabras?: Record<string, unknown> }>("/avatars/private/i8/activos.json");
  const elegidas = Object.entries(m?.palabras ?? {}).filter((x): x is [string, string] => typeof x[1] === "string" && /^palabras\/[\w-]+\.json$/.test(x[1]));
  if (!elegidas.length) return lp;
  const indices = new Map(await Promise.all([...new Set(elegidas.map(([, f]) => f))].map(async (f) => [f, new Map((await indice(`/avatars/private/i8/${f}`)).map((e) => [e.glosa, e]))] as const)));
  const nuevas = new Map<string, LpEntry>();
  for (const [g, f] of elegidas) { const e = indices.get(f)?.get(g); if (e && /^i8\/palabras\/[\w-]+\.f16$/.test(e.file)) nuevas.set(g, { ...e, i8: true }); }
  const ya = new Set(lp.map((e) => e.glosa));
  return [...lp.map((e) => { const x = nuevas.get(e.glosa); return x ? { ...e, ...x, sign_id: e.sign_id, fuente: x.fuente ?? e.fuente, variantes: e.variantes } : e; }), ...[...nuevas.values()].filter((e) => !ya.has(e.glosa))];
}

/** clips de los canales de referencia que hay en esta máquina (vacío si no están) */
export async function loadLifeprint(): Promise<LpEntry[]> {
  const [lp, lh] = await Promise.all([indice("/avatars/private/lifeprint/index.json"), indice("/avatars/private/lhts/index.json")]);
  const ya = new Set(lp.map((e) => e.glosa));
  return conI8([...lp.map((e) => ({ ...e, fuente: "lifeprint" as const })), ...lh.filter((e) => !ya.has(e.glosa)).map((e) => ({ ...e, fuente: "lhts" as const }))]);
}
export function useLifeprint() {
  return useQuery({ queryKey: ["lifeprint"], staleTime: Infinity, retry: false, queryFn: loadLifeprint });
}

/** de qué video sale el movimiento (para la nota de la referencia) */
export const lpSource = (e?: LpEntry) => (e?.fuente === "lhts" ? "a Learn How to Sign video" : e?.fuente === "aasd" ? "an Atlanta Area School for the Deaf video" : e?.fuente === "deafining" ? "a DEAFining ASL video" : "a Lifeprint video (Dr. Bill Vicars)");
/** la entrada de un clip de referencia (id LP:<glosa>) */
export const lpOfClip = (byId: Map<string, LpEntry> | undefined, clipId?: string) =>
  clipId && isLp(clipId) ? [...(byId?.values() ?? [])].find((e) => LP_PREFIX + e.glosa === clipId) : undefined;

/** preguntas WH: se muestran siempre (con video si lo hay; si no, con la plantilla del diccionario) */
export const WH = new Set(["who", "what", "where", "when", "why", "how", "which"]);

/**
 * léxico de la plataforma: con los videos de referencia en esta máquina, solo las palabras que tienen video (sueltas o
 * recortadas de una oración) más las preguntas WH; el resto se deletrea. Sin videos, el diccionario completo.
 * I8 (P-21): si el video no muestra su seña, la palabra sigue en la lista, sin clip y en `spelled`; un título de capítulo no sale.
 * `hidden` dice cuáles son; el banco de fidelidad pasa otro, para seguir midiendo todos los clips.
 */
export function withLifeprint(signs: Sign[], lp: LpEntry[], hidden: (e: LpEntry) => NotShown | null = (e) => notShown(LP_PREFIX + e.glosa, e.i8)): { all: Sign[]; byId: Map<string, LpEntry>; spelled: Set<string> } {
  const byId = new Map<string, LpEntry>(), spelled = new Set<string>();
  const extra: Sign[] = [];
  const porGlosa = new Map(signs.map((x) => [x.glosa.toLowerCase().replace(/_/g, " "), x.sign_id]));
  for (const e of lp) {
    // sin sign_id pero con la misma glosa que una seña del diccionario: se enlaza a ella (no se duplica)
    const sid = e.sign_id ?? (e.fuente === "lhts" ? porGlosa.get(e.glosa) : undefined);
    const no = hidden(e);
    if (no === "title") continue;
    if (sid) { if (no) { if (!byId.has(sid)) spelled.add(sid); } else if (!byId.has(sid)) { byId.set(sid, e); spelled.delete(sid); } continue; }
    const id = LP_PREFIX + e.glosa;
    if (byId.has(id) || spelled.has(id)) continue;
    if (no) spelled.add(id); else byId.set(id, e);
    extra.push({ sign_id: id, glosa: e.glosa, variantes_de_glosa: e.variantes ?? [e.glosa], plantilla_validada: false, plantilla: null, limitacion: null });
  }
  const dict = lp.length ? signs.filter((x) => byId.has(x.sign_id) || spelled.has(x.sign_id) || WH.has(x.glosa.toLowerCase())) : signs;
  return { all: [...dict, ...extra], byId, spelled };
}

/**
 * Palabra → seña, para Look up y Sentences. La seña que se llama como la palabra va antes que otra que la tenga como variante: "store" es variante de SHOP en el
 * léxico, y sin esto salía SHOP, que se parece a BUY (D-SEN-01.8). Lo que no tiene seña se sigue deletreando.
 */
export function signIndex(p: ReturnType<typeof withLifeprint>) {
  const idx = lexIndex(p.all.map((s) => (p.spelled.has(s.sign_id) ? { ...s, spell: true } : s))), key = (s: string) => tokenize(s.replace(/_/g, " ")).join(" "), named = new Set<string>();
  for (const e of p.all) { const k = key(e.glosa); if (k.length > 1 && !named.has(k) && !p.spelled.has(e.sign_id) && p.byId.has(e.sign_id)) { named.add(k); if (!idx.get(k)?.spell) idx.set(k, e); } }
  return idx;
}

/** léxico de la plataforma (ver withLifeprint); undefined mientras carga */
export function usePlatformSigns() {
  const dict = useSigns().data, lp = useLifeprint().data;
  return useMemo(() => (dict && lp ? withLifeprint(dict, lp) : undefined), [dict, lp]);
}
