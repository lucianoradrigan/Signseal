#!/usr/bin/env node
// Capturas de las pantallas que cambian en la serie "Palabras y números" (N01 y N11; las de Numbers, desde N08), con `pnpm dev` abierto (~20 s).
//   node pn/capturas.mjs antes|despues [url] [pantallas]     por defecto http://localhost:5173 y todas; con "numeros,contar", solo esas
// Salen en pn/registro/capturas/<carpeta>, fuera de git: muestran los avatares privados. Avisa de páginas más anchas que la pantalla.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, ".."), { chromium } = createRequire(path.join(RAIZ, "apps/web/package.json"))("@playwright/test");
const [carpeta, BASE = "http://localhost:5173", SOLO] = process.argv.slice(2);
if (!/^[a-z0-9_-]+$/.test(carpeta ?? "")) throw new Error("uso: node pn/capturas.mjs <carpeta> [url]");
const SALIDA = path.join(RAIZ, "pn/registro/capturas", carpeta);
const TAMANOS = [[1440, 900], [1366, 768], [768, 1024], [390, 844]];   // 768 se añadió en N04: no tiene "antes". Desde N05, /words no lleva avatar; una categoría y una pregunta, sí
const PANTALLAS = [["inicio", "/"], ["words", "/words"], ["categoria", "/words?c=food-drink"], ["pregunta", "/words?c=question-words&w=LP:what"], ["busqueda", "/words?q=good"], ["numeros", "/numbers?n=7"], ["contar", "/numbers/count"], ["adivinar", "/numbers/guess"], ["spelling", "/spelling"], ["settings", "/settings"]];
const CON_AVATAR = new Set(["categoria", "pregunta", "numeros", "contar", "adivinar", "spelling"]);

mkdirSync(SALIDA, { recursive: true });
const nav = await chromium.launch(), avisos = [];
try {
  await Promise.all(TAMANOS.map(async ([width, height]) => {
    const ctx = await nav.newContext({ viewport: { width, height }, ignoreHTTPSErrors: true });
    await ctx.addInitScript(() => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: "woman", onboarded: true }, version: 0 })));
    const page = await ctx.newPage(), foto = (n, fullPage) => page.screenshot({ path: path.join(SALIDA, `${n}-${width}x${height}.png`), fullPage });
    for (const [n, ruta] of PANTALLAS.filter(([x]) => !SOLO || SOLO.split(",").includes(x))) {
      await page.goto(BASE + ruta); await page.locator("h1").first().waitFor();
      if (n === "adivinar") await page.getByTestId("guess-play").click();      // N08: la primera pregunta
      if (CON_AVATAR.has(n)) await page.locator("[data-testid=sign-player][data-avatar=ready]").first().waitFor({ timeout: 60_000 });
      await page.waitForTimeout(700); await foto(n, false); await foto(`${n}-completa`, true);
      const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
      if (ancho > width) avisos.push(`${n} ${width}x${height}: la página mide ${ancho} px de ancho`);
      const menu = page.locator("header button[aria-controls=mobile-nav]");
      if (n === "inicio" && await menu.isVisible()) { await menu.click(); await page.waitForTimeout(400); await foto("menu", false); }
    }
    await ctx.close(); console.log(`${width}x${height}`);
  }));
} finally { await nav.close(); }
console.log(avisos.length ? avisos.join("\n") : "sin páginas desbordadas", `\n${path.relative(RAIZ, SALIDA)}`);
