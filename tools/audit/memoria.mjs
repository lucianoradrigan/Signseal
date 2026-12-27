#!/usr/bin/env node
// Memoria y fps del reproductor (I8, T18; criterios en D-I8-62).
//   node tools/audit/memoria.mjs [url] [--senas 30] [--vueltas 1] [--comparador] [--legacy] [--gpu] [--fps] [--json <salida>]
// Memoria: abre y cierra señas en Words y lee, con la basura recogida, la de JavaScript, la de los procesos de la página y de la GPU (PSS) y los
// lienzos 3D vivos (~2 min con 30 señas). --sin-gc: sin forzar la recogida, como en el uso normal; ahí solo cuentan los lienzos vivos. --fps: solo los fps, a 1280 × 900. La url es un servidor ya abierto (por defecto http://localhost:5173).
// Habla con Chromium directamente y no con Playwright, que activa el dominio Network: ese guarda en el proceso de la página una copia de todo lo que se
// descarga y parecía una fuga de 6 MB por seña. Con --con-network se puede ver ese efecto.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, "../.."), { chromium } = createRequire(path.join(RAIZ, "apps/web/package.json"))("@playwright/test");
const A = process.argv.slice(2), val = (k, d) => { const i = A.indexOf(`--${k}`); return i < 0 ? d : A[i + 1]; }, hay = (k) => A.includes(`--${k}`);
const BASE = A[0]?.startsWith("http") ? A[0].replace(/\/$/, "") : "http://localhost:5173", N = Number(val("senas", 30)), VUELTAS = Number(val("vueltas", 1)), COMP = hay("comparador"), FPS = hay("fps"), T0 = Date.now(), espera = (ms) => new Promise((r) => setTimeout(r, ms));

// --no-sandbox: como hace Playwright en todas las pruebas; aquí solo se abre la app local
const perfil = mkdtempSync(path.join(os.tmpdir(), "signseal-memoria-"));
const nav = spawn(chromium.executablePath(), ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${perfil}`, "--no-first-run", "--no-sandbox", "--ignore-certificate-errors", "--autoplay-policy=no-user-gesture-required", `--window-size=${FPS ? "1280,900" : "700,600"}`,
  ...(FPS ? [] : ["--force-prefers-reduced-motion"]), ...(hay("gpu") ? ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] : ["--disable-gpu", "--enable-unsafe-swiftshader"]), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const cerrar = async () => { nav.kill(); await new Promise((r) => (nav.exitCode !== null || nav.signalCode ? r() : nav.once("exit", r))); await espera(200); rmSync(perfil, { recursive: true, force: true }); };
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => void cerrar().then(() => process.exit(1)));
const ws = new WebSocket(await new Promise((ok, no) => { let t = ""; nav.stderr.on("data", (d) => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) ok(m[0]); }); nav.once("exit", () => no(new Error(t))); }));
await new Promise((r) => { ws.onopen = r; });
let id = 0; const espero = new Map(), avisos = [];
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { const e = espero.get(m.id); espero.delete(m.id); m.error ? e.no(new Error(m.error.message)) : e.ok(m.result); } else if (m.method === "Runtime.consoleAPICalled" && /WebGL contexts/i.test(JSON.stringify(m.params.args))) avisos.push(1); };
const cdp = (method, params = {}, sessionId) => new Promise((ok, no) => { espero.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
const { targetInfos } = await cdp("Target.getTargets"), { sessionId: S } = await cdp("Target.attachToTarget", { targetId: targetInfos.find((t) => t.type === "page").targetId, flatten: true });
const ev = async (f, ...a) => { const r = await cdp("Runtime.evaluate", { expression: `(${f})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true }, S); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const hasta = async (f, que, ms = 60_000) => { for (const t = Date.now(); Date.now() - t < ms; await espera(60)) if (await ev(f).catch(() => false)) return; throw new Error(`no llegó: ${que}`); };

await cdp("Page.enable", {}, S); await cdp("Runtime.enable", {}, S); if (hay("con-network")) await cdp("Network.enable", { maxTotalBufferSize: 2e8, maxResourceBufferSize: 1e8 }, S);
await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `(${((dibujar) => {
  if (!localStorage.getItem("signseal.settings.v1")) localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: "woman", onboarded: true }, version: 0 }));
  // al medir la memoria se dibuja dos veces por segundo: sin GPU el dibujo se lleva casi todo el tiempo y no cambia lo que cada seña deja atrás
  if (!dibujar) { window.cancelAnimationFrame = (i) => clearTimeout(i); window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 500); }
  const vivos = (window.__gl = []), get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, ...o) { const c = get.call(this, t, ...o); if (c && /webgl/.test(t) && !vivos.some((r) => r.deref() === c)) vivos.push(new WeakRef(c)); return c; };
}).toString()})(${FPS})` }, S);
// listo de verdad: 0,6 s seguidos. Al abrir una seña el reproductor puede rehacerse, y una lectura a mitad de la carga sale 40 MB más baja
const listo = async () => {
  const si = () => ev(() => document.querySelector("[data-testid=sign-player]")?.dataset.avatar === "ready").catch(() => false);
  for (let t = Date.now(), desde = 0; Date.now() - t < 60_000; await espera(60)) { if (!(await si())) desde = 0; else if (!desde) desde = Date.now(); else if (Date.now() - desde >= 600) return; }
  throw new Error("no llegó: avatar");
};
const abrirVideo = async () => {
  await hasta(() => !!document.querySelector("[data-testid=compare]"), "botón del video", 3000).catch(() => {});
  if (!(await ev(() => { const b = document.querySelector("[data-testid=compare]"); if (b?.getAttribute("aria-pressed") === "false") b.click(); return !!b; }))) return false;
  await hasta(() => document.querySelector("[data-testid=reference-video]")?.dataset.state === "ready", "video"); return true;
};
const pss = (pid) => { try { const t = readFileSync(`/proc/${pid}/smaps_rollup`, "utf8"); return ["Pss", "SwapPss"].reduce((s, k) => s + Number(new RegExp(`^${k}:\\s+(\\d+)`, "m").exec(t)?.[1] ?? 0), 0) / 1024; } catch { return 0; } };
const leer = async () => {
  if (!hay("sin-gc")) for (let i = 0; i < 2; i++) await cdp("HeapProfiler.collectGarbage", {}, S); await espera(100);
  const { processInfo } = await cdp("SystemInfo.getProcessInfo"), suma = (t) => processInfo.filter((p) => p.type === t).reduce((s, p) => s + pss(p.id), 0), h = await cdp("Runtime.getHeapUsage", {}, S);
  return { js: (h.usedSize + (h.backingStorageSize ?? 0)) / 1e6, pagina: suma("renderer"), gpu: suma("GPU"), gl: await ev(() => window.__gl.filter((r) => { const c = r.deref(); return c && !c.isContextLost(); }).length) };
};
let mal = false;
try {
  await cdp("Page.navigate", { url: `${BASE}/words?c=food-drink${hay("legacy") ? "&avatar=legacy" : ""}` }, S); await listo();
  const sal = { avatares: hay("legacy") ? "publicos" : "activos", comparador: COMP, dibuja: await ev(() => { const g = document.createElement("canvas").getContext("webgl2"), r = g.getParameter(g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL); g.getExtension("WEBGL_lose_context").loseContext(); return r; }) };
  if (FPS) {
    const fps = (ms) => ev((dur) => new Promise((ok) => { const d = []; let t0 = 0, u = 0; const f = (t) => { if (u) d.push(t - u); else t0 = t; u = t; if (t - t0 < dur) requestAnimationFrame(f); else { d.sort((x, y) => x - y); ok({ mediana: +(1000 / d[d.length >> 1]).toFixed(1), ms_p95: +d[Math.floor(d.length * 0.95)].toFixed(1) }); } }; requestAnimationFrame(f); }), ms);
    sal.fps = {};
    for (const v of ["woman", "man"]) {
      await ev((x) => { const s = document.querySelector("[data-testid=view-select]"); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, x); s.dispatchEvent(new Event("change", { bubbles: true })); }, v); await espera(300); await listo(); await espera(1000);
      // con y sin el video, dos veces y alternadas: así un cambio en la carga de la máquina no parece un efecto del video
      const F = { dos_lienzos: [], con_video: [] }; for (let i = 0; i < 2; i++) { F.dos_lienzos.push(await fps(3500)); if (COMP && (await abrirVideo())) { await espera(400); F.con_video.push(await fps(3500)); await ev(() => document.querySelector("[data-testid=compare]").click()); await espera(300); } }
      sal.fps[v] = F; console.log(v, JSON.stringify(F));
    }
  } else {
    const F = []; let conVideo = 0;
    for (let k = 0; k < N * VUELTAS; k++) {
      const g = await ev((q) => { const l = document.querySelectorAll("[data-testid=words-list] button"), b = l[Math.floor(q * l.length)]; b.click(); return b.querySelector("[data-word]").dataset.word; }, ((k % N) + 0.5) / N);
      await hasta(`() => document.querySelector("[data-testid=word-title]")?.textContent === ${JSON.stringify(g)}`, g); await espera(50); await listo(); if (COMP && (await abrirVideo())) conVideo++;
      const m = await leer(), s = ((Date.now() - T0) / 1000).toFixed(0); F.push(m); console.log(`${s.padStart(4)} s ${String(k + 1).padStart(3)} ${g.padEnd(26)} js ${m.js.toFixed(1).padStart(7)} MB · página ${m.pagina.toFixed(0).padStart(5)} MB · GPU ${m.gpu.toFixed(0).padStart(5)} MB · lienzos 3D ${m.gl}`);
    }
    const media = (k, a, z) => { const x = F.slice(a - 1, z).map((f) => (k === "procesos" ? f.pagina + f.gpu : f[k])); return x.reduce((s, v) => s + v, 0) / x.length; }, q = N >= 30 ? [[6, 15], [N - 9, N]] : [[1, N >> 1], [(N >> 1) + 1, N]];
    sal.memoria = { senas: N, con_video: conVideo, ...Object.fromEntries(["js", "procesos"].map((k) => { const a = media(k, ...q[0]), z = media(k, ...q[1]); return [k, { antes_mb: +a.toFixed(1), despues_mb: +z.toFixed(1), cambio_pct: +((z / a - 1) * 100).toFixed(1) }]; })), lienzos_max: Math.max(...F.map((f) => f.gl)), avisos_webgl: avisos.length };
    // las mismas señas otra vez: cada una contra sí misma, porque la memoria depende de cuántos cuadros tiene su video
    if (VUELTAS > 1) sal.memoria.vueltas = Array.from({ length: VUELTAS }, (_, v) => { const x = F.slice(v * N, (v + 1) * N), m = (k) => +(x.reduce((s, f) => s + f[k], 0) / N).toFixed(1); return { js: m("js"), pagina: m("pagina"), gpu: m("gpu") }; });
    mal = !(sal.memoria.cumple = sal.memoria.js.cambio_pct <= 10 && sal.memoria.procesos.cambio_pct <= 10 && sal.memoria.lienzos_max <= 2);
  }
  console.log(JSON.stringify(sal, null, 1)); const f = val("json"); if (f) writeFileSync(f, `${JSON.stringify(sal, null, 1)}\n`);
} catch (e) { console.error(String(e)); mal = true; } finally { await cerrar(); }
process.exit(mal ? 1 : 0);
