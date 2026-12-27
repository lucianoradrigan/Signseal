import { useQuery } from "@tanstack/react-query";

const there = async (f: string) => { const r = await fetch(`/avatars/private/${f}`, { method: "HEAD" }); return r.ok && /json/.test(r.headers.get("content-type") ?? ""); };
/** ¿están los clips de los números en esta máquina? Para el inicio, sin bajar los índices. Sin `activos.json` quedan los de antes, del índice de Learn How to Sign. Mientras no se sabe, o si falla la red, sí */
export function useNumbersHere(): boolean {
  return useQuery({ queryKey: ["numbers-here"], staleTime: Infinity, retry: false,
    queryFn: async () => (await there("i8/activos.json")) || there("lhts/index.json") }).data ?? true;
}
