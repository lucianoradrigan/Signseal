#!/usr/bin/env node
// Banco del reconocimiento de palabras (N02, criterios en D-PN-13): `pnpm audit:words`
//   pnpm audit:words               muestra fija, 1 intento por persona y seña (~1 min); imprime y escribe en tools/audit/out/palabras/
//   pnpm audit:words --completo    los 14 609 intentos en las condiciones principales y 3 por persona y seña en las demás (~8 min); escribe docs/audit/palabras_hoy.json
//   … --antes                      la app hasta N02 (?palabras=antes): con --completo escribe docs/audit/palabras_medidas.json, de donde salen las tablas de N02
//   … --n03 elige --solo 15-antes,15-keep    ajustes de N03 (D-PN-14) en una sola mitad de las personas, con todos sus intentos; en tools/audit/out/palabras/n03_<mitad>/. --fuente popsign
//   … --n03 elige --solo 15-keep+rescue3 --modelo x.onnx --carpeta n10_elige_x    otro modelo en lugar de M2 (N10, D-PN-21), con su carpeta; --volcar guarda lo que la app le da al modelo
//   … --solo m15,m8                solo esas condiciones (sin resumen) · --resumen  solo vuelve a resumir · --procesos 6
// Necesita los datos de tools/audit/palabras_datos.py (~10 s) y, para la distancia, los de tools/audit/palabras_video.py. Nada de lo que escribe lleva puntos ni imágenes.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, "../.."), arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const completo = process.argv.includes("--completo"), antes = process.argv.includes("--antes"), n03 = arg("n03"), procesos = +arg("procesos", 6);
const modelo = arg("modelo"), volcar = process.argv.includes("--volcar"), carpeta = arg("carpeta");
if (modelo && !carpeta) { console.error("Con --modelo hace falta --carpeta: sus lecturas no pueden mezclarse con las de M2"); process.exit(1); }
const salida = path.join(RAIZ, "tools/audit/out/palabras", carpeta ? carpeta : n03 ? `n03_${n03}` : (completo ? "completo" : "rapido") + (antes ? "" : "_hoy"));
if (antes) process.env.SIGNSEAL_PALABRAS = "antes";
const DATOS = path.join(process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset", "derived/palabras_n02");
if (!fs.existsSync(path.join(DATOS, "asl_signs.json"))) { console.error("Faltan los datos: corre antes tools/audit/palabras_datos.py"); process.exit(1); }
const MAIN = ["m15", "m8", "m30", "entero", "m30_sin_rejilla", "recortado"], CONTROL = ["m15_guarda", "m8_guarda", "m15_transicion", "m15_sin_reposo", "m15_mano_quitada", "m15_espejo", "error_manos", "error_mitad", "error_inicio"];
const solo = arg("solo"), tareas = [];
const poner = (fuente, condiciones, partes, porGrupo = 0) => { for (let parte = 0; parte < partes; parte++) tareas.push({ fuente, condiciones, parte, partes, porGrupo, salida, mitad: n03, modelo: modelo && path.resolve(modelo), volcar }); };
if (n03) for (const c of solo.split(",")) poner(arg("fuente", "asl_signs"), [c], arg("fuente") ? 2 : 6);
else if (solo) poner("asl_signs", solo.split(","), procesos, completo && MAIN.includes(solo.split(",")[0]) ? 0 : completo ? 3 : 1);
else {
  for (const c of MAIN) poner("asl_signs", [c], completo ? 8 : 1, completo ? 0 : 1);
  for (const c of CONTROL) poner("asl_signs", [c], completo ? 2 : 1, completo ? 3 : 1);
  poner("popsign", ["entero", "m30", "m15", "m8"], 1);
  for (const c of ["d30", "d20", "d13", "corrida", "baja", "d30_15", "d30_8"]) if (fs.existsSync(path.join(DATOS, `pop_${c}.json`))) poner(`pop_${c}`, c === "d30" ? ["m30", "m15", "m8"] : ["m30"], 1);
}
const correr = (args) => new Promise((ok, mal) => {
  const p = spawn("nice", ["-n", "5", process.execPath, path.join(RAIZ, "tools/audit/cargador.mjs"), ...args], { cwd: RAIZ, stdio: ["ignore", "inherit", "inherit"] });
  p.on("exit", (c) => (c ? mal(new Error(`falló: ${args.join(" ")}`)) : ok()));
});
const t0 = Date.now();
if (!process.argv.includes("--resumen")) {
  if (!solo) fs.rmSync(salida, { recursive: true, force: true });
  fs.mkdirSync(salida, { recursive: true });
  const cola = [...tareas];
  await Promise.all(Array.from({ length: procesos }, async () => { for (let t; (t = cola.shift()); ) await correr(["palabras.ts", JSON.stringify(t)]); }));
}
if (!solo) await correr(["palabras_resumen.ts", salida, completo ? path.join(RAIZ, `docs/audit/palabras_${antes ? "medidas" : "hoy"}.json`) : path.join(salida, "medidas.json")]);
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s · ${path.relative(RAIZ, salida)}`);
