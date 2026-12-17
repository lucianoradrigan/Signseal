/** Tipos mínimos del manifiesto asl-model-manifest/5 (modelos-v1.0.1) y comprobación de compatibilidad. */
import { PREPROC_VERSION } from "./preproc";

export const PACKAGE = "modelos-v1.0.1";
export interface ModelEntry { id: string; file: string; sha256: string; bytes: number; classes?: string[]; none_index?: number | null;
  inputs: { name: string; shape: (number | string)[]; dtype?: string }[]; outputs: { name: string; shape?: (number | string)[] }[];
  preproc_version?: unknown; preproc_version_paquete?: string; licencia: string; comercial: boolean; estado: string; modos: string[];
  chars?: string[]; temperature?: number }
export interface ModeEntry { estado: string; dispositivos_habilitados: string[]; requiere_cara: boolean; [k: string]: unknown }
export interface Manifest { format: string; package: string; version: string; preproc_version: string; segmenter: string;
  extractor: { tasks_vision: string; holistic_task: { file: string; sha256: string }; hand_task: { file: string; sha256: string };
    wasm_sha256?: string }; modos: Record<string, ModeEntry>; modelos: Record<string, ModelEntry>; [k: string]: unknown }

export class IncompatibleModelError extends Error {}

/** La app se niega a cargar un paquete o modelo con otro preproc_version (SPEC, SignSeal §14.2). */
export function assertCompatible(m: Manifest, modelId?: string) {
  if (m.format !== "asl-model-manifest/5") throw new IncompatibleModelError(`formato de manifiesto desconocido: ${m.format}`);
  if (m.preproc_version !== PREPROC_VERSION) {
    throw new IncompatibleModelError(`preproc_version ${m.preproc_version} ≠ ${PREPROC_VERSION}: modelo incompatible`);
  }
  if (modelId) {
    const e = m.modelos[modelId];
    if (!e) throw new IncompatibleModelError(`modelo ${modelId} no está en el manifiesto`);
    if (e.preproc_version_paquete && e.preproc_version_paquete !== PREPROC_VERSION) {
      throw new IncompatibleModelError(`${modelId}: preproc_version ${e.preproc_version_paquete} ≠ ${PREPROC_VERSION}`);
    }
  }
}

export async function sha256Hex(buf: ArrayBuffer | Uint8Array<ArrayBuffer>): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", buf instanceof Uint8Array ? buf : new Uint8Array(buf));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
