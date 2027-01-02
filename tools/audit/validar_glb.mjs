#!/usr/bin/env node
// Validador de glTF de Khronos, ya registrado en APROBACIONES.md (fuera del repo). Solo lee.
//   node tools/audit/validar_glb.mjs [archivo.glb …]     sin archivos, los dos avatares activos; sale con error si alguno tiene errores
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const RAIZ = path.resolve(import.meta.dirname, "../.."), LIB = process.env.GLTF_VALIDATOR ?? "/mnt/datos/gen3d/gltf-validator/package/index.js";
const v = createRequire(import.meta.url)(LIB), fs = process.argv.length > 2 ? process.argv.slice(2) : ["mujer", "hombre"].map((q) => path.join(RAIZ, `apps/web/public/models/avatar_asl_${q}_r4b.glb`));
for (const f of fs) {
  const { issues: i } = await v.validateBytes(new Uint8Array(readFileSync(f)), { maxIssues: 0 }), por = {};
  for (const m of i.messages) por[m.code] = (por[m.code] ?? 0) + 1;
  console.log(path.basename(f), JSON.stringify({ errores: i.numErrors, avisos: i.numWarnings, informes: i.numInfos, sugerencias: i.numHints, por }));
  if (i.numErrors) process.exitCode = 1;
}
