/**
 * I7: clips extraídos de los videos de Lifeprint (canal "Signs", Dr. Bill Vicars) que el usuario tiene en local.
 * Son la referencia del diccionario por decisión del usuario (2026-12-19), pero su licencia no es abierta: el índice y
 * los .f16 viven en /avatars/private/lifeprint/ (fuera de git) y solo se usan si están en esta máquina.
 * 2026-12-21: se suman, con el mismo trato, palabras nuevas de un segundo canal de referencia (/avatars/private/lhts/,
 * fuente "lhts"); una palabra que ya tiene video de Lifeprint conserva el de Lifeprint.
 */
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { type Sign, useSigns } from "@/lib/signs";

export interface LpEntry {
  glosa: string; file: string; n: number; fps: number; aspect: number; sign_id: string | null; titulo: string; video_id: string;
  fuente?: "lifeprint" | "lhts"; variantes?: string[];
}
export const LP_PREFIX = "LP:";
export const isLp = (id?: string | null) => !!id && id.startsWith(LP_PREFIX);

async function indice(url: string): Promise<LpEntry[]> {
  try {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) return [];
    return ((await r.json()) as { senas: LpEntry[] }).senas ?? [];
  } catch { return []; }
}

/** clips de los dos canales de referencia que hay en esta máquina (vacío si no están) */
export async function loadLifeprint(): Promise<LpEntry[]> {
  const [lp, lh] = await Promise.all([indice("/avatars/private/lifeprint/index.json"), indice("/avatars/private/lhts/index.json")]);
  const ya = new Set(lp.map((e) => e.glosa));
  return [...lp.map((e) => ({ ...e, fuente: "lifeprint" as const })), ...lh.filter((e) => !ya.has(e.glosa)).map((e) => ({ ...e, fuente: "lhts" as const }))];
}
export function useLifeprint() {
  return useQuery({ queryKey: ["lifeprint"], staleTime: Infinity, retry: false, queryFn: loadLifeprint });
}

/** de qué video sale el movimiento (para la nota de la referencia) */
export const lpSource = (e?: LpEntry) => (e?.fuente === "lhts" ? "a Learn How to Sign video" : "a Lifeprint video (Dr. Bill Vicars)");
/** la entrada de un clip de referencia (id LP:<glosa>) */
export const lpOfClip = (byId: Map<string, LpEntry> | undefined, clipId?: string) =>
  clipId && isLp(clipId) ? [...(byId?.values() ?? [])].find((e) => LP_PREFIX + e.glosa === clipId) : undefined;

/** preguntas WH: se muestran siempre (con video si lo hay; si no, con la plantilla del diccionario) */
export const WH = new Set(["who", "what", "where", "when", "why", "how", "which"]);

/**
 * léxico de la plataforma: con los videos de referencia en esta máquina, solo las palabras que tienen video (sueltas o
 * recortadas de una oración) más las preguntas WH; el resto se deletrea. Sin videos, el diccionario completo.
 */
export function withLifeprint(signs: Sign[], lp: LpEntry[]): { all: Sign[]; byId: Map<string, LpEntry> } {
  const byId = new Map<string, LpEntry>();
  const extra: Sign[] = [];
  const porGlosa = new Map(signs.map((x) => [x.glosa.toLowerCase().replace(/_/g, " "), x.sign_id]));
  for (const e of lp) {
    // sin sign_id pero con la misma glosa que una seña del diccionario: se enlaza a ella (no se duplica)
    const sid = e.sign_id ?? (e.fuente === "lhts" ? porGlosa.get(e.glosa) : undefined);
    if (sid) { if (!byId.has(sid)) byId.set(sid, e); continue; }
    const id = LP_PREFIX + e.glosa;
    if (byId.has(id)) continue;
    byId.set(id, e);
    extra.push({ sign_id: id, glosa: e.glosa, variantes_de_glosa: e.variantes ?? [e.glosa], plantilla_validada: false, plantilla: null, limitacion: null });
  }
  const dict = lp.length ? signs.filter((x) => byId.has(x.sign_id) || WH.has(x.glosa.toLowerCase())) : signs;
  return { all: [...dict, ...extra], byId };
}

/** léxico de la plataforma (ver withLifeprint); undefined mientras carga */
export function usePlatformSigns() {
  const dict = useSigns().data, lp = useLifeprint().data;
  return useMemo(() => (dict && lp ? withLifeprint(dict, lp) : undefined), [dict, lp]);
}
