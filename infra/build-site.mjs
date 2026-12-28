// Prepara infra/var/site para Caddy: la SPA construida (apps/web/dist) y /artifacts con DIRECTORIOS REALES y enlaces
// por archivo a la release (montada en el contenedor en la misma ruta, solo lectura), más .br y .gz precomprimidos al
// lado (Caddy estándar no comprime en Brotli al vuelo). Nunca escribe en asl-datset/: solo en infra/var/site.
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import zlib from "node:zlib";
import { referenceVideos, videoDirs } from "../apps/web/localReference.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
// SIGNSEAL_SITE y SIGNSEAL_DIST: para probarlo en otra carpeta sin tocar lo que sirve https://localhost
const SITE = path.resolve(process.env.SIGNSEAL_SITE ?? path.join(ROOT, "infra/var/site"));
const DIST = path.resolve(process.env.SIGNSEAL_DIST ?? path.join(ROOT, "apps/web/dist"));
const ART = path.join(ROOT, "apps/web/.artifacts");
const RELEASE = fs.realpathSync(path.join(ART, "modelos-v1.0.1", "manifest.json")).replace(/\/manifest\.json$/, "");
const COMPRESS = /\.(js|mjs|css|html|json|wasm|onnx|task|md|f16|svg|txt|map)$/i;
if (!fs.existsSync(path.join(DIST, "index.html"))) throw new Error("falta apps/web/dist: ejecutar `pnpm build`");
if (!fs.existsSync(path.join(ART, "index.json"))) throw new Error("falta apps/web/.artifacts: ejecutar `pnpm models:link`");

fs.rmSync(path.join(SITE, "assets"), { recursive: true, force: true });
fs.mkdirSync(SITE, { recursive: true });
let n = 0, saved = 0;

const queue = new Map();   // se comprime todo al final, 6 a la vez: de uno en uno pasaba de 10 minutos
const precompress = (file, real) => { if (COMPRESS.test(file)) queue.set(file, real); };
const brotli = promisify(zlib.brotliCompress), gzip = promisify(zlib.gzip);
async function compressOne([file, real]) {
  const st = fs.statSync(real);
  for (const [ext, fn] of [[".br", (b) => brotli(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: b.length } })],
                           [".gz", (b) => gzip(b, { level: 9 })]]) {
    const out = file + ext;
    if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= st.mtimeMs) continue;
    const buf = fs.readFileSync(real), z = await fn(buf);
    // con otro nombre hasta que está entero: si se corta a la mitad, no queda uno roto que parezca al día
    if (z.length < buf.length * 0.95) { fs.writeFileSync(`${out}.tmp`, z); fs.renameSync(`${out}.tmp`, out); saved += buf.length - z.length; } else fs.rmSync(out, { force: true });
  }
}

// 1) SPA: copia (archivos pequeños)
for (const e of fs.readdirSync(DIST, { recursive: true, withFileTypes: true })) {
  if (!e.isFile()) continue;
  const src = path.join(e.parentPath, e.name), dst = path.join(SITE, path.relative(DIST, src));
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  // si ya está igual, byte a byte, no se copia: así valen sus .br y .gz, que tardaban más de 10 minutos en rehacerse
  if (!(fs.existsSync(dst) && fs.statSync(dst).size === fs.statSync(src).size && fs.readFileSync(dst).equals(fs.readFileSync(src)))) fs.copyFileSync(src, dst);
  precompress(dst, dst); n++;
}
// 1b) I3.1: versión del build en el service worker (hash del bundle principal de index.html)
{
  const html = fs.readFileSync(path.join(SITE, "index.html"), "utf8");
  const build = (html.match(/assets\/index-([\w-]+)\.js/) ?? [])[1] ?? String(Date.now());
  const swp = path.join(SITE, "sw.js");
  fs.writeFileSync(swp, fs.readFileSync(swp, "utf8").replace(/const BUILD = "[^"]*";/, `const BUILD = "${build}";`));
  for (const ext of [".br", ".gz"]) fs.rmSync(swp + ext, { force: true });
  precompress(swp, swp);
  console.log(`service worker: BUILD=${build}`);
}
// 1c) I8 (T18): qué cuadros de qué video corresponden a cada clip, y un enlace a cada video. No se copia ninguno, y solo los ve https://localhost
{
  const dir = path.join(SITE, "avatars/private/video"), mounted = Object.values(videoDirs());
  fs.rmSync(dir, { recursive: true, force: true });
  const { index, files } = fs.existsSync(path.join(SITE, "avatars/private")) ? referenceVideos(path.join(ROOT, "apps/web/public")) : { index: null, files: new Map() };
  const inside = (f) => mounted.some((d) => f.startsWith(d + path.sep));
  // los videos de las preguntas son enlaces a otra carpeta: dentro del contenedor solo vale la ruta real
  for (const [name, f] of files) if (!inside(f)) { const real = fs.realpathSync(f); if (inside(real)) files.set(name, real); else files.delete(name); }
  if (files.size) {
    fs.mkdirSync(dir, { recursive: true }); for (const [name, f] of files) fs.symlinkSync(f, path.join(dir, name));
    for (const k of ["clips", "letters"]) for (const [c, e] of Object.entries(index[k])) if (!files.has(e.v)) delete index[k][c];
    fs.writeFileSync(path.join(dir, "index.json"), JSON.stringify(index));
  }
  console.log(`videos de referencia: ${files.size} enlaces`);
}
// 2) artefactos: directorios reales; cada archivo, un enlace a su ruta real (release o runtime copiado)
const walk = (dir, rel = "") => {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name), real = fs.realpathSync(p), r = path.join(rel, name), dst = path.join(SITE, "artifacts", r);
    if (fs.statSync(real).isDirectory()) { fs.mkdirSync(dst, { recursive: true }); walk(real, r); continue; }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    // solo la release se monta en el contenedor: lo demás (index.json, runtime de ORT y tasks-vision) se copia
    fs.rmSync(dst, { force: true });
    if (real.startsWith(RELEASE + path.sep)) fs.symlinkSync(real, dst); else fs.copyFileSync(real, dst);
    precompress(dst, real); n++;
  }
};
walk(ART);
const todo = [...queue];
await Promise.all(Array.from({ length: 6 }, async () => { for (let x; (x = todo.pop()); ) await compressOne(x); }));
console.log(`site: ${n} archivos; precompresión ahorra ${(saved / 1e6).toFixed(1)} MB → ${SITE}`);
