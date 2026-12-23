import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { CSP, CSP_DEV } from "./csp";

/** COOP/COEP en todas las respuestas (E9): sin ellas no hay crossOriginIsolated ni wasm multihilo. */
const ISOLATION = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
  "Cross-Origin-Resource-Policy": "same-origin",
};
const ART = path.resolve(import.meta.dirname, ".artifacts");
const TYPES: Record<string, string> = { ".json": "application/json", ".onnx": "application/octet-stream", ".task": "application/octet-stream",
  ".wasm": "application/wasm", ".mjs": "text/javascript", ".js": "text/javascript", ".md": "text/markdown; charset=utf-8",
  ".f16": "application/octet-stream", ".npy": "application/octet-stream" };

/** Sirve /artifacts/* desde apps/web/.artifacts (enlaces de tools/link-models.mjs) con las cabeceras de BACKEND.md. */
function artifacts(): Plugin {
  let shas: Record<string, string> = {};
  const load = () => {
    const idx = path.join(ART, "index.json");
    shas = existsSync(idx) ? Object.fromEntries(Object.entries(JSON.parse(readFileSync(idx, "utf8")).files).map(([k, v]: any) => [k, v.sha256])) : {};
  };
  const mw = (csp: string) => (server: ViteDevServer | PreviewServer) => {
    load();
    server.middlewares.use((req, res, next) => {
      for (const [k, v] of Object.entries(ISOLATION)) res.setHeader(k, v);
      res.setHeader("Content-Security-Policy", csp);
      const url = decodeURIComponent((req.url ?? "").split("?")[0]);
      if (!url.startsWith("/artifacts/")) return next();
      const rel = url.slice("/artifacts/".length);
      const f = path.join(ART, rel);
      if (!f.startsWith(ART + path.sep) || rel.includes("..") || !existsSync(f) || !statSync(f).isFile()) { res.statusCode = 404; return res.end(); }
      const etag = shas[rel] ? `"${shas[rel]}"` : undefined;
      if (etag && req.headers["if-none-match"] === etag) { res.statusCode = 304; return res.end(); }
      res.setHeader("Content-Type", TYPES[path.extname(f)] ?? "application/octet-stream");
      res.setHeader("Content-Length", String(statSync(f).size));
      res.setHeader("Cache-Control", rel === "index.json" || rel.endsWith("manifest.json") ? "no-cache" : "public, max-age=31536000, immutable");
      if (etag) res.setHeader("ETag", etag);
      createReadStream(f).pipe(res);
    });
  };
  return { name: "signseal-artifacts", configureServer: mw(CSP_DEV), configurePreviewServer: mw(CSP) };
}

/** El .wasm de ORT que referencia el paquete npm no se usa: la app pasa el binario verificado (wasmBinary). */
function dropBundledOrtWasm(): Plugin {
  return { name: "signseal-drop-ort-wasm", apply: "build",
    generateBundle(_o, bundle) { for (const k of Object.keys(bundle)) if (/ort-wasm-simd-threaded.*\.wasm$/.test(k)) delete bundle[k]; } };
}

const API = process.env.SIGNSEAL_API_URL ?? "http://127.0.0.1:8787";

export default defineConfig({
  plugins: [react(), tailwindcss(), artifacts(), dropBundledOrtWasm()],
  server: { port: 5173, strictPort: true, headers: ISOLATION, proxy: { "/api": { target: API, changeOrigin: false } } },
  preview: { port: 4173, strictPort: true, headers: ISOLATION, proxy: { "/api": { target: API, changeOrigin: false } } },
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  worker: { format: "es" },
  optimizeDeps: { exclude: ["onnxruntime-web", "@mediapipe/tasks-vision"] },
  build: { target: "es2022", sourcemap: false, chunkSizeWarningLimit: 600 },
  define: {
    __NC_DEFAULT__: JSON.stringify((process.env.SIGNSEAL_NC_ENABLED ?? "true") !== "false"),
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? "0.1.0"),
  },
});
