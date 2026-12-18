// Capturas I3.1 (solo avatares e interfaz; sin cámara). Uso: node scripts/shots_i3_1.mjs <dir> [base]
import { chromium } from "@playwright/test";
import fs from "node:fs";
const OUT = process.argv[2], BASE = process.argv[3] ?? "https://localhost";
fs.mkdirSync(`${OUT}/raw`, { recursive: true });
const b = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] });
async function page(view, w = 1440, h = 1000, reduce = true) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: reduce ? "reduce" : "no-preference", ignoreHTTPSErrors: true });
  const p = await ctx.newPage();
  await p.addInitScript((v) => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: v, onboarded: true }, version: 0 })), view);
  return p;
}
const ready = (p) => p.waitForFunction(() => ["ready", "error"].includes(document.querySelector("[data-testid=sign-player]")?.getAttribute("data-avatar") ?? ""), null, { timeout: 60000 });
const shot = async (p, f) => { await p.getByTestId("sign-player").evaluate((e) => e.scrollIntoView({ block: "center" })); await p.getByTestId("sign-player").locator("canvas").screenshot({ path: f }); };
const only = process.env.ONLY;
// Fase 4: factor de mano × (A de frente, A de lado, "thank you" en el mentón)
if (!only || only === "hand") for (const view of ["woman", "man"]) {
  const p = await page(view);
  for (const k of ["1.0", "1.1", "1.2", "1.3"]) {
    await p.goto(`${BASE}/look-up?q=A&hand=${k}`); await ready(p); await p.waitForTimeout(500);
    await p.getByTestId("next-key").click(); await p.getByTestId("cam-hands").click(); await p.waitForTimeout(500);
    await shot(p, `${OUT}/raw/hand_${view}_${k}_A_front.png`);
    for (let r = 0; r < 3; r++) await p.getByRole("button", { name: "Rotate right" }).click();
    await p.waitForTimeout(400); await shot(p, `${OUT}/raw/hand_${view}_${k}_A_side.png`);
    await p.goto(`${BASE}/look-up?q=thank%20you&hand=${k}`); await ready(p); await p.waitForTimeout(500);
    await p.getByTestId("next-key").click(); await p.waitForTimeout(400);
    await shot(p, `${OUT}/raw/hand_${view}_${k}_thankyou.png`);
  }
  await p.context().close(); console.log("mano", view);
}
if (!only || only === "ui") {
  // Look up (ejemplo "hello", sin texto) con Woman y Man a 1440 y 390
  for (const view of ["woman", "man"]) for (const [w, h] of [[1440, 1000], [390, 844]]) {
    const p = await page(view, w, h, false);
    await p.goto(`${BASE}/look-up`); await ready(p); await p.waitForTimeout(1500);
    await p.screenshot({ path: `${OUT}/raw/lookup_${view}_${w}.png`, fullPage: false });
    await p.context().close();
  }
  // 3 momentos de "thank you" con cada avatar
  for (const view of ["woman", "man"]) {
    const p = await page(view);
    await p.goto(`${BASE}/look-up?q=thank%20you`); await ready(p); await p.waitForTimeout(500);
    for (let k = 0; k < 3; k++) { await shot(p, `${OUT}/raw/sign_${view}_${k}.png`); await p.getByTestId("next-key").click(); await p.waitForTimeout(400); }
    await p.context().close();
  }
  // mensaje de error de carga
  const p = await page("woman");
  await p.route("**/avatars/woman.glb", (r) => r.fulfill({ status: 404, body: "" }));
  await p.goto(`${BASE}/look-up`); await ready(p); await p.waitForTimeout(500);
  await shot(p, `${OUT}/raw/error.png`);
  await p.goto(`${BASE}/status`); await p.waitForTimeout(2500);
  await p.getByText("3D signers").scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/raw/status.png` });
  await p.context().close(); console.log("ui");
}
await b.close();
