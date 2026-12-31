/**
 * Capturas de /dev/sentences con los dos avatares, para mirarlas: la página entera y nueve momentos de la oración, para armar una lámina.
 * Uso: node tools/audit/gramatica_capturas.mjs <carpeta> "oración" ["oración" …]     (con `pnpm dev` abierto; usa la tarjeta gráfica)
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(new URL("../../apps/web/package.json", import.meta.url))("@playwright/test");
const [dir, ...oraciones] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] });
await Promise.all(["woman", "man"].map(async (quien) => {
  const c = await b.newContext({ viewport: { width: 1100, height: 2600 }, reducedMotion: "reduce" }), p = await c.newPage(), errores = []; p.on("pageerror", (e) => errores.push(e.message));
  await p.goto("http://localhost:5173/dev/sentences"); await p.getByTestId("sign-player").waitFor();
  for (const [k, t] of oraciones.entries()) {
    await p.getByTestId("sentence-input").fill(t); await p.getByTestId("sentence-go").click(); await p.waitForTimeout(300);
    await p.getByTestId("view-select").selectOption(quien); await p.locator('[data-testid="sign-player"][data-avatar="ready"]').waitFor({ timeout: 60000 }); await p.waitForTimeout(500);
    const n = String(k + 1).padStart(2, "0"), señas = await p.getByTestId("gloss").locator("li").allTextContents(), lienzo = p.getByTestId("sign-player").locator("canvas").first();
    if (quien === "woman") await p.screenshot({ path: path.join(dir, `${n}_pagina.png`), fullPage: true });
    // nueve momentos repartidos por la oración
    const barra = p.getByTestId("sign-player").locator('input[type="range"]').first(), fin = Number(await barra.getAttribute("max"));
    for (let i = 0; i < 9; i++) { await barra.fill(String(Math.round((fin * (i + 0.9)) / 9.8))); await p.waitForTimeout(350); await lienzo.screenshot({ path: path.join(dir, `${n}_${quien}_${i}.png`) }); }
    if (quien === "woman") console.log(`${n} ${t} · ${señas.join(" ")}`);
  }
  if (errores.length) console.log(quien, "errores:", errores); await c.close();
}));
await b.close();
