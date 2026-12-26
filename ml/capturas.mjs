#!/usr/bin/env node
// Capturas de las pantallas de práctica y de las que las rodean (M01 y M10), en los cuatro tamaños de §7.
//   node ml/capturas.mjs <carpeta> [url]        antes (M01, no repetir) o despues; url: un servidor ya abierto (por defecto http://localhost:5173)
// La cámara es la sintética de Chromium: nunca hay personas. Salen en ml/registro/capturas/<carpeta>, fuera de git (muestran avatares privados).
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, ".."), { chromium } = createRequire(path.join(RAIZ, "apps/web/package.json"))("@playwright/test");
const [carpeta, BASE = "http://localhost:5173"] = process.argv.slice(2);
if (!/^[a-z0-9_-]+$/.test(carpeta ?? "")) throw new Error("uso: node ml/capturas.mjs <carpeta> [url]");
const SALIDA = path.join(RAIZ, "ml/registro/capturas", carpeta);
const TAMANOS = [[1440, 900], [1366, 768], [820, 1180], [390, 844]];
const PANTALLAS = [["inicio", "/"], ["letras", "/practice/letters?letter=F"], ["velocidad", "/practice/speed"], ["deletreo", "/practice/spell"], ["senas", "/practice/words?sign=ASLLEX:A_01_027"],
  ["spelling", "/spelling"], ["words", "/words"], ["progress", "/progress"], ["settings", "/settings"]];
const PRACTICA = new Set(["letras", "velocidad", "deletreo", "senas"]);

mkdirSync(SALIDA, { recursive: true });
const nav = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const fallas = [];
try {
  const cola = [...TAMANOS], tamano = async ([width, height]) => {
    const ctx = await nav.newContext({ viewport: { width, height }, permissions: ["camera"], ignoreHTTPSErrors: true });
    await ctx.addInitScript(() => { if (!localStorage.getItem("signseal.settings.v1")) localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: "woman", onboarded: true }, version: 0 })); });
    for (const [nombre, ruta] of PANTALLAS) {
      const page = await ctx.newPage(), foto = (x, fullPage = false) => page.screenshot({ path: path.join(SALIDA, `${nombre}-${width}x${height}${x}.png`), fullPage });
      try {
        await page.goto(BASE + ruta);
        await page.locator("h1").first().waitFor();
        if (PRACTICA.has(nombre)) {
          const bajar = page.getByTestId("words-download");
          if (nombre === "senas" && await bajar.waitFor({ timeout: 5000 }).then(() => true, () => false)) await bajar.getByRole("button").click();
          // la cámara entrega cuadros; en vertical, Word practice puede pedir una laptop y no mostrarla
          await page.waitForFunction(() => { const v = document.querySelector("video[aria-label='Camera preview']"); return v && v.videoWidth > 0 && !v.paused; }, null, { timeout: 120_000 });
        }
        await page.waitForLoadState("networkidle").catch(() => {});
        if (await page.getByTestId("sign-player").count()) await page.locator("[data-testid=sign-player][data-avatar=ready]").first().waitFor({ timeout: 60_000 });
        await page.waitForTimeout(1000);            // el motor da el primer estado de encuadre
        await foto(""); await foto("-completa", true);
        console.log(`${nombre} ${width}x${height}`);
      } catch (e) { fallas.push(`${nombre} ${width}x${height}: ${String(e).split("\n")[0]}`); await foto("-falla").catch(() => {}); }
      await page.close();
    }
    await ctx.close();
  };
  // dos tamaños a la vez: sin GPU, cada pantalla usa varios núcleos
  await Promise.all([0, 1].map(async () => { while (cola.length) await tamano(cola.shift()); }));
} finally { await nav.close(); }
if (fallas.length) { console.error(`Fallas:\n${fallas.join("\n")}`); process.exitCode = 1; }
