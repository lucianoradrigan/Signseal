#!/usr/bin/env node
// Comprobación independiente (P-22 y P-25, D-I8-48): señales que el ajuste de la mano no persigue. No activa nada ni cambia estados.
//   node tools/audit/independiente.mjs medir <salida.json> "glosa,glosa" [prefijo]      lo que ve la app; con SIGNSEAL_ACTIVOS=<ruta>, otro manifiesto
// Cada palabra tarda unos segundos: dibuja 9 instantes en Woman y Man. Láminas en tools/audit/out/laminas (fuera de git).
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
const AQUI = import.meta.dirname, correr = promisify(execFile), [orden, salida, lista, prefijo = "ind"] = process.argv.slice(2);
if (orden !== "medir" || !lista) { console.error(readFileSync(import.meta.filename, "utf8").split("\n").slice(1, 5).map((l) => l.slice(3)).join("\n")); process.exit(2); }
const G = lista.split(",").map((x) => x.trim()).filter(Boolean), P = Math.min(4, G.length), tmp = path.join(AQUI, "out", `ind_${process.pid}`), t0 = Date.now(); mkdirSync(tmp, { recursive: true });
try {
  writeFileSync(path.join(tmp, "lista.json"), JSON.stringify(G));
  await Promise.all(Array.from({ length: P }, (_, k) => correr("node", [path.join(AQUI, "cargador.mjs"), "independiente.ts", path.join(tmp, "lista.json"), path.join(tmp, `${k}.json`), prefijo, String(k), String(P)], { maxBuffer: 1 << 26, env: { ...process.env, SIGNSEAL_AUDIT_PORT: String(Number(process.env.SIGNSEAL_AUDIT_PORT ?? 5190) + k * 7) } })));
  const filas = Array.from({ length: P }, (_, k) => JSON.parse(readFileSync(path.join(tmp, `${k}.json`), "utf8"))).flat().sort((a, b) => G.indexOf(a.glosa) - G.indexOf(b.glosa));
  writeFileSync(salida, `[\n${filas.map((f) => JSON.stringify(f)).join(",\n")}\n]\n`); console.log(`${filas.length} palabras en ${Math.round((Date.now() - t0) / 1000)} s · ${salida}`);
} finally { rmSync(tmp, { recursive: true, force: true }); }
