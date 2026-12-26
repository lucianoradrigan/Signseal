import { queryOptions, useQuery } from "@tanstack/react-query";
import { useDatos } from "./catalog";

export interface Sign { sign_id: string; glosa: string; variantes_de_glosa: string[]; plantilla_validada: boolean; plantilla: string | null; limitacion: string | null }
export interface Limitation { sign_id: string; gloss: string; reason: string; ui_warning: boolean; note?: string }
export interface Contrast { sign_id: string; gloss: string; confusable_sign_id: string; gloss_confusable: string; n_diff: number; param: string; value: string; value_confusable: string }

/** Léxico: API (/api/v1/signs) y, si la API no responde, el JSON estático del paquete. */
export function useSigns() {
  const fallback = useDatos<{ senas: Sign[] }>("lexico.json");
  const api = useQuery({
    queryKey: ["api", "signs"],
    queryFn: async () => { const r = await fetch("/api/v1/signs"); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as { senas: Sign[] }; },
    retry: false, staleTime: Infinity,
  });
  return { data: api.data?.senas ?? (api.isError ? fallback.data?.senas : undefined), isLoading: api.isLoading };
}
export function useLimitations() {
  return useQuery({ queryKey: ["api", "limitations"], retry: false, staleTime: Infinity,
    queryFn: async () => { const r = await fetch("/api/v1/limitations"); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as Limitation[]; } });
}
/** Pares mínimos (NC): solo vía API; con SIGNSEAL_NC_ENABLED=false responde 404 y no se muestran. */
export function useContrasts(signId: string | null, enabled: boolean) {
  return useQuery({ queryKey: ["api", "contrasts", signId], enabled: enabled && !!signId, retry: false, staleTime: Infinity,
    queryFn: async () => { const r = await fetch(`/api/v1/signs/${encodeURIComponent(signId!)}/contrasts`); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as { pares: Contrast[] }; } });
}

/** Plantilla float16 [T,132,4] → Float32Array */
export function decodeF16(buf: ArrayBuffer): Float32Array {
  const u = new Uint16Array(buf), out = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) {
    const h = u[i], s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 0x1f, f = h & 0x3ff;
    out[i] = e === 0 ? s * 2 ** -14 * (f / 1024) : e === 31 ? (f ? NaN : s * Infinity) : s * 2 ** (e - 15) * (1 + f / 1024);
  }
  return out;
}

/** Plantilla de una seña → Float32Array (API; si no responde, el archivo estático del paquete). */
export const useTemplate = (sign: Sign | undefined, pkg: string | undefined) => useQuery(templateQuery(sign, pkg));
export function templateQuery(sign: Sign | undefined, pkg: string | undefined) {
  return queryOptions({
    queryKey: ["template", sign?.sign_id, pkg], enabled: !!sign?.plantilla && !!pkg, staleTime: Infinity, retry: false,
    queryFn: async () => {
      for (const url of [`/api/v1/signs/${encodeURIComponent(sign!.sign_id)}/template`, `/artifacts/${pkg}/datos/${sign!.plantilla}`]) {
        try { const r = await fetch(url); if (r.ok) return decodeF16(await r.arrayBuffer()); } catch { /* siguiente */ }
      }
      throw new Error(`no template for ${sign!.glosa}`);
    },
  });
}
