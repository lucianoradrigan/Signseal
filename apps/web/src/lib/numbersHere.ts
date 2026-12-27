import { useQuery } from "@tanstack/react-query";

/** ¿están los clips de los números en esta máquina? Para el inicio, sin bajar los índices. Mientras no se sabe, sí */
export function useNumbersHere(): boolean {
  return useQuery({ queryKey: ["numbers-here"], staleTime: Infinity, retry: false,
    queryFn: async () => { try { const r = await fetch("/avatars/private/i8/activos.json", { method: "HEAD" }); return r.ok && /json/.test(r.headers.get("content-type") ?? ""); } catch { return false; } } }).data ?? true;
}
