#!/usr/bin/env node
// Ejecuta en Node un módulo TypeScript del banco (apps/web/audit) con el cargador de Vite: mismos alias y mismo código que la
// app, sin build. Uso: node tools/audit/cargador.mjs <módulo.ts> [argumentos]
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const WEB = path.resolve(import.meta.dirname, "../../apps/web");
process.env.SIGNSEAL_WEB = WEB;
const { createServer } = await import(pathToFileURL(createRequire(path.join(WEB, "package.json")).resolve("vite")).href);
const s = await createServer({
  configFile: false, root: WEB, logLevel: "warn", appType: "custom", cacheDir: path.join(WEB, "node_modules/.vite-audit"),
  resolve: { alias: { "@": path.join(WEB, "src") } }, optimizeDeps: { noDiscovery: true },
  define: { __NC_DEFAULT__: "true", __APP_VERSION__: '"audit"' },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null }, ssr: { noExternal: ["@signseal/asl-core"] },
});
try { await (await s.ssrLoadModule(`/audit/${process.argv[2]}`)).default(process.argv.slice(3)); } finally { await s.close(); }
