// Paridad (b): el navegador sin interfaz (Chromium de Playwright) corre el código real de packages/vision sobre los
// frames PNG de prep.py. Sin capturas, vídeo ni trazas (los frames tienen personas). Frames servidos por intercepción.
// Uso: node tools/parity/run.mjs --frames <tmp> [--out tools/parity/out] [--url http://localhost:5173]
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const req = createRequire(path.join(HERE, "../../apps/web/package.json"));
const { chromium } = req("@playwright/test");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const FRAMES = path.resolve(arg("frames")), OUT = path.resolve(arg("out", path.join(HERE, "out"))), URL_ = arg("url", "http://localhost:5173");
const NAV = path.join(OUT, "navegador");
fs.mkdirSync(NAV, { recursive: true });
const videos = JSON.parse(fs.readFileSync(path.join(FRAMES, "videos.json"), "utf8"));

const DELEGATE = process.env.PARITY_DELEGATE === "GPU" ? "GPU" : "CPU";
// GPU: Chromium sin interfaz usa SwiftShader salvo que se pida la GPU real (ANGLE/Vulkan)
const browser = await chromium.launch({ args: DELEGATE === "GPU" ? ["--enable-gpu", "--use-angle=vulkan", "--enable-features=Vulkan"] : [] });
const ctx = await browser.newContext();          // sin recordVideo ni tracing
const page = await ctx.newPage();
const CORS = { "Cross-Origin-Resource-Policy": "same-origin" };
await page.route("**/__parity_frames/**", (r) => {
  const rel = decodeURIComponent(new URL(r.request().url()).pathname.replace("/__parity_frames/", ""));
  const f = path.join(FRAMES, rel);
  if (!f.startsWith(FRAMES) || !fs.existsSync(f)) return r.fulfill({ status: 404 });
  return r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { "Content-Type": "image/png", ...CORS } });
});
await page.route("**/__parity_out/**", async (r) => {
  const id = path.basename(new URL(r.request().url()).pathname);
  fs.writeFileSync(path.join(NAV, `${id}.f32`), r.request().postDataBuffer());
  return r.fulfill({ status: 200, body: "ok", headers: CORS });
});
page.on("console", (m) => { if (m.type() === "error") console.error("[page]", m.text()); });
await page.goto(`${URL_}/parity.html?delegate=${DELEGATE}`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 60000 });
const timing = {};
for (const v of videos) {
  timing[v.id] = await page.evaluate((vv) => window.runVideo(vv), v);
  console.log(v.id, v.n_frames, timing[v.id].toFixed(1), "ms/frame");
}
const renderer = await page.evaluate(() => { const c = document.createElement("canvas").getContext("webgl2"); const e = c?.getExtension("WEBGL_debug_renderer_info"); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; });
const env = { chromium: browser.version(), playwright: req("@playwright/test/package.json").version, delegate_pedido: DELEGATE,
  delegate: await page.evaluate(() => window.delegate), webgl: renderer, ms_per_frame: timing,
  codigo: "packages/vision (VisionClient + vision.worker.ts) + @signseal/asl-core adapter" };
fs.writeFileSync(path.join(NAV, "entorno.json"), JSON.stringify(env, null, 1));
await browser.close();
