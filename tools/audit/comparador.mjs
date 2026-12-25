#!/usr/bin/env node
// ¿El comparador enseña el cuadro del video del que salió cada landmark? (I8, T18; D-I8-62, punto 2)
//   node tools/audit/comparador.mjs [url] [--palabras 120] [--todas] [--json docs/audit/comparador_video.json]     (~1 min; url: un `pnpm dev` abierto)
// Decodifica con el código de la app, en Chromium, 5 cuadros por palabra y los compara con los mismos cuadros y sus 3 vecinos de cada lado sacados con
// ffmpeg; los que dudan se repiten a 640×360. En 25 comprueba además que ffmpeg y OpenCV, que numeró los landmarks, cuentan igual. No guarda ninguna imagen; el JSON solo lleva cuentas.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { referenceVideos } from "../../apps/web/localReference.ts";

const RAIZ = path.resolve(import.meta.dirname, "../.."), WEB = path.join(RAIZ, "apps/web"), { chromium } = createRequire(path.join(WEB, "package.json"))("@playwright/test"), correr = promisify(execFile);
const A = process.argv.slice(2), val = (k, d) => { const i = A.indexOf(`--${k}`); return i < 0 ? d : A[i + 1]; }, BASE = A[0]?.startsWith("http") ? A[0].replace(/\/$/, "") : "http://localhost:5173", CV = process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python";
const W = 96, H = 54, VEC = 3, IGUAL = 0.5, Q = [0.1, 0.3, 0.5, 0.7, 0.9], { files } = referenceVideos(path.join(WEB, "public"));
const b = await chromium.launch(), page = await b.newPage(); await page.addInitScript(() => { globalThis.__APP_VERSION__ = "audit"; globalThis.__NC_DEFAULT__ = true; }); await page.goto(`${BASE}/favicon.svg`);
const todas = await page.evaluate(async () => { const { loadLifeprint } = await import("/src/lib/lifeprint.ts"), idx = await (await fetch("/avatars/private/video/index.json")).json(); return (await loadLifeprint()).map((e) => ({ g: e.glosa, file: e.file, n0: e.n, ...idx.clips[e.file] })); });
const sin = todas.filter((x) => !x.v), con = todas.filter((x) => x.v), codec = new Map();
const tanda = async (xs, n, f) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const x = xs[i++]; await f(x); } })); }, HILOS = Math.max(2, os.availableParallelism() >> 1);
await tanda([...new Set(con.map((x) => x.v))], HILOS, async (v) => { codec.set(v, (await correr("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name", "-of", "csv=p=0", files.get(v)])).stdout.trim()); });
const hash = (g) => createHash("sha256").update(`T18-video:${g}`).digest("hex"), raras = con.filter((x) => codec.get(x.v) !== "h264" || ![29.97, 30].includes(+x.fps.toFixed(2))), azar = con.slice().sort((x, y) => (hash(x.g) < hash(y.g) ? -1 : 1)).slice(0, A.includes("--todas") ? undefined : Number(val("palabras", 120)));
const lista = [...new Set([...azar, ...raras])], F = [], repetidos = []; let hechas = 0;
const norma = (a) => { const m = a.reduce((s, x) => s + x, 0) / a.length, d = Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length) || 1; return a.map((x) => (x - m) / d); }, ecm = (a, z) => a.reduce((s, x, i) => s + (x - z[i]) ** 2, 0) / a.length, dif = (a, z) => a.reduce((s, x, i) => s + Math.abs(x - z[i]), 0) / a.length;
/** los cuadros de `ks` que se parecen más a un vecino que al suyo */
async function medir(x, ks, W, H) {
  const a = Math.max(0, ks[0] - VEC), z = ks.at(-1) + VEC;
  const [app, ff] = await Promise.all([
    page.evaluate(async ([v, frames, W, H]) => {
      const { decodeFrames } = await import("/src/lib/referenceVideo.ts"), F = await decodeFrames(frames.map((f) => ({ v, f })), new AbortController().signal, () => {}), g = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high";
      const o = frames.map((f) => { g.drawImage(F.get({ v, f }), 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data; return Array.from({ length: W * H }, (_, i) => 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]); }); F.close(); return o;
    }, [x.v, ks, W, H]).catch((e) => String(e)),
    correr("ffmpeg", ["-v", "error", "-threads", "2", "-i", files.get(x.v), "-vf", `select=between(n\\,${a}\\,${z}),scale=${W}:${H}:flags=area,format=gray`, "-fps_mode", "passthrough", "-frames:v", String(z - a + 1), "-f", "rawvideo", "-"], { encoding: "buffer", maxBuffer: 1e9 }).then((r) => r.stdout),
  ]);
  if (typeof app === "string") return [{ k: null, por: app.slice(0, 120) }];
  const de = (f) => (f >= a && (f - a + 1) * W * H <= ff.length ? Array.from(ff.subarray((f - a) * W * H, (f - a + 1) * W * H)) : null);
  return ks.flatMap((k, i) => {
    const yo = norma(app[i]), c = Array.from({ length: 2 * VEC + 1 }, (_, j) => j - VEC).flatMap((d) => { const p = de(k + d); return p ? [{ d, p, e: ecm(yo, norma(p)) }] : []; }), mio = c.find((y) => y.d === 0), mejor = c.reduce((s, y) => (y.e < s.e ? y : s), c[0]);
    if (!mio) return [{ k: null, por: `ffmpeg no tiene el cuadro ${k}` }];
    return mejor.d !== 0 && dif(mio.p, mejor.p) > IGUAL ? [{ k, por: `cuadro ${k}: se parece más al ${mejor.d > 0 ? "+" : ""}${mejor.d}` }] : [];
  });
}
await tanda(lista, 4, async (x) => {
  let malos = await medir(x, Q.map((q) => x.i0 + Math.round(q * (x.n - 1))), W, H);
  // un cuadro casi quieto se confunde a 96 px, donde cada app reduce a su manera: se repite con más detalle, y ese resultado es el que vale
  const dudas = malos.filter((m) => m.k !== null); if (dudas.length) { repetidos.push(`${x.g}: ${dudas.map((m) => m.por).join(" · ")}`); malos = [...malos.filter((m) => m.k === null), ...(await medir(x, dudas.map((m) => m.k), 640, 360))]; }
  F.push({ x, codec: codec.get(x.v), malos: malos.map((m) => m.por) }); if (++hechas % 50 === 0) console.log(`${hechas}/${lista.length}`);
});
await b.close();
// ffmpeg contra OpenCV: el mismo cuadro, por número (OpenCV no lee AV1)
const cv = azar.filter((x) => codec.get(x.v) === "h264").slice(0, 25), dis = [];
await tanda(cv, 4, async (x) => {
  const k = x.i0 + (x.n >> 1), py = `import cv2,sys\nc=cv2.VideoCapture(sys.argv[1])\nfor i in range(int(sys.argv[2])+4):\n o,f=c.read()\n if i>=int(sys.argv[2])-3: sys.stdout.buffer.write(cv2.resize(cv2.cvtColor(f,cv2.COLOR_BGR2GRAY),(${W},${H}),interpolation=cv2.INTER_AREA).tobytes())`;
  const o = { encoding: "buffer", maxBuffer: 1e8 }, [p, f] = await Promise.all([correr(CV, ["-I", "-c", py, files.get(x.v), String(k)], o), correr("ffmpeg", ["-v", "error", "-i", files.get(x.v), "-vf", `select=eq(n\\,${k}),scale=${W}:${H}:flags=area,format=gray`, "-fps_mode", "passthrough", "-frames:v", "1", "-f", "rawvideo", "-"], o)]).then((r) => r.map((y) => Array.from(y.stdout)));
  const c = [-3, -2, -1, 0, 1, 2, 3].map((d, j) => ({ d, p: p.slice(j * W * H, (j + 1) * W * H) })).filter((y) => y.p.length).map((y) => ({ ...y, e: ecm(norma(f), norma(y.p)) })), mejor = c.reduce((s, y) => (y.e < s.e ? y : s)); if (mejor.d !== 0 && dif(mejor.p, c.find((y) => y.d === 0).p) > IGUAL) dis.push(`${x.g}: ${mejor.d}`);
});
const mal = F.filter((f) => f.malos.length), por = {}; for (const f of F) { const c = (por[f.codec] ??= { palabras: 0, mal: 0 }); c.palabras++; if (f.malos.length) c.mal++; }
for (const f of mal) console.log(`${f.x.g} [${f.codec} ${f.x.fps.toFixed(2)}] ${f.malos.join(" · ")}`); if (repetidos.length) console.log("repetidos a 640×360:", repetidos.join(" | ")); if (dis.length) console.log("OpenCV y ffmpeg cuentan distinto:", dis.join(", "));
const sal = { criterio: "D-I8-62, punto 2", con_video: con.length, sin_video: sin.length, medidas: F.length, cuadros: F.length * Q.length, repetidos_a_640: repetidos.length, por_codec: por, palabras_mal: mal.length, opencv: { comparadas: cv.length, distintas: dis.length }, largo_distinto: con.filter((x) => x.n !== x.n0).length };
console.log(JSON.stringify(sal, null, 1)); const f = val("json"); if (f) writeFileSync(f, `${JSON.stringify(sal, null, 1)}\n`); process.exit(mal.length || dis.length ? 1 : 0);
