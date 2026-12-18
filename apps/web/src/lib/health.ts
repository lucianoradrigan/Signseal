import { useQuery } from "@tanstack/react-query";

export interface Health { ok: boolean; package: string; version: string; nc_enabled: boolean; capture_enabled: boolean; lan_url: string | null }
/** /api/v1/health: versión de la API, NC, captura y URL en la red local (pnpm start --lan). null si no hay API. */
export const useHealth = () => useQuery({
  queryKey: ["api", "health"], retry: false, staleTime: 30_000,
  queryFn: async (): Promise<Health | null> => {
    try { const r = await fetch("/api/v1/health"); return r.ok ? await r.json() : null; } catch { return null; }
  },
});
