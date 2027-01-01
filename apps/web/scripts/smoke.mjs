// pnpm smoke (I3.1): menos de un minuto. Comprueba que el avatar 3D se descarga, se ve y se mueve en el sitio que está corriendo,
// con los avatares activos (/models/avatar_asl_*.glb, si están) y con los públicos (?avatar=legacy); y que la página llega con
// la política de contenido y no pide nada a otro origen.
// Uso: pnpm smoke [url]   (por defecto https://localhost; p. ej. pnpm smoke http://localhost:5173)
// No guarda capturas: lee los píxeles del lienzo en memoria. Sale con código 1 si algo falla.
import { createHash } from "node:crypto";
import { chromium } from "@playwright/test";
const BASE = process.argv[2] ?? process.env.SIGNSEAL_SMOKE_BASE ?? "https://localhost";
const ORIGIN = new URL(BASE).origin;
const t0 = Date.now();
const b = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] });
let fails = 0;
const say = (ok, msg) => { console.log(`${ok ? "OK  " : "FAIL"} ${msg}`); if (!ok) fails++; };
async function stats(page, a, c) {
  return page.evaluate(async ([a64, b64]) => {
    // sin fetch(data:…): la política de contenido lo bloquea
    const load = async (s) => { const bm = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (x) => x.charCodeAt(0))]));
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
const ASL = { woman: "/models/avatar_asl_mujer_r2.glb", man: "/models/avatar_asl_hombre_r2.glb" };
const COMIC = { woman: "/avatars/woman_comic.glb", man: "/avatars/man_comic.glb" };
const probe = await b.newContext({ ignoreHTTPSErrors: true });
const there = await Promise.all(Object.values(ASL).map(async (u) => { const r = await probe.request.head(BASE + u); return r.ok() && !/text\/html/.test(r.headers()["content-type"] ?? ""); }));
const active = there.every(Boolean);
const csp = (await probe.request.get(`${BASE}/`)).headers()["content-security-policy"] ?? "";
say(/connect-src 'self' blob:(;|$)/.test(csp), `Content-Security-Policy ${csp ? "limits connections to this site" : "is missing"}`);
await probe.close();
if (!active) console.log("NOTE the private avatars are not on this site: only the public ones are tested");

async function check(view, set) {
  const name = `${view} (${set})`, want = (set === "active" ? ASL : COMIC)[view];
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  const errors = [], warns = [], outside = [];
  // el Chromium de la prueba no confía en la CA local de Caddy: el registro del service worker falla solo aquí
  // (con la CA instalada en el navegador de la persona no ocurre) → aviso, no fallo
  const SSL = /SSL certificate error/;
  page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) (SSL.test(m.text()) ? warns : errors).push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
  ctx.on("request", (r) => { if (/^(https?|wss?):/.test(r.url()) && new URL(r.url()).origin !== ORIGIN) outside.push(r.url()); });
  await page.addInitScript((v) => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: v, onboarded: true }, version: 0 })), view);
  try {
    const glb = page.waitForResponse((r) => r.request().method() === "GET" && new URL(r.url()).pathname.endsWith(".glb"), { timeout: 20000 });
    glb.catch(() => {});
    await page.goto(`${BASE}/look-up${set === "legacy" ? "?avatar=legacy" : ""}`, { timeout: 20000 });
    const r = await glb, path = new URL(r.url()).pathname;
    say(r.status() === 200 && path === want, `${name}: ${path} HTTP ${r.status()} sha256 ${createHash("sha256").update(await r.body()).digest("hex").slice(0, 12)}${path === want ? "" : ` (expected ${want})`}`);
    const player = page.getByTestId("sign-player");
    await player.waitFor({ timeout: 20000 });
    await page.waitForFunction(() => ["ready", "error"].includes(document.querySelector("[data-testid=sign-player]")?.getAttribute("data-avatar") ?? ""), null, { timeout: 30000 });
    const st = await player.getAttribute("data-avatar");
    say(st === "ready", `${name}: avatar ${st}${st === "error" ? ` — ${await page.getByTestId("avatar-error").innerText()}` : ""}`);
    const canvas = player.locator("canvas"); await canvas.scrollIntoViewIfNeeded(); await page.waitForTimeout(800);
    const s1 = await canvas.screenshot(); await page.waitForTimeout(500); const s2 = await canvas.screenshot();
    const m = await stats(page, s1, s2);
    say(m.fg > 0.05, `${name}: visible (${(m.fg * 100).toFixed(1)} % of the centre is the signer; need > 5 %)`);
    say(m.changed > 0.002, `${name}: moving (${(m.changed * 100).toFixed(2)} % changed in 0.5 s; need > 0.2 %)`);
    say(errors.length === 0, `${name}: console ${errors.length ? errors.join(" | ") : "clean"}`);
    say(outside.length === 0, `${name}: requests to other sites: ${outside.length ? outside.join(" ") : "none"}`);
    if (warns.length) console.log(`WARN ${name}: ${warns[0]} (test browser does not trust the local CA; harmless)`);
  } catch (e) { say(false, `${name}: ${e.message.split("\n")[0]}`); }
  await ctx.close();
}
for (const set of active ? ["active", "legacy"] : ["legacy"]) for (const view of ["woman", "man"]) await check(view, set);
await b.close();
console.log(`${fails ? "FAILED" : "PASSED"} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(fails ? 1 : 0);
