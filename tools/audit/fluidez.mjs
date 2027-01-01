#!/usr/bin/env node
// Fluidez del reproductor con la tarjeta gráfica (I8, P-35; criterio en D-I8-65): cuerpo, zoom y video a la vez.
//   node tools/audit/fluidez.mjs [url] [--tomas 3] [--ms 5000] [--ancho 1280 --alto 900] [--desglose] [--freno 80] [--json <salida>]
// La url es un servidor ya abierto del build (`pnpm --filter @signseal/web preview`, por defecto http://localhost:4173). Tarda ~2 min: los casos van de uno en uno para no estorbarse.
// --realismo: los avatares de ?realismo=1 (D-I8-72); --realismo 3: los de ?realismo=3 (rutina R3).
// Un cuadro cuenta como dibujado si en él dibujaron los dos lienzos 3D. --desglose: además, cuánto tarda cada parte en el procesador y en la tarjeta
// (en una pasada aparte, porque medirlo estorba). --freno: retrasa a propósito uno de cada 10 cuadros, para ver que la medida lo nota. Se detiene si el navegador dibuja por software o si otro programa ocupa la tarjeta.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, "../.."), { chromium } = createRequire(path.join(RAIZ, "apps/web/package.json"))("@playwright/test");
const A = process.argv.slice(2), val = (k, d) => { const i = A.indexOf(`--${k}`); return i < 0 ? d : A[i + 1]; };
const BASE = A[0]?.startsWith("http") ? A[0].replace(/\/$/, "") : "http://localhost:4173", TOMAS = Number(val("tomas", 3)), MS = Number(val("ms", 5000));
const CASOS = [["letra J", "/spelling/words", "letter_J"], ["una mano: MOTHER", "/words?c=people-family", "sign_LP:mother"], ["dos manos: HOUSE", "/words?c=home-objects", "sign_LP:house"]];

const smi = (q) => execFileSync("nvidia-smi", [`--query-gpu=${q}`, "--format=csv,noheader,nounits"], { encoding: "utf8" }).trim();
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
/** uso de la tarjeta por otros, con mi navegador cerrado: media de 5 lecturas */
const ocupada = async () => { let s = 0; for (let i = 0; i < 5; i++) { s += Number(smi("utilization.gpu")); await espera(400); } return s / 5; };
const libre = async (cuando) => { const u = await ocupada(); console.log(`${cuando}: tarjeta al ${u.toFixed(0)} %, carga del equipo ${os.loadavg()[0].toFixed(2)}`); if (u >= 10) { console.error(execFileSync("nvidia-smi", { encoding: "utf8" })); throw new Error("otro programa ocupa la tarjeta: la medición no vale"); } return +u.toFixed(1); };

/** en la página: cuenta en qué cuadro dibuja cada lienzo; con `desglose`, cronometra cada uno en el procesador y en la tarjeta */
const vigilar = ({ desglose, freno }) => {
  if (!localStorage.getItem("signseal.settings.v1")) localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: "woman", onboarded: true }, version: 0 }));
  const M = (window.__m = { on: false, n: 0, gl: [], cuadros: [], video: 0, cpu: [], gpu: {}, partes: {} });
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf((t) => {
    M.n++; const antes = M.gl.map((g) => g.d), v = M.video, t0 = performance.now(); f(t); if (freno && M.n % 10 === 0) while (performance.now() - t0 < freno); const ms = performance.now() - t0;
    if (!M.on) return; const quien = M.gl.filter((g, i) => g.d > (antes[i] ?? 0));
    if (quien.length >= 2) { M.cuadros.push({ t, video: M.video > v }); M.cpu.push(ms); }
  });
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (tipo, ...o) {
    const c = get.call(this, tipo, ...o); if (!c || c.__m) return c; c.__m = true;
    if (tipo === "2d") { const di = c.drawImage.bind(c); c.drawImage = (...a) => { if (this.closest("[data-testid=reference-video]")) M.video++; const t = performance.now(); di(...a); if (desglose && M.on) (M.partes.video ??= []).push(performance.now() - t); }; return c; }
    if (!/webgl/.test(tipo)) return c;
    const g = { d: 0, c: new WeakRef(this), tri: 0 }; M.gl.push(g);
    const ext = desglose ? c.getExtension("EXT_disjoint_timer_query_webgl2") : null; let q = null, abierto = false; const cola = [];
    const zoom = () => (this.closest("[data-testid=sign-player]")?.querySelector("canvas") === this ? "cuerpo" : "zoom");
    for (const k of ["drawElements", "drawArrays"]) { const f = c[k].bind(c); c[k] = (...a) => {
      g.d++; if (M.on && a[0] === 4) g.tri += (k === "drawElements" ? a[1] : a[2]) / 3;
      if (ext && M.on && !abierto && cola.length < 40) { q = c.createQuery(); c.beginQuery(ext.TIME_ELAPSED_EXT, q); abierto = true;
        queueMicrotask(() => { c.endQuery(ext.TIME_ELAPSED_EXT); cola.push(q); abierto = false; while (cola.length && c.getQueryParameter(cola[0], c.QUERY_RESULT_AVAILABLE)) { const x = cola.shift(); if (!c.getParameter(ext.GPU_DISJOINT_EXT)) (M.gpu[g.nombre ??= zoom()] ??= []).push(c.getQueryParameter(x, c.QUERY_RESULT) / 1e6); c.deleteQuery(x); } }); }
      f(...a); }; }
    return c;
  };
};
const pct = (x, p) => { const s = [...x].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.ceil(s.length * p) - 1)] : NaN; }, r1 = (x) => +x.toFixed(1), r2 = (x) => +x.toFixed(2);

const sal = { fecha: new Date().toISOString().slice(0, 10), criterio: "D-I8-65: mediana ≥ 30 cuadros por segundo y 95 % de los cuadros en ≤ 50 ms", ventana: `${val("ancho", 1280)}×${val("alto", 900)}`, tarjeta: smi("name"), controlador: smi("driver_version") };
let nav, mal = false;
try {
  sal.uso_ajeno_antes = await libre("antes");
  nav = await chromium.launch({ channel: "chromium", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl", "--autoplay-policy=no-user-gesture-required"] });
  const medir = async (desglose) => {
    const casos = [], tomas = desglose ? 1 : TOMAS;
    for (const v of ["woman", "man"]) for (const [nombre, ruta, clip] of CASOS) {
      const p = await (await nav.newContext({ viewport: { width: Number(val("ancho", 1280)), height: Number(val("alto", 900)) } })).newPage(); await p.addInitScript(() => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { onboarded: true, controls: true }, version: 0 })));   // el comparador está en "More controls" (D-ML-17)
      await p.addInitScript(vigilar, { desglose, freno: Number(val("freno", 0)) });
      await p.goto(BASE + ruta + (A.includes("--realismo") ? `${ruta.includes("?") ? "&" : "?"}realismo=${/^\d$/.test(val("realismo", "")) ? val("realismo") : 1}` : "")); const visor = p.getByTestId("sign-player").first(); await visor.waitFor(); if (clip === "letter_J") { await p.getByTestId("spell-word").fill("J"); await p.keyboard.press("Enter"); }
      else await p.evaluate((w) => document.querySelector(`[data-testid=words-list] [data-word="${w}"]`).closest("button").click(), clip.split(":")[1]);
      await p.locator(`[data-testid=sign-player][data-clip-key="${clip}"]`).waitFor({ timeout: 8000 });
      await p.getByTestId("view-select").first().selectOption(v); await p.waitForFunction(() => document.querySelector("[data-testid=sign-player]")?.dataset.avatar === "ready", null, { timeout: 60_000 });
      await p.getByTestId("compare").first().click(); await p.locator("[data-testid=reference-video][data-state=ready]").waitFor({ timeout: 60_000 }); await visor.evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 70)); await espera(1500); if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, `fluidez_${v}_${clip.replace(/\W/g, "_")}.png`) });
      const dibuja = await p.evaluate(() => { const c = window.__m.gl.at(-1).c.deref(), g = c.getContext("webgl2"); return g.getParameter(g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL); });
      if (/swiftshader|llvmpipe|software/i.test(dibuja) || !/nvidia|geforce/i.test(dibuja)) throw new Error(`el navegador no usa la tarjeta: ${dibuja}`); sal.navegador_dibuja_con = dibuja;
      const dt = [], cpu = []; let video = 0, uso = 0, partes = null;
      for (let i = 0; i < tomas; i++) {
        await p.evaluate(() => { const M = window.__m; M.cuadros = []; M.cpu = []; M.gpu = {}; M.partes = {}; for (const g of M.gl) g.tri = 0; M.on = true; }); await espera(MS / 2); uso += Number(smi("utilization.gpu")) / tomas; await espera(MS / 2);
        const m = await p.evaluate(() => { const M = window.__m; M.on = false; return { cuadros: M.cuadros, cpu: M.cpu, gpu: M.gpu, partes: M.partes, lienzos: M.gl.filter((g) => g.c.deref()?.isConnected).map((g) => ({ w: g.c.deref().width, h: g.c.deref().height, tri: g.tri / Math.max(1, M.cuadros.length) })) }; });
        for (let k = 1; k < m.cuadros.length; k++) dt.push(m.cuadros[k].t - m.cuadros[k - 1].t); cpu.push(...m.cpu); video += m.cuadros.filter((x) => x.video).length; partes = m;
      }
      const c = { avatar: v, caso: nombre, cuadros: dt.length, mediana_fps: r1(1000 / pct(dt, 0.5)), p95_ms: r1(pct(dt, 0.95)), max_ms: r1(Math.max(...dt)), mas_de_50_ms: dt.filter((x) => x > 50).length, cambios_de_video: video, procesador_ms: { mediana: r2(pct(cpu, 0.5)), p95: r2(pct(cpu, 0.95)) }, uso_tarjeta_pct: r1(uso) };
      c.cumple = c.mediana_fps >= 30 && c.p95_ms <= 50 && video > 0 && dt.length > 0;
      if (desglose) { c.lienzos = partes.lienzos.map((l) => ({ ...l, tri: Math.round(l.tri) })); c.tarjeta_ms = Object.fromEntries(Object.entries(partes.gpu).map(([k, x]) => [k, { mediana: r2(pct(x, 0.5)), p95: r2(pct(x, 0.95)) }])); c.video_ms = partes.partes.video ? r2(pct(partes.partes.video, 0.95)) : null; }
      console.log(JSON.stringify(c)); casos.push(c); await p.context().close();
    }
    return casos;
  };
  sal.casos = await medir(false); if (A.includes("--desglose")) sal.desglose = await medir(true);
  await nav.close(); nav = null; await espera(1500); sal.uso_ajeno_despues = await libre("después");
  sal.cumple = sal.casos.length === 6 && sal.casos.every((c) => c.cumple); mal = !sal.cumple; console.log(sal.navegador_dibuja_con, sal.cumple ? "CUMPLE" : "NO CUMPLE");
  const f = val("json"); if (f) writeFileSync(f, `${JSON.stringify(sal, null, 1)}\n`);
} catch (e) { console.error(String(e)); mal = true; } finally { await nav?.close(); }
process.exit(mal ? 1 : 0);
