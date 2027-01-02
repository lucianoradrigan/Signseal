#!/usr/bin/env node
// Encuadre del zoom de manos (I8, T17; criterios en D-I8-61): yemas y muñeca dentro del cuadro en cada letra y palabra, con Woman y Man, en las cinco
// vistas, tres formas de recuadro, en pausa y a 0,25×, 1× y 1,5×. Usa ocho procesos; no abre navegador ni usa la GPU.
//
//   node tools/audit/encuadre.mjs             la cámara de la app: todo en pausa y, reproduciendo, una de cada cuatro palabras (~40 s)
//   node tools/audit/encuadre.mjs --completo  todas a todas las velocidades (~4 min); escribe docs/audit/encuadre_zoom.json
//   node tools/audit/encuadre.mjs --antes     la que había hasta T17; solo informa
//   SIGNSEAL_AVATARES=antes delante: los avatares anteriores a D-I8-69; con --completo escribe en tools/audit/out/t15
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const RAIZ = path.resolve(import.meta.dirname, "../.."), correr = promisify(execFile), antes = process.argv.includes("--antes"), todo = process.argv.includes("--completo"), N = 8;
const tmp = mkdtempSync(path.join(tmpdir(), "signseal-encuadre-"));
let R;
try {
  R = await Promise.all(Array.from({ length: N }, async (_, i) => {
    const f = path.join(tmp, `${i}.json`);
    await correr("node", ["--max-old-space-size=4096", path.join(RAIZ, "tools/audit/cargador.mjs"), "encuadre.ts", `${i}/${N}`, f, ...(antes ? ["antes"] : []), ...(todo ? ["todo"] : [])], { cwd: RAIZ, maxBuffer: 1 << 26 });
    return JSON.parse(readFileSync(f, "utf8"));
  }));
} finally { rmSync(tmp, { recursive: true, force: true }); }
const r4 = (x) => Math.round(x * 1e4) / 1e4, casos = R.flatMap((r) => r.casos), manos = R.flatMap((r) => r.manos), suma = (xs, k) => xs.reduce((a, x) => a + x[k], 0);
const grupo = (clave) => Object.fromEntries([...new Set(casos.map(clave))].sort().map((g) => { const c = casos.filter((x) => clave(x) === g), p = c.reduce((a, b) => (b.peor > a.peor ? b : a));
  return [g, { cuadros: suma(c, "cuadros"), fuera: suma(c, "fuera"), senas_con_alguno: new Set(c.filter((x) => x.fuera).map((x) => x.id)).size, peor: r4(p.peor), donde: `${p.id} ${p.avatar} ${p.vista} ${p.forma} ${p.velocidad}× cuadro ${p.en}` }]; }));
const lex = manos.filter((m) => m.lexico), res = {
  criterio: "D-I8-61: todas las yemas y la muñeca dentro (peor ≤ 1) en el 100 % de los cuadros", camara: antes ? "antes de T17" : "T17", senas: new Set(casos.map((c) => c.id)).size, cuadros: suma(casos, "cuadros"), fuera: suma(casos, "fuera"),
  por_vista: grupo((c) => c.vista), por_velocidad: grupo((c) => (c.velocidad ? `${c.velocidad}×` : "en pausa")), por_forma: grupo((c) => String(c.forma)), por_tipo: grupo((c) => `${/^letter/.test(c.id) ? "letra" : "palabra"} ${c.avatar}`),
  eje_grados: r4(Math.max(...R.map((r) => r.eje))), trazo: Object.fromEntries(Object.entries(Object.assign({}, ...R.map((r) => r.trazo))).map(([k, v]) => [k, r4(v)])), alto_que_ocupa: r4(R.reduce((a, r) => a + r.ocupa, 0) / N),
  manos: { una: manos.filter((m) => m.usa.length === 1).length, dos: manos.filter((m) => m.usa.length === 2).length, en_asllex: lex.length, coinciden: lex.filter((m) => m.usa.length === m.lexico).length, una_aqui_dos_alli: lex.filter((m) => m.usa.length < m.lexico).map((m) => m.id), dos_aqui_una_alli: lex.filter((m) => m.usa.length > m.lexico).length },
};
if (todo && !antes) writeFileSync(path.join(RAIZ, /^r([234]|4b)$/.test(process.env.SIGNSEAL_AVATARES ?? "") ? `tools/audit/out/${process.env.SIGNSEAL_AVATARES}/encuadre.json` : process.env.SIGNSEAL_AVATARES === "antes" ? "tools/audit/out/t15/encuadre.json" : "docs/audit/encuadre_zoom.json"), `${JSON.stringify(res, null, 1)}\n`);
console.log(JSON.stringify({ ...res, manos: { ...res.manos, una_aqui_dos_alli: `${res.manos.una_aqui_dos_alli.length}: ${res.manos.una_aqui_dos_alli.slice(0, 12).join(", ")}` } }, null, 1));
if (!antes && (res.fuera || res.eje_grados > 2)) process.exitCode = 1;
