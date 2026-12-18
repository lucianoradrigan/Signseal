import { defineConfig } from "vitest/config";
// Unitarios de la app (src/**/*.test.ts). Los specs de Playwright (e2e/) se corren con `pnpm e2e`.
export default defineConfig({ resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } }, test: { include: ["src/**/*.test.ts"] } });
