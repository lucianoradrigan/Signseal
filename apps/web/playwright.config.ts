import { defineConfig, devices } from "@playwright/test";
import os from "node:os";
import path from "node:path";
import type { Avatars } from "./e2e/avatars";

/**
 * E2E (I9). Privacidad: screenshot, video y trace DESACTIVADOS en todos los proyectos (el proyecto "people" usa un
 * vídeo con personas como cámara falsa; el .y4m vive en un directorio temporal que global-teardown borra).
 */
const TMP = process.env.SIGNSEAL_E2E_TMP ?? path.join(os.tmpdir(), "signseal-e2e");      // nombre fijo: teardown siempre lo encuentra
process.env.SIGNSEAL_E2E_TMP = TMP;
const Y4M = path.join(TMP, "camera.y4m");
process.env.SIGNSEAL_AVATAR_VOTES ??= path.join(TMP, "votos_avatares.jsonl");      // los votos de prueba nunca van al archivo de la persona
const API_DATA = path.join(TMP, "api");
export const CAPTURE_KEY = "e2e-capture-key";
export const REVIEW_KEY = "e2e-review-key";
const BASE = process.env.SIGNSEAL_E2E_BASE;
const off = { screenshot: "off", video: "off", trace: "off" } as const;
/** pruebas que muestran al avatar: se repiten con los públicos (?avatar=legacy); ver e2e/avatars.ts */
const CON_AVATAR = "(a11y|avatar_clips|avatar_visible|compare|letters|lookup|routes|speed|spelling|testdrive|zoom)";
const fake = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"];

export default defineConfig<{ avatars: Avatars }>({
  testDir: "./e2e",
  timeout: 180_000,
  expect: { timeout: 60_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  outputDir: "test-results",          // solo metadatos de la ejecución (sin capturas, vídeo ni trazas)
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  // SIGNSEAL_E2E_BASE=https://localhost → contra el stack de Docker (build de producción + Caddy); sin servidores propios
  use: { baseURL: BASE ?? "http://localhost:5173", ...off, permissions: ["camera"], ignoreHTTPSErrors: !!BASE },
  projects: ([["", "activos"], ["legacy-", "legacy"]] as const).flatMap(([pre, avatars]) => [
    { name: `${pre}ui`, testIgnore: /people\./, ...(pre ? { testMatch: new RegExp(`/${CON_AVATAR}\\.spec\\.ts$`) } : {}),
      use: { ...devices["Desktop Chrome"], ...off, avatars, launchOptions: { args: fake } } },
    { name: `${pre}people`, testMatch: pre ? /(privacy|words)\.people\./ : /people\./, testIgnore: BASE ? /capture\./ : undefined, use: { ...devices["Desktop Chrome"], ...off, avatars,
      launchOptions: { args: [...fake, `--use-file-for-fake-video-capture=${Y4M}`] } } },
  ]),
  webServer: BASE ? [] : [
    { command: "npx vite --port 5173 --strictPort", url: "http://localhost:5173", reuseExistingServer: true, timeout: 60_000 },
    { command: `../api/.venv/bin/uvicorn asgi:app --app-dir ../api --port 8787`, url: "http://127.0.0.1:8787/api/v1/health",
      reuseExistingServer: false, timeout: 120_000,
      env: { SIGNSEAL_DATA_DIR: API_DATA, SIGNSEAL_CAPTURE_KEY: CAPTURE_KEY, SIGNSEAL_REVIEW_KEY: REVIEW_KEY, SIGNSEAL_PUBLIC_DIR: path.join(TMP, "public"), SIGNSEAL_NC_ENABLED: "true",
        SIGNSEAL_CACHE_DIR: path.resolve("../api/var/test-cache") } },
  ],
});
