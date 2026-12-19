/**
 * I7: clips extraídos de los videos de Lifeprint (canal "Signs", Dr. Bill Vicars) que el usuario tiene en local.
 * Son la referencia del diccionario por decisión del usuario (2026-12-19), pero su licencia no es abierta: el índice y
 * los .f16 viven en /avatars/private/lifeprint/ (fuera de git) y solo se usan si están en esta máquina.
 */
import { useQuery } from "@tanstack/react-query";
import type { Sign } from "@/lib/signs";

export interface LpEntry { glosa: string; file: string; n: number; fps: number; aspect: number; sign_id: string | null; titulo: string; video_id: string }
export const LP_PREFIX = "LP:";
export const isLp = (id?: string | null) => !!id && id.startsWith(LP_PREFIX);

export function useLifeprint() {
  return useQuery({
    queryKey: ["lifeprint"], staleTime: Infinity, retry: false,
    queryFn: async (): Promise<LpEntry[]> => {
      try {
        const r = await fetch("/avatars/private/lifeprint/index.json", { cache: "no-cache" });
        if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) return [];
        return ((await r.json()) as { senas: LpEntry[] }).senas ?? [];
      } catch { return []; }
    },
  });
}

/** léxico ampliado: primero el diccionario (sus glosas mandan), después las señas nuevas de los videos */
export function withLifeprint(signs: Sign[], lp: LpEntry[]): { all: Sign[]; byId: Map<string, LpEntry> } {
  const byId = new Map<string, LpEntry>();
  const extra: Sign[] = [];
  for (const e of lp) {
    if (e.sign_id) { if (!byId.has(e.sign_id)) byId.set(e.sign_id, e); continue; }
    const id = LP_PREFIX + e.glosa;
    byId.set(id, e);
    extra.push({ sign_id: id, glosa: e.glosa, variantes_de_glosa: [e.glosa], plantilla_validada: false, plantilla: null, limitacion: null });
  }
  return { all: [...signs, ...extra], byId };
}
