#!/usr/bin/env node
// Capturas de las pantallas de práctica y de las que las rodean (M01 y M10), en los cuatro tamaños de §7.
//   node ml/capturas.mjs <carpeta> [url]        antes (M01, no repetir) o despues; url: un servidor ya abierto (por defecto http://localhost:5173)
//   node ml/capturas.mjs <carpeta> --estados    los estados de la cámara (/dev/stage) sobre fondo blanco, negro y con detalle, en los cuatro tamaños (~20 s)
//   node ml/capturas.mjs <carpeta> --practica   solo las cuatro pantallas de práctica; con --vertical, con una cámara vertical dibujada (como la de un celular)
//   node ml/capturas.mjs <carpeta> --rutas      todas las rutas de e2e/a11y.spec.ts y la 404, página completa. Avisa de textos cortados y de páginas que se desbordan
// La cámara es la sintética de Chromium: nunca hay personas. Salen en ml/registro/capturas/<carpeta>, fuera de git (muestran avatares privados).
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, ".."), { chromium } = createRequire(path.join(RAIZ, "apps/web/package.json"))("@playwright/test");
const args = process.argv.slice(2), RUTAS = args.includes("--rutas"), ESTADOS = args.includes("--estados"), SOLO = args.includes("--practica"), VERTICAL = args.includes("--vertical"), [carpeta, BASE = "http://localhost:5173"] = args.filter((a) => !a.startsWith("--"));
if (!/^[a-z0-9_-]+$/.test(carpeta ?? "")) throw new Error("uso: node ml/capturas.mjs <carpeta> [url]");
const SALIDA = path.join(RAIZ, "ml/registro/capturas", carpeta);
const TAMANOS = [[1440, 900], [1366, 768], [820, 1180], [390, 844]];
const A11Y = () => [...readFileSync(path.join(RAIZ, "apps/web/e2e/a11y.spec.ts"), "utf8").match(/const ROUTES = \[([\s\S]*?)\];/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]).concat("/no-existe")
  .map((r) => [r === "/" ? "inicio" : r.slice(1).replace(/[^a-z0-9-]+/gi, "_"), r]);
const PANTALLAS = RUTAS ? A11Y() : ESTADOS ? ["white", "black", "detail"].map((b) => [`estados-${b}`, `/dev/stage?bg=${b}`]) : [["inicio", "/"], ["letras", "/practice/letters?letter=F"], ["velocidad", "/practice/speed"], ["deletreo", "/practice/spell"], ["senas", "/practice/words?sign=ASLLEX:A_01_027"],
  ["spelling", "/spelling"], ["words", "/words"], ["progress", "/progress"], ["settings", "/settings"]];
/** textos que no caben en su caja y la recortan, y páginas más anchas que la pantalla */
const cortes = () => {
  const mal = [], W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > W) mal.push(`la página mide ${document.documentElement.scrollWidth} px de ancho`);
  for (const e of document.querySelectorAll("body *")) {
    if (!e.checkVisibility?.() || !e.textContent.trim() || e.closest(".sr-only, .skip-link, svg")) continue;
    const b = e.getBoundingClientRect();
    if (b.width <= 1) continue;                    // solo para lectores de pantalla, también cuando depende del ancho
    const c = getComputedStyle(e), quien = `${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 40)}"`;
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && ["hidden", "clip"].includes(c.overflowX)) mal.push(`cortado: ${quien}`);
    else if ([...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && (b.right > W + 1 || b.left < -1)) mal.push(`fuera de la pantalla: ${quien}`);
    else if (["BUTTON", "A", "SELECT"].includes(e.tagName) && c.display !== "inline" && e.scrollWidth > e.clientWidth + 1) mal.push(`no cabe: ${quien}`);
  }
  return mal;
};
const PRACTICA = new Set(["letras", "velocidad", "deletreo", "senas"]);
/** cámara vertical, como la de un celular: un degradado con una rejilla, para ver qué parte queda a la vista */
const camaraVertical = () => {
  navigator.mediaDevices.getUserMedia = async () => {
    const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 540; c.height = 960;
    const pintar = () => {
      const d = g.createLinearGradient(0, 0, 0, 960); d.addColorStop(0, "#d9c7a8"); d.addColorStop(1, "#4f6f7d"); g.fillStyle = d; g.fillRect(0, 0, 540, 960);
      g.fillStyle = "#0008"; g.font = "20px sans-serif"; for (let y = 0; y < 960; y += 60) { g.fillRect(0, y, 540, 1); g.fillText(`${y}`, 260, y + 22); }
    };
    pintar(); setInterval(pintar, 100);
    return c.captureStream(15);
  };
};

mkdirSync(SALIDA, { recursive: true });
const nav = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const fallas = [];
try {
  const cola = [...TAMANOS], tamano = async ([width, height]) => {
    const ctx = await nav.newContext({ viewport: { width, height }, permissions: ["camera"], ignoreHTTPSErrors: true });
    await ctx.addInitScript(() => { if (!localStorage.getItem("signseal.settings.v1")) localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: "woman", onboarded: true }, version: 0 })); });
    if (VERTICAL) await ctx.addInitScript(camaraVertical);
    for (const [nombre, ruta] of PANTALLAS.filter(([n]) => !SOLO || PRACTICA.has(n))) {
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
        if (RUTAS || ESTADOS) await foto("", true); else { await foto(""); await foto("-completa", true); }
        if (RUTAS || ESTADOS || SOLO) for (const c of await page.evaluate(cortes)) fallas.push(`${nombre} ${width}x${height}: ${c}`);
        console.log(`${nombre} ${width}x${height}`);
      } catch (e) { fallas.push(`${nombre} ${width}x${height}: ${String(e).split("\n")[0]}`); await foto("-falla").catch(() => {}); }
      await page.close();
    }
    await ctx.close();
  };
  // dos tamaños a la vez: sin GPU, cada pantalla usa varios núcleos. Las rutas, casi todas sin avatar, van de a cuatro
  await Promise.all(TAMANOS.slice(0, RUTAS ? 4 : 2).map(async () => { while (cola.length) await tamano(cola.shift()); }));
} finally { await nav.close(); }
if (fallas.length) { console.error(`Fallas:\n${fallas.join("\n")}`); process.exitCode = 1; }
