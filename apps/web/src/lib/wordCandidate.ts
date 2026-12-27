/**
 * `?m2=candidato` (N10, D-PN-21): prueba en Word practice el modelo candidato en lugar de M2. Solo en desarrollo: quien lo llama lo hace dentro de `import.meta.env.DEV`,
 * y `vite.config.ts` detiene el build si algo de aquí llega a él. Se recuerda en la pestaña; con otro valor (`?m2=actual`) vuelve M2.
 */
import { sha256Hex } from "@signseal/asl-core";

const KEY = "signseal.m2";
export function wantsCandidate(search = location.search): boolean {
  const v = new URLSearchParams(search).get("m2");
  try {
    if (v !== null) { if (v === "candidato") sessionStorage.setItem(KEY, v); else sessionStorage.removeItem(KEY); }
    return sessionStorage.getItem(KEY) === "candidato";
  } catch { return v === "candidato"; }
}

/** `error`: no se pudo cargar y se practica con M2 */
export type Candidate = { name: string; sha: string; error?: undefined } | { error: string };
export async function loadCandidate(signal?: AbortSignal): Promise<{ info: Candidate; bytes?: Uint8Array<ArrayBuffer> }> {
  try {
    const get = async (f: string) => { const r = await fetch(`/dev-m2/${f}`, { signal, cache: "no-store" }); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r; };
    const card = await (await get("ficha.json")).json() as { nombre: string; onnx: { sha256: string } };
    const bytes = new Uint8Array(await (await get("modelo.onnx")).arrayBuffer()), sha = await sha256Hex(bytes);
    if (sha !== card.onnx.sha256) throw new Error("modelo.onnx: SHA-256 distinto del de la ficha");
    return { info: { name: card.nombre, sha }, bytes };
  } catch (e) {
    if (signal?.aborted) throw e;
    return { info: { error: String((e as Error).message ?? e) } };
  }
}
