import type { Page } from "@playwright/test";
import { expect, test } from "./avatars";
import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Rendimiento I3 (solo números, ningún frame): fps del reproductor en Look up por vista y tiempo de carga del GLB; fps de la
 * práctica de palabras con la referencia como avatar (Woman) y como esqueleto. Cámara falsa = vídeo PopSign CC BY (como
 * perf.people.spec.ts). Salida: SIGNSEAL_PERF_I3_OUT o docs/rendimiento_i3.json, con la carga de la máquina en ese momento.
 */
const out: Record<string, unknown> = {};
const setView = (page: Page, v: string) => page.addInitScript((view) => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: view, onboarded: true }, version: 0 })), v);
const rafFps = (page: Page, ms: number) => page.evaluate((dur) => new Promise<number>((res) => {
  let n = 0; const t0 = performance.now();
  const f = (t: number) => { n++; if (t - t0 < dur) requestAnimationFrame(f); else res((n * 1000) / (t - t0)); };
  requestAnimationFrame(f);
}), ms);

test.describe.configure({ mode: "serial" });

for (const view of ["woman", "man", "simple", "classic"]) {
  test(`Look up: reproductor ${view}`, async ({ page }) => {
    await setView(page, view);
    const t0 = Date.now();
    await page.goto("/look-up?q=hello%20my%20name");
    await expect(page.getByTestId("sign-player").locator("canvas")).toBeVisible();
    if (view === "woman" || view === "man") {
      await expect(page.getByTestId("sign-player")).toHaveAttribute("data-view", view);
      await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
    }
    const ready = Date.now() - t0;
    const glb = await page.evaluate(() => performance.getEntriesByType("resource").filter((e) => /\/(avatars|models)\/[^/]*\.glb$/.test(e.name))
      .map((e) => ({ url: e.name.split("/").pop(), ms: Math.round(e.duration), bytes: (e as PerformanceResourceTiming).transferSize })));
    await page.waitForTimeout(1000);
    out[`lookup_${view}`] = { fps_raf_5s: Math.round((await rafFps(page, 5000)) * 10) / 10, ms_hasta_listo: ready, glb };
  });
}

for (const view of ["woman", "skeleton"]) {
  test(`palabras con referencia ${view}: 5 intentos`, async ({ page }) => {
    await setView(page, view);
    await page.goto("/practice/words?sign=ASLLEX:A_01_027&debug=1");
    const dl = page.getByTestId("words-download");
    await expect(dl.or(page.getByTestId("debug-panel"))).toBeVisible({ timeout: 30_000 });
    if (await dl.isVisible()) await dl.getByRole("button", { name: "Download" }).click();
    await expect(page.getByTestId("debug-panel")).toBeVisible({ timeout: 180_000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => (window as any).__signsealMeter.reset());
    await page.getByTestId("start").click();                             // M09: las cinco siguen solas, como en perf.people.spec.ts
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByTestId("session-progress")).toHaveText(`${i} of 5`, { timeout: 30_000 });
      await expect(page.getByTestId("feedback")).toBeVisible({ timeout: 30_000 });
    }
    out[`words_ref_${view}`] = await page.evaluate(() => (window as any).__signsealMeter.report());
  });
}

test.afterAll(async ({ browser }) => {
  let carga = "";
  try { carga = execSync("uptime").toString().trim(); } catch { /* */ }
  const top = (() => { try { return execSync("ps -eo pcpu,comm --sort=-pcpu | head -6").toString().trim().split("\n"); } catch { return []; } })();
  const r = { fecha: new Date().toISOString(), chromium: browser.version(), cpu: os.cpus()[0]?.model, hilos_cpu: os.cpus().length,
    modo: "headless (SwiftShader para WebGL)", carga_maquina: { uptime: carga, procesos_top: top }, ...out };
  const dest = process.env.SIGNSEAL_PERF_I3_OUT ?? path.resolve("../../docs/rendimiento_i3.json");
  fs.writeFileSync(dest, JSON.stringify(r, null, 2) + "\n");
});
