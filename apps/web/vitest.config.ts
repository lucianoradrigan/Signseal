import { defineConfig } from "vitest/config";
// Unitarios de la app (src/ y audit/, *.test.ts). Los specs de Playwright (e2e/) se corren con `pnpm e2e`.
export default defineConfig({ resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } }, define: { __NC_DEFAULT__: "true", __APP_VERSION__: JSON.stringify("test") }, test: { include: ["src/**/*.test.ts", "audit/**/*.test.ts"] } });
