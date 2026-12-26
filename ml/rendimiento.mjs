#!/usr/bin/env node
// Mediana de varias corridas de perf.people.spec.ts (M01 y M10).
//   SIGNSEAL_PERF_OUT=/tmp/p1.json pnpm --filter @signseal/web e2e perf.people.spec.ts --project=people      (tres veces, con nombres distintos)
//   node ml/rendimiento.mjs /tmp/p1.json /tmp/p2.json /tmp/p3.json [--commit c7fc9ba] [--nota "otra carga en la máquina"] > salida.json
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
const { positionals, values } = parseArgs({ allowPositionals: true, options: { commit: { type: "string" }, nota: { type: "string" } } });
const R = positionals.map((f) => JSON.parse(readFileSync(f, "utf8")));
if (!R.length) throw new Error("faltan los archivos de las corridas");
const mediana = (x) => { const s = [...x].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const MEDIDAS = { fps_p50: (m) => m.fps.p50, vision_ms_p50: (m) => m.visionMs.p50, modelo_ms_p50: (m) => m.modelMs.p50, decision_ms_p50: (m) => m.decisionMs.p50, decision_ms_p95: (m) => m.decisionMs.p95 };
const modos = Object.fromEntries(["letters", "words", "turns"].map((k) => [k, Object.fromEntries(Object.entries(MEDIDAS).map(([n, f]) => {
  const v = R.map((r) => +f(r[k]).toFixed(2)); return [n, { mediana: +mediana(v).toFixed(2), corridas: v }];
}))]));
console.log(JSON.stringify({ que: "perf.people.spec.ts; mediana de las corridas. La latencia es decision_ms (de la captura del cuadro a la decisión)", ...values,
  corridas: R.map((r) => ({ fecha: r.fecha, carga_media: r.carga_media_1_5_15min })), chromium: R[0].chromium, cpu: R[0].cpu, modo: R[0].modo, ...modos }, null, 1));
