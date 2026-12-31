/**
 * ¿La página /dev/sentences da las mismas señas que el banco? Escribe cada oración de trabajo en la página y compara la secuencia.
 * Hace falta porque el banco lee su lista de señas de un archivo (`senas.json`): si se atrasa, da por buenas señas que la página no tiene.
 * Uso: node tools/audit/gramatica_pagina.mjs     (con `pnpm dev` abierto; ~2 min)
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
const { chromium } = createRequire(new URL("../../apps/web/package.json", import.meta.url))("@playwright/test");
const textos = JSON.parse(fs.readFileSync(new URL("gramatica/trabajo.json", import.meta.url), "utf8")).map((c) => c.text);
const banco = new Map();
for (let i = 0; i < textos.length; i += 100) {
  const L = execFileSync("node", [new URL("cargador.mjs", import.meta.url).pathname, "gramatica.ts", "ver", ...textos.slice(i, i + 100)], { encoding: "utf8", maxBuffer: 1e8 }).split("\n");
  for (let k = 1; k < L.length; k++) if (/^  .* · .* · /.test(L[k]) && !L[k - 1].startsWith(" ")) banco.set(L[k - 1], L[k].slice(2).split(" · ")[1]);
}
const b = await chromium.launch(), c = await b.newContext({ reducedMotion: "reduce" });
await c.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });   // sin avatar: solo interesa el texto
const p = await c.newPage(); await p.goto("http://localhost:5173/dev/sentences"); await p.getByTestId("sentence-input").waitFor(); await p.getByTestId("gloss").waitFor({ timeout: 60000 });
const mal = []; let n = 0;
for (const [t, esperado] of banco) {
  if (!textos.includes(t)) continue;
  await p.getByTestId("sentence-input").fill(t); await p.getByTestId("sentence-go").click(); n++;
  const lee = async () => (await p.getByTestId("gloss").locator("li").allTextContents()).map((x) => x.trim()).join(" ");
  let v = await lee(); for (let k = 0; k < 20 && v !== esperado; k++) { await p.waitForTimeout(50); v = await lee(); }
  if (v !== esperado) mal.push(`${t}\n   banco:  ${esperado}\n   página: ${v}`);
}
await b.close(); console.log(mal.join("\n")); console.log(`Página y banco iguales: ${n - mal.length} de ${n}`); process.exitCode = mal.length || !n ? 1 : 0;
