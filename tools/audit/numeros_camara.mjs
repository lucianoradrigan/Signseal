#!/usr/bin/env node
// Puntos de las fotos de ASL-HG (CC BY 4.0) por el camino de la app, para el clasificador de números (N09; la regla está en D-PN-20). Chromium corre el VisionClient de
// verdad: cada foto se pega en un cuadro de 960×540, en el recuadro de fábrica, y se manda la parte que mandaría `lookAt`. Un cuadro vacío y la foto 6 veces; quedan los 5 últimos.
//   node tools/audit/numeros_camara.mjs [--paginas 6]     (~22 min con 7 páginas; abre su propio Vite en 5184)
// Escribe fuera de git, en derived/numeros_n09/puntos/. Las fotos van a una carpeta temporal que se borra siempre. P5 y P10 no se leen: los descarta numeros_camara.py.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const RAIZ = path.resolve(import.meta.dirname, "../.."), WEB = path.join(RAIZ, "apps/web"), { chromium } = createRequire(path.join(WEB, "package.json"))("@playwright/test");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; }, PUERTO = 5184, N = +arg("paginas", "6"), LOTE = 100;
const SAL = path.join(process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset", "derived/numeros_n09/puntos"), TMP = fs.mkdtempSync(path.join(fs.existsSync("/dev/shm") ? "/dev/shm" : os.tmpdir(), "signseal-numeros-"));
let vite, nav;
try {
  execFileSync(process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python", ["-I", path.join(RAIZ, "tools/audit/numeros_camara.py"), "fotos", TMP], { stdio: "inherit" });
  const items = JSON.parse(fs.readFileSync(path.join(TMP, "items.json"), "utf8")), lotes = Array.from({ length: Math.ceil(items.length / LOTE) }, (_, i) => i), puntos = new Float32Array(items.length * 5 * 63).fill(NaN), lado = new Array(items.length);
  vite = spawn(process.execPath, [path.join(WEB, "node_modules/vite/bin/vite.js"), "--port", String(PUERTO), "--strictPort"], { cwd: WEB, stdio: "ignore" });
  for (let i = 0; ; i++) { try { if ((await fetch(`http://localhost:${PUERTO}/parity.html`)).ok) break; } catch { /* arrancando */ } if (i > 100) throw new Error("Vite no arrancó"); await new Promise((r) => setTimeout(r, 200)); }
  nav = await chromium.launch(); const t0 = Date.now(); let hechos = 0;
  const pagina = async () => {
    const page = await (await nav.newContext()).newPage(); page.on("pageerror", (e) => console.error("[página]", e.message));
    await page.route("**/__foto/**", (r) => r.fulfill({ status: 200, body: fs.readFileSync(path.join(TMP, path.basename(new URL(r.request().url()).pathname))), headers: { "Content-Type": "image/jpeg", "Cross-Origin-Resource-Policy": "same-origin" } }));
    await page.goto(`http://localhost:${PUERTO}/parity.html`);
    await page.evaluate(async ({ vision, roi }) => {
      const V = await import(/* @vite-ignore */ vision), { presetRoi } = await import(/* @vite-ignore */ roi), rt = await V.createVisionRuntime("hand"), W = 960, H = 540;
      const c = new OffscreenCanvas(W, H), g = c.getContext("2d"); let ts = 0, seq = 0, listo; rt.vision.onLandmarks((o) => listo(o));
      const manda = async (r, cut) => { const p = new Promise((ok) => { listo = ok; }); rt.vision.send(await createImageBitmap(c, cut.x, cut.y, cut.w, cut.h, { resizeWidth: cut.w, resizeHeight: cut.h, resizeQuality: "medium" }), ts += 1000 / 30, cut.w, cut.h, ++seq); const o = await p, h = o.hand;
        for (let j = 0; j < 63; j += 3) { h[j] = cut.x / W + (h[j] * cut.w) / W; h[j + 1] = cut.y / H + (h[j + 1] * cut.h) / H; h[j + 2] *= cut.w / W; } return o; };      // como `place` en letters.ts
      const vacio = () => { g.fillStyle = "#9a9a96"; g.fillRect(0, 0, W, H); };
      window.__lote = async (lista) => {
        const P = [], L = [];
        for (const { foto, px, espejo } of lista) {
          const box = presetRoi("laptop", { w: W, h: H }, espejo ? "left" : "right"), r = V.lookAt(box, W, H), cut = { x: Math.round(r.x * W), y: Math.round(r.y * H), w: Math.round(r.w * W), h: Math.round(r.h * H) };
          const im = await createImageBitmap(await (await fetch(`/__foto/${foto}`)).blob()), x = Math.round((box.x + box.w / 2) * W - px / 2), y = Math.round((box.y + box.h / 2) * H - px / 2);
          vacio(); await manda(r, cut);
          g.save(); if (espejo) { g.translate(2 * x + px, 0); g.scale(-1, 1); } g.imageSmoothingQuality = "high"; g.drawImage(im, x, y, px, px); g.restore(); im.close();
          let o; for (let k = 0; k < 6; k++) { o = await manda(r, cut); if (k) P.push(...o.hand); } L.push(o.handLabel);
        }
        return { P: P.map((v) => (v === v ? v : null)), L };
      };
    }, { vision: `/@fs${path.join(RAIZ, "packages/vision/src/index.ts")}`, roi: "/src/lib/roi.ts" });
    for (let k; (k = lotes.shift()) !== undefined;) {
      const lista = items.slice(k * LOTE, (k + 1) * LOTE), { P, L } = await page.evaluate((l) => window.__lote(l), lista);
      P.forEach((v, i) => { puntos[k * LOTE * 315 + i] = v ?? NaN; }); L.forEach((v, i) => { lado[k * LOTE + i] = v; });
      hechos += lista.length; if (hechos % 2000 < LOTE) console.log(hechos, "de", items.length, `${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
  };
  await Promise.all(Array.from({ length: N }, pagina));
  fs.mkdirSync(SAL, { recursive: true });
  fs.writeFileSync(path.join(SAL, "puntos.f32"), Buffer.from(puntos.buffer));
  fs.writeFileSync(path.join(SAL, "items.json"), JSON.stringify({ chromium: nav.version(), cuadro: [960, 540], items: items.map((x, i) => ({ ...x, foto: undefined, lado: lado[i] ?? null })) }));
  console.log(items.length, "fotos en", ((Date.now() - t0) / 1000).toFixed(0), "s ·", SAL);
} finally { await nav?.close(); vite?.kill(); fs.rmSync(TMP, { recursive: true, force: true }); }
