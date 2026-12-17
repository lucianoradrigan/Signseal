import { useQuery } from "@tanstack/react-query";
import { type ArtifactIndex, bundleFor, bundleSize, isCached, loadIndex, loadManifest, type Mode } from "@signseal/vision";
import type { Manifest } from "@signseal/asl-core";
import { NC_DEFAULT } from "./config";

export interface ModeInfo { mode: Mode; files: string[]; size: { bytes: number; gzip: number; br: number }; nc: boolean; cached: boolean }
export interface Catalog { ncEnabled: boolean; captureEnabled: boolean; api: boolean; index: ArtifactIndex; manifest: Manifest; modes: Record<Mode, ModeInfo> }

async function apiModels(): Promise<{ nc_enabled: boolean; capture_enabled?: boolean } | null> {
  try {
    const r = await fetch("/api/v1/models", { headers: { Accept: "application/json" } });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

export async function loadCatalog(): Promise<Catalog> {
  const [index, manifest, api] = await Promise.all([loadIndex(), loadManifest(), apiModels()]);
  const ncEnabled = api ? api.nc_enabled : NC_DEFAULT;
  const modes = {} as Record<Mode, ModeInfo>;
  for (const mode of ["letters", "words", "turns"] as Mode[]) {
    const files = bundleFor(mode, index, manifest);
    const cached = (await Promise.all(files.map((f) => isCached(f, index.files[f].sha256)))).every(Boolean);
    modes[mode] = { mode, files, size: bundleSize(files, index), nc: mode !== "letters", cached };
  }
  return { ncEnabled, captureEnabled: api?.capture_enabled ?? false, api: !!api, index, manifest, modes };
}
export const useCatalog = () => useQuery({ queryKey: ["catalog"], queryFn: loadCatalog, staleTime: 60_000 });

/** Datos estáticos del paquete (verificados por SHA-256 contra index.json). */
export function useDatos<T>(name: string) {
  return useQuery({
    queryKey: ["datos", name],
    queryFn: async () => {
      const { fetchVerified } = await import("@signseal/vision");
      const idx = await loadIndex();
      const rel = `${idx.package}/datos/${name}`;
      const b = await fetchVerified(rel, idx.files[rel].sha256);
      return JSON.parse(new TextDecoder().decode(b)) as T;
    },
    staleTime: Infinity,
  });
}
