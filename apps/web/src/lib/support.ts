/** Soporte del navegador para la práctica (diagnóstico de /status). Todo se comprueba en local. */
// módulo wasm mínimo con una instrucción SIMD (i8x16.splat), como wasm-feature-detect
const SIMD = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);
export interface Support { secure: boolean; isolated: boolean; wasm: boolean; simd: boolean; threads: boolean; camera: boolean;
  webgl2: boolean; offscreen: boolean; indexedDB: boolean; cores: number; memoryGB: number | null; userAgent: string }
export function browserSupport(): Support {
  const wasm = typeof WebAssembly === "object";
  let webgl2 = false;
  try { webgl2 = !!document.createElement("canvas").getContext("webgl2"); } catch { /* sin WebGL */ }
  return {
    secure: isSecureContext, isolated: crossOriginIsolated, wasm, simd: wasm && WebAssembly.validate(SIMD),
    threads: crossOriginIsolated && typeof SharedArrayBuffer === "function",
    camera: !!navigator.mediaDevices?.getUserMedia && isSecureContext, webgl2, offscreen: typeof OffscreenCanvas === "function",
    indexedDB: typeof indexedDB === "object", cores: navigator.hardwareConcurrency ?? 1,
    memoryGB: (navigator as { deviceMemory?: number }).deviceMemory ?? null, userAgent: navigator.userAgent,
  };
}
/** Lo imprescindible para practicar (sin hilos funciona, más lento). */
export const canPractice = (s: Support) => s.secure && s.wasm && s.simd && s.camera;
