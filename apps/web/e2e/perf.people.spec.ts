import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Rendimiento real en ESTA máquina (I9): Chromium sin interfaz, cámara falsa = vídeo PopSign "book" (CC BY 4.0) a 30 fps,
 * MediaPipe en CPU (delegate de la paridad), ORT wasm con hilos. Solo números (ningún frame) → docs/rendimiento.json.
 * Objetivos: ≥ 20 fps (palabras: se mantiene, D-I2-03); modelo ≤ 20 ms por frame (letras ≤ 5 ms); turnos ≤ 300 ms por turno (D-I2-04); decisión ≤ 300 ms.
 */
const out: Record<string, unknown> = {};
const report = (page: Page) => page.evaluate(() => (window as any).__signsealMeter.report());
const reset = (page: Page) => page.evaluate(() => (window as any).__signsealMeter.reset());

test.describe.configure({ mode: "serial" });

test("letras: 20 s de intentos", async ({ page }) => {
  await page.goto("/practice/letters?letter=B&debug=1");
  await expect(page.getByTestId("debug-panel")).toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(3000); await reset(page);
  await page.getByTestId("start").click();                               // M06: las letras siguen solas; 20 s sin contar la cuenta previa
  await expect(page.getByTestId("countdown")).toBeVisible(); await expect(page.getByTestId("countdown")).toHaveCount(0);
  await page.waitForTimeout(20_000);
  out.letters = await report(page);
});

test("palabras: 5 intentos", async ({ page }) => {
  await page.goto("/practice/words?sign=ASLLEX:A_01_027&debug=1");
  const dl = page.getByTestId("words-download");
  await expect(dl.or(page.getByTestId("debug-panel"))).toBeVisible({ timeout: 30_000 });
  if (await dl.isVisible()) await dl.getByRole("button", { name: "Download" }).click();
  await expect(page.getByTestId("debug-panel")).toBeVisible({ timeout: 180_000 });
  await page.waitForTimeout(3000); await reset(page);
  await page.getByTestId("start").click();                               // M09: las cinco siguen solas
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByTestId("session-progress")).toHaveText(`${i} of 5`, { timeout: 30_000 });
    await expect(page.getByTestId("feedback")).toBeVisible({ timeout: 30_000 });
  }
  out.words = await report(page);
});

test("turnos: 3 turnos de 3 s", async ({ page }) => {
  await page.goto("/labs/turns?debug=1");
  const dl = page.getByTestId("turns-download");
  await expect(dl.or(page.getByTestId("turn-toggle"))).toBeVisible({ timeout: 30_000 });
  if (await dl.isVisible()) await dl.getByRole("button", { name: "Download" }).click();
  await expect(page.getByTestId("turn-toggle")).toBeEnabled({ timeout: 180_000 });
  await page.waitForTimeout(3000); await reset(page);
  for (let i = 0; i < 3; i++) {
    await page.getByTestId("turn-toggle").click();
    await page.waitForTimeout(3000);
    await page.getByTestId("turn-toggle").click();
    await expect(page.getByTestId("turn-result")).toBeVisible({ timeout: 30_000 });
  }
  out.turns = await report(page);
});

test.afterAll(async ({ browser }) => {
  const r = { fecha: new Date().toISOString(), chromium: browser.version(), cpu: os.cpus()[0]?.model, hilos_cpu: os.cpus().length,
    carga_media_1_5_15min: os.loadavg().map((x) => +x.toFixed(2)),   // otras cargas de la máquina contaminan la medición
    modo: "headless, cámara falsa y4m 30 fps (PopSign book, 1280×960 relleno), MediaPipe CPU, ORT wasm", ...out };
  // SIGNSEAL_PERF_OUT permite no pisar la medición de referencia (docs/rendimiento.json) con una medición bajo carga
  fs.writeFileSync(path.resolve(process.env.SIGNSEAL_PERF_OUT ?? "../../docs/rendimiento.json"), JSON.stringify(r, null, 1));
  console.log(JSON.stringify(r, null, 1));
});
