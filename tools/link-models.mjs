#!/usr/bin/env node
// Enlaza los artefactos para desarrollo y vista previa (no copia los pesos; no escribe nada en asl-datset/):
//   apps/web/.artifacts/modelos-v1.0.1/{manifest.json, modelos, extractor, datos, fichas, LICENSES.md} → enlaces simbólicos
//   apps/web/.artifacts/runtime/{ort-1.31.1, tasks-vision-1.1.0}/… → copias de node_modules
//   apps/web/.artifacts/index.json → sha256, bytes, gzip y Brotli reales de cada archivo servido
// Uso: node tools/link-models.mjs [--pkg <dir de modelos-v1.0.1>]
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const DATA = process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset";
const PKG = path.resolve(arg("pkg", process.env.SIGNSEAL_MODELS_DIR ?? path.join(DATA, "release", "modelos-v1.0.1")));
const OUT = path.join(ROOT, "apps/web/.artifacts");
const manifest = JSON.parse(fs.readFileSync(path.join(PKG, "manifest.json"), "utf8"));
const PKG_NAME = manifest.package;

const req = createRequire(path.join(ROOT, "packages/vision/package.json"));
const ortDist = path.dirname(req.resolve("onnxruntime-web"));
const ortVer = JSON.parse(fs.readFileSync(path.join(ortDist, "../package.json"), "utf8")).version;
const tvDir = path.dirname(req.resolve("@mediapipe/tasks-vision"));
const tvVer = JSON.parse(fs.readFileSync(path.join(tvDir, "package.json"), "utf8")).version;
if (tvVer !== manifest.extractor.tasks_vision) throw new Error(`tasks-vision ${tvVer} ≠ ${manifest.extractor.tasks_vision} del manifiesto`);

fs.rmSync(OUT, { recursive: true, force: true });       // solo el directorio de enlaces de la app
fs.mkdirSync(path.join(OUT, PKG_NAME), { recursive: true });
for (const e of ["manifest.json", "modelos", "extractor", "datos", "fichas", "LICENSES.md"]) {
  fs.symlinkSync(path.join(PKG, e), path.join(OUT, PKG_NAME, e));
}
const RT = {
  [`runtime/ort-${ortVer}`]: [ortDist, ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"]],
  [`runtime/tasks-vision-${tvVer}`]: [path.join(tvDir, "wasm"), ["vision_wasm_module_internal.js", "vision_wasm_module_internal.wasm"]],
};
for (const [dst, [src, files]] of Object.entries(RT)) {
  fs.mkdirSync(path.join(OUT, dst), { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(src, f), path.join(OUT, dst, f));
}

function stat(rel) {
  const b = fs.readFileSync(path.join(OUT, rel));
  return {
    sha256: createHash("sha256").update(b).digest("hex"), bytes: b.length,
    gzip: zlib.gzipSync(b, { level: 9 }).length,
    br: zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: b.length } }).length,
  };
}
const files = {};
const add = (rel) => { files[rel] = stat(rel); };
for (const m of Object.values(manifest.modelos)) add(`${PKG_NAME}/${m.file}`);
add(`${PKG_NAME}/${manifest.extractor.hand_task.file}`);
add(`${PKG_NAME}/${manifest.extractor.holistic_task.file}`);
for (const [dst, [, fs_]] of Object.entries(RT)) for (const f of fs_) add(`${dst}/${f}`);
for (const f of fs.readdirSync(path.join(PKG, "datos"))) if (f.endsWith(".json")) add(`${PKG_NAME}/datos/${f}`);
add(`${PKG_NAME}/manifest.json`);

// Comprobación: los pesos enlazados son los del manifiesto
for (const m of Object.values(manifest.modelos)) {
  const got = files[`${PKG_NAME}/${m.file}`].sha256;
  if (got !== m.sha256) throw new Error(`${m.file}: sha256 ${got} ≠ manifiesto ${m.sha256}`);
}
const index = { package: PKG_NAME, preproc_version: manifest.preproc_version, ort: ortVer, tasks_vision: tvVer,
  runtime: { ort: `runtime/ort-${ortVer}/`, tasks_vision: `runtime/tasks-vision-${tvVer}/` }, files };
fs.writeFileSync(path.join(OUT, "index.json"), JSON.stringify(index, null, 1));
console.log(`artefactos de ${PKG_NAME} enlazados en ${path.relative(ROOT, OUT)} (${Object.keys(files).length} archivos medidos)`);
