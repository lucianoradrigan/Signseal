#!/usr/bin/env node
// Capturas de las pantallas de práctica y de las que las rodean (M01 y M10), en los cuatro tamaños de §7.
//   node ml/capturas.mjs <carpeta> [url]        antes (M01, no repetir) o despues; url: un servidor ya abierto (por defecto http://localhost:5173)
//   node ml/capturas.mjs <carpeta> --estados    los estados de la cámara (/dev/stage) sobre fondo blanco, negro y con detalle, en los cuatro tamaños (~20 s)
//   node ml/capturas.mjs <carpeta> --practica   solo las cuatro pantallas de práctica; con --vertical, con una cámara vertical dibujada (como la de un celular)
//   node ml/capturas.mjs <carpeta> --sesion     una sesión de Practice letters: antes de empezar, cuenta, buscando, acierto, fallo, pausa y resumen (~1 min; solo contra `pnpm dev`)
//   node ml/capturas.mjs <carpeta> --velocidad  lo mismo con Letter speed, con tiempos de otros días ya guardados, y después "My progress" (~1,5 min)
//   node ml/capturas.mjs <carpeta> --deletreo   Practice words: soltar una doble, cuenta y letras con metrónomo, pausa, palabra incompleta, resumen y una palabra larga (~1,5 min)
//   node ml/capturas.mjs <carpeta> --senas      Word practice con una persona sintética: antes, cuenta, bajar las manos, seña, acierto, sin cara, fallo, pausa y resumen (~1 min)
//   node ml/capturas.mjs <carpeta> … --ancho=390   solo ese tamaño
//   node ml/capturas.mjs <carpeta> --rutas      todas las rutas de e2e/a11y.spec.ts y la 404, página completa. Avisa de textos cortados y de páginas que se desbordan
// La cámara es la sintética de Chromium: nunca hay personas. Salen en ml/registro/capturas/<carpeta>, fuera de git (muestran avatares privados).
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, ".."), { chromium } = createRequire(path.join(RAIZ, "apps/web/package.json"))("@playwright/test");
const args = process.argv.slice(2), RUTAS = args.includes("--rutas"), ESTADOS = args.includes("--estados"), SOLO = args.includes("--practica"), VERTICAL = args.includes("--vertical"), VELOCIDAD = args.includes("--velocidad"), SOLO_ANCHO = Number(args.find((a) => a.startsWith("--ancho="))?.slice(8)), DELETREO = args.includes("--deletreo"), SENAS = args.includes("--senas"), SESION = VELOCIDAD || DELETREO || SENAS || args.includes("--sesion"), [carpeta, BASE = "http://localhost:5173"] = args.filter((a) => !a.startsWith("--"));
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

/** pone en el recuadro la mano real de esa letra (alfabeto.json), o ninguna; entra por `__signsealHands`, que solo existe en desarrollo */
const mano = async (L) => {
  const H = L && (await (await fetch("/artifacts/modelos-v1.0.1/datos/alfabeto.json")).json()).find((x) => x.letra === L);
  if (!H) { window.__signsealHands(null); return; }
  const v = document.querySelector("video"), W = v.videoWidth, A = v.videoHeight, a = W / A, e = v.getBoundingClientRect(), r = document.querySelector("[data-testid=state-frame]").getBoundingClientRect(), s = Math.max(e.width / W, e.height / A);
  const M = H.mano.map(([x, y, z]) => [(x * H.ancho) / H.alto, y, (z * H.ancho) / H.alto]), c = [0, 1].map((k) => [0, 5, 9, 13, 17].reduce((t, i) => t + M[i][k], 0) / 5), ys = M.map((m) => m[1]), k = 0.3 / (Math.max(...ys) - Math.min(...ys));
  const x0 = 0.5 - (r.left + r.width / 2 - e.left - e.width / 2) / s / W, y0 = 0.5 + (r.top + r.height / 2 - e.top - e.height / 2) / s / A;
  window.__signsealHands(M.flatMap(([x, y, z]) => [x0 + ((x - c[0]) * k) / a, y0 + (y - c[1]) * k, (z * k) / a]));
};
/** tiempos inventados en la base que ya creó la app: 4 por letra y práctica, para que haya con qué comparar */
const historia = () => new Promise((ok, mal) => {
  const o = indexedDB.open("signseal-timings"); o.onerror = () => mal(o.error);
  o.onsuccess = () => {
    const t = o.result.transaction("timings", "readwrite"), s = t.objectStore("timings"); let n = 0;
    for (const letter of "ABCDEFGHIKLMNOPQRSTUVWXY") for (const mode of ["letters", "speed"]) for (const ms of [2600, 900, 1900, letter < "M" ? 2300 : null]) s.add({ letter, mode, hand: "right", at: new Date(Date.UTC(2026, 0, 1, 0, 0, n++)).toISOString(), avatar: true, ok: ms !== null, latency_ms: ms });
    t.oncomplete = () => { o.result.close(); ok(); }; t.onerror = () => mal(t.error);
  };
});
async function sesion(page, foto) {
  const en = (s, timeout = 30_000) => page.locator(`[data-testid=camera-stage][data-state=${s}]`).waitFor({ timeout }), id = (t) => page.getByTestId(t);
  await page.waitForFunction(() => window.__signsealHands); await page.evaluate(mano, null); await en("ready"); await page.waitForTimeout(400); await foto("1-antes");
  await id("start").click(); await en("count"); await page.waitForTimeout(300); await foto("2-cuenta");
  await en("nohand"); await page.waitForTimeout(300); await foto("3-buscando");
  // la mano sigue a la letra desde la página: una captura tarda, y desde aquí se llegaría con la mano de la anterior. B, S y T de esa lista no las
  // reconoce M1: si toca una, sale la siguiente
  await page.evaluate(`window.__mano = ${mano}; { let L; window.__sigue = setInterval(() => { const x = document.querySelector("[data-testid=target-letter]")?.textContent; if (x && x !== L) window.__mano(L = x); }, 50); }`);
  await en("success"); await foto("4-acierto");
  await page.locator("[data-testid=camera-stage]:not([data-state=success])").waitFor(); await page.evaluate(() => { clearInterval(window.__sigue); return window.__mano("A"); }); await en("miss"); await foto("5-fallo");
  await id("pause").click(); await page.evaluate(mano, null); await en("paused"); await page.waitForTimeout(400); await foto("6-pausa");
  await id("end").click(); await id("session-summary").waitFor(); await page.waitForTimeout(400); await foto("7-resumen");
}
/** la mano sigue a la letra que se pide, menos a las de `nunca` */
const seguir = (page, nunca = "") => page.evaluate(`window.__mano = ${mano}; clearInterval(window.__sigue); { let L; window.__sigue = setInterval(() => { const x = document.querySelector("[data-testid=target-letter]")?.textContent ?? null, y = "${nunca}".includes(x) ? null : x; if (y !== L) window.__mano(L = y); }, 50); }`);
async function deletreo(page, foto) {
  const en = (s, timeout = 30_000) => page.locator(`[data-testid=camera-stage][data-state=${s}]`).waitFor({ timeout }), id = (t) => page.getByTestId(t), letra = (k) => page.locator(`[data-testid=spell-letters] li:nth-child(${k})[aria-current=step]`).waitFor();
  await page.waitForFunction(() => window.__signsealHands); await page.evaluate(mano, null); await en("ready");
  await id("spell-first").selectOption("COFFEE"); await page.waitForTimeout(400); await foto("1-antes"); await foto("1-antes-completa", true);
  await id("start").click(); await en("count"); await page.waitForTimeout(300); await foto("2-cuenta-libre");
  await seguir(page); await page.getByText("Same letter again").first().waitFor(); await page.waitForTimeout(200); await foto("3-soltar");
  await page.evaluate(() => clearInterval(window.__sigue)); await id("pause").click(); await id("end").click(); await en("ready"); await page.evaluate(mano, null);
  await page.getByLabel("Slow").check(); await id("sound").click(); await foto("4-ritmo-completa", true); await id("start").click(); await en("count"); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(2300); await foto("5-cuenta");
  await seguir(page, "O"); await letra(1); await en("success"); await foto("6-acierto"); await letra(2); await page.waitForTimeout(500); await foto("7-buscando");
  await letra(4); await id("pause").click(); await en("paused"); await page.waitForTimeout(300); await foto("8-pausa");
  await id("start").or(id("pause")).first().click(); await en("miss", 60_000); await page.waitForTimeout(200); await foto("9-palabra");
  await id("pause").click(); await id("end").click(); await id("session-summary").waitFor(); await page.waitForTimeout(400); await foto("10-resumen"); await foto("10-resumen-completa", true);
  await page.evaluate(() => { clearInterval(window.__sigue); window.__mano(null); });
  await page.getByLabel("No metronome").check(); await id("spell-custom").fill("BACKGROUND"); await id("spell-use").click(); await id("start").click(); await en("count"); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); await foto("11-larga-cuenta"); await en("nohand"); await id("skip").click(); await page.waitForTimeout(300); await foto("12-larga");
}
/** la plantilla de esa seña (release), hecha una vez; "reposo", con los brazos abajo; "arriba", quieta con las manos a la vista; "sin cara". Entra por `__signsealBody`, solo en desarrollo */
const cuerpo = async (que) => {
  const D = "/artifacts/modelos-v1.0.1/datos/", lex = (await (await fetch(`${D}lexico.json`)).json()).senas, g = lex.find((x) => x.glosa === que) ?? lex.find((x) => x.glosa === "cat");
  const u = new Uint16Array(await (await fetch(D + g.plantilla)).arrayBuffer()), N = 528, v = document.querySelector("video"), a = 9 / 16 / (v.videoWidth / v.videoHeight);
  const x = Array.from(u, (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e === 0 ? s * 2 ** -14 * (f / 1024) : e === 31 ? (f ? NaN : s * Infinity) : s * 2 ** (e - 15) * (1 + f / 1024); });
  const c = Array.from({ length: x.length / N }, (_, k) => x.slice(k * N, k * N + N).map((y, i) => (i % 4 === 0 ? 0.5 + (y - 0.5) * a : i % 4 === 2 ? y * a : y))), quieto = c[0].map((y, i) => (i < 168 || (i >= 220 && i < 260) ? NaN : y));
  window.__signsealBody(que === "reposo" ? [quieto] : que === "arriba" ? [c[c.length >> 1]] : que === "sin cara" ? [quieto.map((y, i) => (i >= 268 ? NaN : y))] : [...c, quieto]);
};
async function senas(page, foto) {
  const en = (s, timeout = 30_000) => page.locator(`[data-testid=camera-stage][data-state=${s}]`).waitFor({ timeout }), id = (t) => page.getByTestId(t), hacer = (q) => page.evaluate(cuerpo, q), palabra = () => id("target-word").textContent();
  await page.waitForFunction(() => window.__signsealBody); await hacer("reposo"); await en("ready"); await page.waitForTimeout(400); await foto("1-antes"); await foto("1-antes-completa", true);
  await id("start").click(); await en("count"); await hacer("arriba"); await page.waitForTimeout(300); await foto("2-cuenta");
  await page.getByText("Lower your hands, then sign").waitFor(); await foto("3-bajar"); await hacer("reposo"); await page.getByText(/^Looking for/).waitFor(); await page.waitForTimeout(300); await foto("4-buscando");
  // M2 no reconoce todas las plantillas con cualquier cámara: si una falla, sale la siguiente
  for (let i = 0; i < 4; i++) { const w = await palabra(); await hacer(w); await page.locator("[data-testid=camera-stage]:is([data-state=success], [data-state=miss])").waitFor({ timeout: 20_000 }); if (await page.locator("[data-testid=camera-stage][data-state=success]").count()) break; await hacer("reposo"); await en("looking"); }
  await foto("5-acierto"); await foto("5-acierto-completa", true);
  await en("looking"); await hacer("sin cara"); await en("nohand"); await foto("6-sin-cara"); await hacer("reposo"); await en("looking"); await hacer((await palabra()) === "milk" ? "cow" : "milk"); await en("miss"); await foto("7-fallo"); await foto("7-fallo-completa", true);
  await id("pause").click(); await en("paused"); await page.waitForTimeout(400); await foto("8-pausa"); await foto("8-pausa-completa", true); await id("end").click(); await id("session-summary").waitFor(); await page.waitForTimeout(400); await foto("9-resumen"); await foto("9-resumen-completa", true);
}

mkdirSync(SALIDA, { recursive: true });
const nav = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const fallas = [];
try {
  const cola = TAMANOS.filter(([w]) => !SOLO_ANCHO || SOLO_ANCHO === w), tamano = async ([width, height]) => {
    const ctx = await nav.newContext({ viewport: { width, height }, permissions: ["camera"], ignoreHTTPSErrors: true });
    await ctx.addInitScript(() => { if (!localStorage.getItem("signseal.settings.v1")) localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: "woman", onboarded: true }, version: 0 })); });
    if (VERTICAL) await ctx.addInitScript(camaraVertical);
    if (SESION) {
      const page = await ctx.newPage();
      try {
        if (VELOCIDAD) { await page.goto(`${BASE}/progress`); await page.getByTestId("letter-times").waitFor(); await page.waitForTimeout(300); await page.evaluate(historia); }
        await page.goto(`${BASE}/practice/${SENAS ? `words${width === 1366 ? "?sign=ASLLEX:A_01_027" : ""}` : DELETREO ? "spell" : VELOCIDAD ? "speed" : "letters"}`);
        if (SENAS) { const b = page.getByTestId("words-download"), e = page.getByTestId("start"); await b.or(e).first().waitFor(); if (await b.count()) await b.getByRole("button").click(); await page.locator("[data-testid=start]:enabled").waitFor({ timeout: 120_000 }); }
        else await page.locator("[data-testid=sign-player][data-avatar=ready], [data-testid=show-me-how], [data-testid=how-it-works]").first().waitFor();
        await (SENAS ? senas : DELETREO ? deletreo : sesion)(page, async (n, fullPage = false) => { await page.screenshot({ path: path.join(SALIDA, `${n}-${width}x${height}.png`), fullPage }); for (const c of await page.evaluate(cortes)) fallas.push(`${n} ${width}x${height}: ${c}`); });
        if (VELOCIDAD) { await page.goto(`${BASE}/progress`); await page.getByTestId("times-speed").click(); await page.getByTestId("times-table").waitFor(); await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: path.join(SALIDA, `8-progress-${width}x${height}.png`), fullPage: true }); for (const c of await page.evaluate(cortes)) fallas.push(`progress ${width}x${height}: ${c}`); }
        console.log(`sesión ${width}x${height}`);
      } catch (e) { fallas.push(`sesión ${width}x${height}: ${String(e).split("\n")[0]}`); await page.screenshot({ path: path.join(SALIDA, `falla-${width}x${height}.png`) }).catch(() => {}); }
      await ctx.close(); return;
    }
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
        if (await page.getByTestId("sign-player").count()) await page.locator("[data-testid=sign-player][data-avatar=ready]").first().waitFor({ state: "attached", timeout: 60_000 });
        await page.waitForTimeout(1000);            // el motor da el primer estado de encuadre
        if (RUTAS || ESTADOS) await foto("", true); else { await foto(""); await foto("-completa", true); }
        if (RUTAS || ESTADOS || SOLO) for (const c of await page.evaluate(cortes)) fallas.push(`${nombre} ${width}x${height}: ${c}`);
        console.log(`${nombre} ${width}x${height}`);
      } catch (e) { fallas.push(`${nombre} ${width}x${height}: ${String(e).split("\n")[0]}`); await foto("-falla").catch(() => {}); }
      await page.close();
    }
    await ctx.close();
  };
  // en Letter speed las letras pasan rápido y el avatar se rehace con cada una: con dos sesiones a la vez, el motor se queda sin cuadros. Lo demás, dos tamaños a la vez: sin GPU, cada pantalla usa varios núcleos, y con cuatro avatares el motor deja de ver la mano. Las rutas, casi todas sin avatar, van de a cuatro
  await Promise.all(TAMANOS.slice(0, RUTAS ? 4 : VELOCIDAD || DELETREO || SENAS ? 1 : 2).map(async () => { while (cola.length) await tamano(cola.shift()); }));
} finally { await nav.close(); }
if (fallas.length) { console.error(`Fallas:\n${fallas.join("\n")}`); process.exitCode = 1; }
