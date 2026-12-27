#!/usr/bin/env node
// Comprueba el banco de palabras contra el navegador (D-PN-13.16 y .19): Chromium reproduce videos de PopSign (CC BY 4.0) en tiempo real y corre
// el `WordsEngine`, el Holistic y el ORT de la app. Guarda, fuera de git, los puntos y la hora de cada cuadro que procesó; el banco los repite en Node.
//   node tools/audit/palabras_navegador.mjs [--por-grupo 2] [--repeticiones 8] [--gpu]      (~4 min con 32 videos; abre su propio Vite en 5183)
//   … --por-grupo 0    solo R5: el video de BOOK de las E2E, repetido (~1,5 min); escribe en navegador_r5/
// Sin capturas ni trazas. Los videos van a una carpeta temporal que se borra siempre.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const RAIZ = path.resolve(import.meta.dirname, "../.."), WEB = path.join(RAIZ, "apps/web"), { chromium } = createRequire(path.join(WEB, "package.json"))("@playwright/test");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; }, GPU = process.argv.includes("--gpu"), PUERTO = 5183;
const SAL = path.join(RAIZ, "tools/audit/out/palabras", (GPU ? "navegador_gpu" : "navegador") + (+arg("por-grupo", "2") ? "" : "_r5")), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "signseal-palabras-"));
fs.rmSync(SAL, { recursive: true, force: true }); fs.mkdirSync(SAL, { recursive: true });
let vite, nav;
try {
  execFileSync(process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python", [path.join(RAIZ, "tools/audit/palabras_video.py"), "--navegador", TMP, "--por-grupo", arg("por-grupo", "2")], { stdio: ["ignore", "inherit", "inherit"] });
  const videos = JSON.parse(fs.readFileSync(path.join(TMP, "videos.json"), "utf8"));
  vite = spawn(process.execPath, [path.join(WEB, "node_modules/vite/bin/vite.js"), "--port", String(PUERTO), "--strictPort"], { cwd: WEB, stdio: "ignore" });
  for (let i = 0; ; i++) { try { if ((await fetch(`http://localhost:${PUERTO}/parity.html`)).ok) break; } catch { /* arrancando */ } if (i > 100) throw new Error("Vite no arrancó"); await new Promise((r) => setTimeout(r, 200)); }
  nav = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", ...(GPU ? ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] : [])] });
  const page = await (await nav.newContext()).newPage(), CORP = { "Cross-Origin-Resource-Policy": "same-origin" };
  page.on("pageerror", (e) => console.error("[página]", e.message));
  await page.route("**/__palabras/**", (r) => { const f = path.join(TMP, path.basename(new URL(r.request().url()).pathname)); return r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { "Content-Type": "video/webm", ...CORP } }); });
  await page.route("**/__puntos/**", (r) => { fs.writeFileSync(path.join(SAL, path.basename(new URL(r.request().url()).pathname)), r.request().postDataBuffer()); return r.fulfill({ status: 200, body: "ok", headers: CORP }); });
  await page.goto(`http://localhost:${PUERTO}/parity.html`);
  await page.evaluate(async ({ vision }) => {
    const V = await import(/* @vite-ignore */ vision), rt = await V.createRuntime("words");
    // una cámara nunca vuelve atrás: cada video sigue el reloj del anterior. Si no, el worker le daría a MediaPipe cuadros separados por 1 ms y su suavizado los deformaría
    let base = 0, ultima = 0; const manda = rt.vision.send.bind(rt.vision); rt.vision.send = (bmp, ts, w, h, seq) => { ultima = base + ts; manda(bmp, ultima, w, h, seq); };
    /** Un intento: empieza a escuchar en el segundo `desde` y devuelve lo que diría la app, con los cuadros que alcanzó a procesar. */
    window.__intento = async (archivo, objetivo, desde, nombre) => {
      const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.src = `/__palabras/${archivo}`; document.body.append(v);
      await new Promise((ok, mal) => { v.oncanplaythrough = ok; v.onerror = () => mal(new Error(`no se pudo abrir ${archivo}`)); });
      if (desde) { v.currentTime = desde; await new Promise((ok) => { v.onseeked = ok; }); }
      rt.meter.reset(); base = ultima + 1000 - desde * 1000; const cero = base;
      const e = new V.WordsEngine(rt, { width: v.videoWidth, height: v.videoHeight, video: v, fps: 30, stop() {} }, { dominant: "right" }), ts = [], P = [], ms = [];
      const recibe = e.receive.bind(e); e.receive = (o) => { ts.push(o.ts); ms.push(o.ms); P.push(o.frame.slice()); recibe(o); };
      const fin = new Promise((ok) => { e.onResult(ok); setTimeout(() => ok(null), 15_000); });
      e.begin(objetivo, 1); e.start(); await v.play();
      const r = await fin; e.close(); v.remove(); await new Promise((ok) => setTimeout(ok, 250));      // lo que quede en vuelo
      const n = ts.length, b = new Float32Array(n * 529); P.slice(0, n).forEach((f, i) => { b[i * 529] = ts[i] - cero; b.set(f, i * 529 + 1); });
      await fetch(`/__puntos/${nombre}.f32`, { method: "POST", body: b.buffer });
      return { nombre, w: v.videoWidth, h: v.videoHeight, cuadros: n, fps: n > 1 ? ((n - 1) * 1000) / (ts[n - 1] - ts[0]) : 0, vision_ms: ms.sort((a, c) => a - c)[n >> 1],
        resultado: r?.decision.resultado ?? "sin_respuesta", parecida: r?.decision.parecida ?? null, segmento: r?.segment ?? null, decision_ms: r?.latencyMs ?? null, probs: r?.probs ? Array.from(r.probs) : null };
    };
    window.__info = { ...rt.infer.info, vision: rt.vision.delegate };
  }, { vision: `/@fs${path.join(RAIZ, "packages/vision/src/index.ts")}` });
  const t0 = Date.now(), out = [], uno = async (v, desde, nombre, tipo) => { const r = await page.evaluate(([a, y, d, n]) => window.__intento(a, y, d, n), [v.archivo, v.y, desde, nombre]); out.push({ ...r, tipo, desde, id: v.id, persona: v.persona, y: v.y }); };
  await uno(videos[0], 0, "calentar", "calentar"); out.length = 0;
  for (const v of videos.filter((x) => !x.bucle)) await uno(v, 0, v.archivo.replace(".webm", ""), "video");
  const b = videos.find((x) => x.bucle), N = +arg("repeticiones", "8"), largo = b.cuadros / 30;
  for (let i = 0; i < N; i++) { await uno(b, 0, `inicio${i}`, "bucle_inicio"); await uno(b, ((i + 0.5) / N) * largo, `fase${i}`, "bucle_fase"); }
  fs.writeFileSync(path.join(SAL, "intentos.json"), JSON.stringify({ chromium: nav.version(), carga: os.loadavg(), info: await page.evaluate(() => window.__info), intentos: out }));
  console.log(out.length, "intentos en", ((Date.now() - t0) / 1000).toFixed(0), "s ·", path.relative(RAIZ, SAL));
} finally { await nav?.close(); vite?.kill(); fs.rmSync(TMP, { recursive: true, force: true }); }
