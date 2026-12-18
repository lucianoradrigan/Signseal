// Capturas I4 (personajes cómic, clips limpios). Uso: node scripts/shots_i4.mjs <dir> [base] ; ONLY=letters|words|ui|quick
import { chromium } from "@playwright/test";
import fs from "node:fs";
const OUT = process.argv[2], BASE = process.argv[3] ?? "http://localhost:5173";
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] });
const errs = [];
async function page(view, w = 1440, h = 1000) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, ignoreHTTPSErrors: true });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await p.addInitScript((v) => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: v, onboarded: true }, version: 0 })), view);
  return p;
}
const ready = (p) => p.waitForFunction(() => ["ready", "error"].includes(document.querySelector("[data-testid=sign-player]")?.getAttribute("data-avatar") ?? ""), null, { timeout: 60000 });
const shot = async (p, f) => { await p.getByTestId("sign-player").evaluate((e) => e.scrollIntoView({ block: "center" })); await p.getByTestId("sign-player").locator("canvas").screenshot({ path: f }); };
const ONLY = process.env.ONLY ?? "quick";
const views = (process.env.VIEWS ?? "woman,man").split(",");
if (ONLY === "quick") for (const view of views) {
  const p = await page(view);
  await p.goto(`${BASE}/look-up?q=${process.env.Q ?? "A"}`); await ready(p); await p.waitForTimeout(1200);
  await p.getByTestId("play").click(); await p.waitForTimeout(300);
  for (const k of (process.env.KEYS ?? "0,1").split(",").map(Number)) {
    await p.getByRole("slider", { name: "Position" }).evaluate((el, v) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; s.call(el, String(v)); el.dispatchEvent(new Event("input", { bubbles: true })); }, k);
    await p.waitForTimeout(400);
    await shot(p, `${OUT}/quick_${view}_${k}.png`);
    if (process.env.HANDS) { await p.getByTestId("cam-hands").click(); await p.waitForTimeout(600); await shot(p, `${OUT}/quick_${view}_${k}_hands.png`); await p.getByRole("button", { name: "Whole body" }).click(); }
  }
  console.log(view, await p.getByTestId("sign-player").getAttribute("data-avatar"), await p.getByTestId("sign-player").getAttribute("data-clip"));
  await p.context().close();
}
const setPos = async (p, v) => { await p.getByRole("slider", { name: "Position" }).evaluate((el, x) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; s.call(el, String(x)); el.dispatchEvent(new Event("input", { bubbles: true })); }, v); await p.waitForTimeout(450); };
const maxPos = async (p) => Number(await p.getByRole("slider", { name: "Position" }).getAttribute("max"));
const pause = async (p) => { if ((await p.getByTestId("sign-player").getAttribute("data-playing")) === "1") await p.getByTestId("play").click(); };
// (c) primeros planos de mano: frente y lado
if (ONLY === "hands") for (const view of views) {
  const p = await page(view);
  for (const L of "ASTMNEIYKPGQBC5O".split("")) {
    const q = L === "5" ? "five" : L;
    if (L === "5") continue;               // "5" no es letra: se toma de la palabra MOTHER (forma 5) más abajo
    await p.goto(`${BASE}/look-up?q=${q}`); await ready(p); await p.waitForTimeout(600); await pause(p);
    await setPos(p, Math.round((await maxPos(p)) / 2));
    await p.getByTestId("cam-hands").click(); await p.waitForTimeout(700);
    await shot(p, `${OUT}/c_${view}_${L}_front.png`);
    for (let r = 0; r < 4; r++) await p.getByRole("button", { name: "Rotate right" }).click();
    await p.waitForTimeout(500); await shot(p, `${OUT}/c_${view}_${L}_side.png`);
  }
  await p.goto(`${BASE}/look-up?q=mom`); await ready(p); await p.waitForTimeout(600); await pause(p);
  await setPos(p, 16); await p.getByTestId("cam-hands").click(); await p.waitForTimeout(700); await shot(p, `${OUT}/c_${view}_5_front.png`);
  for (let r = 0; r < 4; r++) await p.getByRole("button", { name: "Rotate right" }).click();
  await p.waitForTimeout(500); await shot(p, `${OUT}/c_${view}_5_side.png`);
  await p.context().close(); console.log("manos", view);
}
// (d) palabras a 3 momentos, (e) J y Z
if (ONLY === "words") for (const view of views) {
  const p = await page(view);
  for (const w of ["hello", "thank you", "please", "yes", "no", "mom", "dad", "happy", "eat", "drink", "J", "Z"]) {
    await p.goto(`${BASE}/look-up?q=${encodeURIComponent(w)}`); await ready(p); await p.waitForTimeout(600); await pause(p);
    const m = await maxPos(p);
    for (const [k, f] of [[0, 0.3], [1, 0.5], [2, 0.7]]) { await setPos(p, Math.round(m * f)); await shot(p, `${OUT}/d_${view}_${w.replace(" ", "_")}_${k}.png`); }
    console.log(view, w, await p.getByTestId("sign-player").getAttribute("data-clip"), m + 1);
  }
  await p.context().close();
}
// (f) Look up a 1440 y 390; (g) comparación con I3 (misma pose: HELLO al 50 %)
if (ONLY === "ui") {
  for (const view of views) for (const [w, h] of [[1440, 1000], [390, 844]]) {
    const p = await page(view, w, h);
    await p.goto(`${BASE}/look-up`); await ready(p); await p.waitForTimeout(1500);
    await p.screenshot({ path: `${OUT}/f_lookup_${view}_${w}.png` }); await p.context().close();
  }
  for (const view of views) for (const v of [view, `${view}_i3`]) {
    const p = await page(v);
    await p.goto(`${BASE}/look-up?q=thank%20you&debug=1`); await ready(p); await p.waitForTimeout(600); await pause(p);
    await setPos(p, 20); await shot(p, `${OUT}/g_${v}_thankyou.png`); await p.context().close();
  }
}
console.log("errores:", errs.filter((e) => !/502/.test(e)).slice(0, 5));
await b.close();
