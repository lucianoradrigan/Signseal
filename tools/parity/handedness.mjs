// I2.8 (D-I1-12): corre HandLandmarker JS (código real de packages/vision) sobre los frames de handedness.py y
// devuelve la etiqueta Left/Right por frame. Sin capturas, vídeo ni trazas. Uso: node handedness.mjs --frames <tmp>
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const HERE = path.dirname(new URL(import.meta.url).pathname);
const req = createRequire(path.join(HERE, "../../apps/web/package.json"));
const { chromium } = req("@playwright/test");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const FRAMES = path.resolve(arg("frames")), URL_ = arg("url", "http://localhost:5173");
const videos = JSON.parse(fs.readFileSync(path.join(FRAMES, "videos.json"), "utf8"));
const browser = await chromium.launch();
const page = await (await browser.newContext()).newPage();
await page.route("**/__parity_frames/**", (r) => {
  const f = path.join(FRAMES, decodeURIComponent(new URL(r.request().url()).pathname.replace("/__parity_frames/", "")));
  if (!f.startsWith(FRAMES) || !fs.existsSync(f)) return r.fulfill({ status: 404 });
  return r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { "Content-Type": "image/png", "Cross-Origin-Resource-Policy": "same-origin" } });
});
await page.goto(`${URL_}/parity.html`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
const out = {};
for (const v of videos) {
  // una página nueva por vídeo: los workers de MediaPipe no liberan la memoria WASM al cerrarse y tras ~25 vídeos fallan
  await page.goto(`${URL_}/parity.html`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
  out[v.id] = await page.evaluate((vv) => window.runHandLabels(vv), v); process.stdout.write(".");
}
fs.writeFileSync(path.join(FRAMES, "labels.json"), JSON.stringify(out));
await browser.close();
console.log(" ok");
