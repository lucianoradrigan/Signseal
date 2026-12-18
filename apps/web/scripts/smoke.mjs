// pnpm smoke (I3.1): ~20 s. Comprueba que el avatar 3D se descarga, se ve y se mueve en el sitio que está corriendo.
// Uso: pnpm smoke [url]   (por defecto https://localhost; p. ej. pnpm smoke http://localhost:5173)
// No guarda capturas: lee los píxeles del lienzo en memoria. Sale con código 1 si algo falla.
import { chromium } from "@playwright/test";
const BASE = process.argv[2] ?? process.env.SIGNSEAL_SMOKE_BASE ?? "https://localhost";
const t0 = Date.now();
const b = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] });
let fails = 0;
const say = (ok, msg) => { console.log(`${ok ? "OK  " : "FAIL"} ${msg}`); if (!ok) fails++; };
async function stats(page, a, c) {
  return page.evaluate(async ([a64, b64]) => {
    const load = async (s) => { const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
      const cv = new OffscreenCanvas(bm.width, bm.height), g = cv.getContext("2d"); g.drawImage(bm, 0, 0); return g.getImageData(0, 0, bm.width, bm.height); };
    const A = await load(a64), B = await load(b64), W = A.width, H = A.height, bg = [0, 1, 2].map((k) => A.data[(2 * W + 2) * 4 + k]);
    let fg = 0, ch = 0, n = 0;
    for (let y = Math.floor(H * 0.15); y < Math.floor(H * 0.95); y++) for (let x = Math.floor(W * 0.2); x < Math.floor(W * 0.8); x++) {
      const i = (y * W + x) * 4; n++;
      if (Math.abs(A.data[i] - bg[0]) + Math.abs(A.data[i + 1] - bg[1]) + Math.abs(A.data[i + 2] - bg[2]) > 60) fg++;
      if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 30) ch++;
    }
    return { fg: fg / n, changed: ch / n };
  }, [a.toString("base64"), c.toString("base64")]);
}
console.log(`SignSeal smoke → ${BASE}`);
for (const view of ["woman", "man"]) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  const errors = [], warns = [];
  // el Chromium de la prueba no confía en la CA local de Caddy: el registro del service worker falla solo aquí
  // (con la CA instalada en el navegador de la persona no ocurre) → aviso, no fallo
  const SSL = /SSL certificate error/;
  page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) (SSL.test(m.text()) ? warns : errors).push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript((v) => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: v, onboarded: true }, version: 0 })), view);
  try {
    const glb = page.waitForResponse((r) => new RegExp(`/avatars/${view}(_comic)?\\.glb$`).test(r.url()), { timeout: 20000 });
    await page.goto(`${BASE}/look-up`, { timeout: 20000 });
    const r = await glb;
    say(r.status() === 200, `${view}: GLB HTTP ${r.status()} (${r.headers()["content-length"] ?? "?"} bytes)`);
    const player = page.getByTestId("sign-player");
    await player.waitFor({ timeout: 20000 });
    await page.waitForFunction(() => ["ready", "error"].includes(document.querySelector("[data-testid=sign-player]")?.getAttribute("data-avatar") ?? ""), null, { timeout: 30000 });
    const st = await player.getAttribute("data-avatar");
    say(st === "ready", `${view}: avatar ${st}${st === "error" ? ` — ${await page.getByTestId("avatar-error").innerText()}` : ""}`);
    const canvas = player.locator("canvas"); await canvas.scrollIntoViewIfNeeded(); await page.waitForTimeout(800);
    const s1 = await canvas.screenshot(); await page.waitForTimeout(500); const s2 = await canvas.screenshot();
    const m = await stats(page, s1, s2);
    say(m.fg > 0.05, `${view}: visible (${(m.fg * 100).toFixed(1)} % of the centre is the signer; need > 5 %)`);
    say(m.changed > 0.002, `${view}: moving (${(m.changed * 100).toFixed(2)} % changed in 0.5 s; need > 0.2 %)`);
    say(errors.length === 0, `${view}: console ${errors.length ? errors.join(" | ") : "clean"}`);
    if (warns.length) console.log(`WARN ${view}: ${warns[0]} (test browser does not trust the local CA; harmless)`);
  } catch (e) { say(false, `${view}: ${e.message.split("\n")[0]}`); }
  await ctx.close();
}
await b.close();
console.log(`${fails ? "FAILED" : "PASSED"} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(fails ? 1 : 0);
