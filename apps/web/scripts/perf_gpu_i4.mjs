// I4: fps del reproductor con GPU real (headless, ANGLE GL) para Woman y Man con una palabra limpia y una letra.
// Uso: node scripts/perf_gpu_i4.mjs [base] → agrega "gpu" a docs/rendimiento_i4.json
import { chromium } from "@playwright/test";
import fs from "node:fs";
const BASE = process.argv[2] ?? "http://localhost:5173";
const b = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] });
const res = {};
for (const view of ["woman", "man"]) for (const q of ["hello", "abc"]) {
  const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  await p.addInitScript((v) => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: v, onboarded: true }, version: 0 })), view);
  await p.goto(`${BASE}/look-up?q=${q}`);
  await p.waitForFunction(() => document.querySelector("[data-testid=sign-player]")?.getAttribute("data-avatar") === "ready", null, { timeout: 60000 });
  await p.waitForTimeout(1000);
  const fps = await p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = (t) => { n++; if (t - t0 < 5000) requestAnimationFrame(f); else res((n * 1000) / (t - t0)); }; requestAnimationFrame(f); }));
  res[`${view}_${q}`] = Math.round(fps * 10) / 10;
  await p.context().close();
}
await b.close();
const f = "../../docs/rendimiento_i4.json", r = JSON.parse(fs.readFileSync(f, "utf8"));
r.gpu = { modo: "headless con GPU real (--enable-gpu --use-angle=gl)", fps_raf_5s: res };
fs.writeFileSync(f, JSON.stringify(r, null, 2) + "\n");
console.log(res);
