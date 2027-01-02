#!/usr/bin/env node
// Cuánto tarda el avatar en quedarse quieto en la práctica, y la pausa al abrir una seña con cruce, con el procesador frenado (D-I8-88).
//   node tools/audit/quieto.mjs [url] [--freno 4] [--veces 3] [--vistas woman,man] [--senas love,hug] [--tarjeta] [--sin-letra] [--json <salida>]
// La url es un servidor ya abierto (por defecto http://localhost:5173). Sin --tarjeta, el navegador dibuja por software, como en las E2E.
// Quieto: 1,5 s sin dibujar. El tiempo va hasta el último dibujo, contado desde que el avatar está listo o desde que se toca la vista de la mano.
// La pausa es la tarea más larga del hilo principal entre pedir la seña y verla, y dentro de ella lo que tarda `fitSteps` (el plan de los brazos); eso último solo en desarrollo, donde las funciones conservan su nombre.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, "../.."), { chromium } = createRequire(path.join(RAIZ, "apps/web/package.json"))("@playwright/test");
const A = process.argv.slice(2), val = (k, d) => { const i = A.indexOf(`--${k}`); return i < 0 ? d : A[i + 1]; };
const BASE = A[0]?.startsWith("http") ? A[0].replace(/\/$/, "") : "http://localhost:5173", FRENO = +val("freno", 4), VECES = +val("veces", 3), VISTAS = val("vistas", "woman,man").split(","), SENAS = val("senas", "love,hug,penalty").split(",");
const espera = (ms) => new Promise((r) => setTimeout(r, ms)), med = (x) => [...x].sort((a, b) => a - b)[x.length >> 1];
const espiar = (v) => {
  if (!localStorage.getItem("signseal.settings.v1")) localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: v, onboarded: true, controls: true }, version: 0 }));
  const M = (window.__q = { ult: 0, n: 0, largas: [] }), P = WebGL2RenderingContext.prototype, d = P.drawElements; P.drawElements = function (...x) { M.ult = performance.now(); M.n++; d.apply(this, x); };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) M.largas.push([e.startTime, e.duration]); }).observe({ type: "longtask", buffered: true });
};
/** ms desde `desde` (reloj de la página) hasta el último dibujo antes de 1,5 s sin ninguno; null si no se queda quieto */
const quieto = async (page, desde, tope = 90_000) => { const fin = Date.now() + tope; while (Date.now() < fin) { const [u, ya] = await page.evaluate(() => [window.__q.ult, performance.now()]); if (u > desde && ya - Math.max(u, desde) > 1500) return Math.round(u - desde); await espera(150); } return null; };
/** ms dentro de `fitSteps`, con todo lo que llama, según el perfil del navegador */
const dentro = ({ nodes, samples, timeDeltas }) => { const H = new Map(nodes.map((n) => [n.id, n])), pad = new Map(); for (const n of nodes) for (const c of n.children ?? []) pad.set(c, n.id); const en = new Map(), es = (id) => { if (id === undefined) return false; if (!en.has(id)) en.set(id, H.get(id).callFrame.functionName === "fitSteps" || es(pad.get(id))); return en.get(id); }; let s = 0; samples.forEach((id, i) => { if (es(id)) s += timeDeltas[i]; }); return Math.round(s / 1000); };

const args = A.includes("--tarjeta") ? ["--use-gl=angle", "--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] : [], b = await chromium.launch({ args, channel: A.includes("--tarjeta") ? "chromium" : undefined }), R = [];
try {
  for (const v of VISTAS) {
    if (!A.includes("--sin-letra")) for (let k = 0; k < VECES; k++) {
      const page = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), cdp = await page.context().newCDPSession(page); await page.addInitScript(espiar, v);
      await page.goto(`${BASE}/practice/letters?letter=F`); await page.getByTestId("sign-player").and(page.locator("[data-avatar=ready]")).waitFor({ timeout: 90_000 }); await cdp.send("Emulation.setCPUThrottlingRate", { rate: FRENO });
      const abrir = await quieto(page, await page.evaluate(() => performance.now())), t = await page.evaluate(() => { const t = performance.now(); document.querySelector("[data-testid=hand-view-side]").click(); return t; }), mano = await quieto(page, t);
      R.push({ v, que: "letra", abrir, mano }); console.log(`${v} letra F: quieto ${abrir} ms después de cargar; ${mano} ms después de cambiar la vista de la mano`); await page.context().close();
    }
    const page = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), cdp = await page.context().newCDPSession(page); await page.addInitScript(espiar, v); await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
    for (const s of SENAS) for (let k = 0; k < VECES; k++) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }); await page.goto(`${BASE}/words?w=LP:mom`); await page.locator("[data-testid=sign-player][data-avatar=ready]").waitFor({ timeout: 90_000 }); await espera(800);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: FRENO }); await cdp.send("Profiler.start");
      const t = await page.evaluate((s) => { const t = performance.now(); history.pushState({}, "", `/words?w=LP:${encodeURIComponent(s)}`); dispatchEvent(new PopStateEvent("popstate", { state: {} })); return t; }, s); await espera(3500);
      const { profile } = await cdp.send("Profiler.stop"), L = (await page.evaluate(() => window.__q.largas)).filter(([x]) => x >= t).map((x) => Math.round(x[1])), titulo = await page.getByTestId("word-title").textContent();
      R.push({ v, que: s, larga: Math.max(0, ...L), plan: dentro(profile) }); console.log(`${v} ${s} (${titulo}): tarea más larga ${Math.max(0, ...L)} ms; fitSteps ${R.at(-1).plan} ms`);
    }
    await page.context().close();
  }
} finally { await b.close(); }
for (const v of VISTAS) { const x = R.filter((r) => r.v === v); console.log(`\n${v}, procesador ${FRENO} veces más lento, medianas: quieto al abrir ${med(x.filter((r) => r.que === "letra").map((r) => r.abrir ?? 1e9))} ms, al cambiar la vista ${med(x.filter((r) => r.que === "letra").map((r) => r.mano ?? 1e9))} ms; ${SENAS.map((s) => { const y = x.filter((r) => r.que === s); return `${s}: tarea ${med(y.map((r) => r.larga))}, plan ${med(y.map((r) => r.plan))} ms`; }).join("; ")}`); }
if (val("json")) writeFileSync(val("json"), JSON.stringify(R));
