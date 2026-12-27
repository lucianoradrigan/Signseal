#!/usr/bin/env node
// N10: el modelo candidato en Chromium, con el ORT de la app, contra el mismo ONNX en Python y contra M2 en tiempo.
//   node tools/audit/modelo_navegador.mjs <candidato.onnx> [intentos=200]      (~1 min; abre su propio Vite en 5183; no correr con otra carga: mide tiempos)
// Las entradas son las que la app le dio a M2 en la mitad que elige (`palabras.mjs --volcar`, fuera de git). Imprime un JSON sin puntos. Los tiempos: los dos modelos por turnos, en el mismo proceso.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const RAIZ = path.resolve(import.meta.dirname, "../.."), WEB = path.join(RAIZ, "apps/web"), { chromium } = createRequire(path.join(WEB, "package.json"))("@playwright/test");
const cand = path.resolve(process.argv[2]), N = +(process.argv[3] ?? 200), PUERTO = 5183, PKG = path.join(process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset", "release/modelos-v1.0.1"), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "signseal-n10-"));
const m2 = path.join(PKG, JSON.parse(fs.readFileSync(path.join(PKG, "manifest.json"), "utf8")).modelos.m2_palabras_v4.file);
let vite, nav;
try {
  // Python arma las entradas y da la referencia de cada modelo
  execFileSync(process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python", ["-c", `
import sys; sys.path.insert(0, ${JSON.stringify(path.join(RAIZ, "tools/modelo"))})
import exportar as E
x, v, y = E.entradas(${N}); d = sys.argv[1]
x.tofile(d + "/x.f32"); v.astype("uint8").tofile(d + "/v.u8")
for n, f in (("cand", sys.argv[2]), ("m2", sys.argv[3])): E.probs(f, x, v).astype("float32").tofile(f"{d}/{n}.f32")`, TMP, cand, m2], { stdio: ["ignore", "ignore", "inherit"] });
  vite = spawn(process.execPath, [path.join(WEB, "node_modules/vite/bin/vite.js"), "--port", String(PUERTO), "--strictPort"], { cwd: WEB, stdio: "ignore" });
  for (let i = 0; ; i++) { try { if ((await fetch(`http://localhost:${PUERTO}/parity.html`)).ok) break; } catch { /* arrancando */ } if (i > 100) throw new Error("Vite no arrancó"); await new Promise((r) => setTimeout(r, 200)); }
  nav = await chromium.launch(); const page = await (await nav.newContext()).newPage(); page.on("pageerror", (e) => console.error("[página]", e.message));
  const F = { x: `${TMP}/x.f32`, v: `${TMP}/v.u8`, cand, m2 };
  await page.route("**/__n10/**", (r) => r.fulfill({ status: 200, body: fs.readFileSync(F[path.basename(new URL(r.request().url()).pathname)]), headers: { "Content-Type": "application/octet-stream", "Cross-Origin-Resource-Policy": "same-origin" } }));
  await page.goto(`http://localhost:${PUERTO}/parity.html`);
  const r = await page.evaluate(async ({ vision, N }) => {
    const V = await import(/* @vite-ignore */ vision), de = async (n) => new Uint8Array(await (await fetch(`/__n10/${n}`)).arrayBuffer());
    const x = new Float32Array((await de("x")).buffer), v = await de("v"), out = { hilos: 0 }, rts = {}, ms = { cand: [], m2: [] }, P = { cand: [], m2: [] };
    for (const k of ["cand", "m2"]) rts[k] = await V.createRuntime("words", undefined, undefined, { models: { m2_palabras_v4: await de(k) } });
    out.hilos = rts.m2.infer.info.threads; out.motor = rts.m2.infer.info.backend;
    for (let i = 0; i < N; i++) for (const k of i % 2 ? ["cand", "m2"] : ["m2", "cand"]) {
      const f = { features: { data: x.slice(i * 50112, (i + 1) * 50112), dims: [1, 96, 174, 3], dtype: "float32" }, valid: { data: v.slice(i * 96, (i + 1) * 96), dims: [1, 96], dtype: "bool" } }, t = performance.now();
      const q = await rts[k].infer.run("m2_palabras_v4", f); ms[k].push(performance.now() - t); P[k].push(Array.from(q.outputs.probs.data ?? q.outputs.probs));
    }
    for (const k in rts) rts[k].close();
    const med = (a) => { const s = a.slice().sort((p, q) => p - q); return { mediana: s[s.length >> 1], p90: s[Math.floor(s.length * 0.9)] }; };
    return { ...out, ms: { candidato: med(ms.cand), m2: med(ms.m2) }, P };
  }, { vision: `/@fs${path.join(RAIZ, "packages/vision/src/index.ts")}`, N });
  const cmp = (k) => { const b = fs.readFileSync(path.join(TMP, `${k}.f32`)), R = new Float32Array(b.buffer, b.byteOffset, b.length / 4); let max = 0, igual = 0;
    r.P[k].forEach((p, i) => { const q = Array.from(R.subarray(i * 206, i * 206 + 206)); p.forEach((z, j) => { max = Math.max(max, Math.abs(z - q[j])); }); igual += +(p.indexOf(Math.max(...p)) === q.indexOf(Math.max(...q))); }); return { misma_sena: igual / N, diferencia_maxima: max }; };
  console.log(JSON.stringify({ intentos: N, chromium: nav.version(), hilos: r.hilos, motor: r.motor, carga: os.loadavg().map((x) => +x.toFixed(1)), candidato: { ...cmp("cand"), ms: r.ms.candidato }, m2: { ...cmp("m2"), ms: r.ms.m2 } }, (_, v) => (typeof v === "number" ? +v.toPrecision(4) : v), 1));
} finally { await nav?.close(); vite?.kill(); fs.rmSync(TMP, { recursive: true, force: true }); }
