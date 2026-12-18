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
console.log("errores:", errs.slice(0, 5));
await b.close();
