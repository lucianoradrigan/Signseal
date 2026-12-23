/**
 * Content-Security-Policy de la app (I8, H11). Una sola definición: la usan los servidores de Vite, y `csp.test.ts` exige
 * que `infra/Caddyfile` envíe exactamente la misma. Ninguna directiva admite otro origen.
 *
 * - `wasm-unsafe-eval`: compilar WASM (ONNX Runtime, MediaPipe, Meshopt). No permite `eval` de JavaScript.
 * - `blob:` en connect-src: MediaPipe recibe su .wasm ya verificado como blob, y three.js lee así las texturas de los GLB.
 * - `blob:` en worker-src: los decodificadores de Draco y KTX2 de three.js crean sus workers desde un blob.
 */
const DIRECTIVES: Record<string, string> = {
  "default-src": "'self'",
  "script-src": "'self' 'wasm-unsafe-eval'",
  "style-src": "'self'",
  "img-src": "'self' data: blob:",
  "connect-src": "'self' blob:",
  "worker-src": "'self' blob:",
  "object-src": "'none'",
  "base-uri": "'none'",
  "form-action": "'self'",
  "frame-ancestors": "'none'",
};
const join = (d: Record<string, string>) => Object.entries(d).map(([k, v]) => `${k} ${v}`).join("; ");

export const CSP = join(DIRECTIVES);
/** servidor de desarrollo: Vite inserta un script (React Refresh) y los estilos dentro de la página. La red no cambia. */
export const CSP_DEV = join({ ...DIRECTIVES, "script-src": `${DIRECTIVES["script-src"]} 'unsafe-inline'`, "style-src": "'self' 'unsafe-inline'" });
