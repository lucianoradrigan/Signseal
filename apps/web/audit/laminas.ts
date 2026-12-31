/**
 * S3: láminas video | Woman | Man de una letra o una palabra, de cuerpo entero y de mano, en inicio, pico y final, y MediaPipe
 * sobre la mano dibujada. Todo queda en tools/audit/out/ (ignorada por git): los fotogramas tienen derechos reservados.
 */
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { keyframes, type RigPose } from "@signseal/asl-core";
import { ASL_MODELS } from "@/lib/playerPoses";
import { type Animacion, QUIENES, type Quien, reloj, WEB } from "./catalogo";
import type { Toma } from "./estudio";
import type { Lado } from "./geom";
import { tramoDe } from "./medir";
import { type P2, type Referencia, type RefLetra, VIDEO } from "./referencia";

const correr = promisify(execFile), RAIZ = path.join(WEB, "../..");
export const SALIDA = path.join(RAIZ, "tools/audit/out");
const FFMPEG = process.env.FFMPEG ?? "ffmpeg", PY = process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python";

/** un instante de la seña: qué cuadro del avatar y qué momento y recorte del video */
interface Instante { nombre: string; i: number; lado: Lado; video: { archivo: string; t: number; centro: P2 | null; palma: number; /** centro y ancho de los hombros: encuadra el cuerpo como en el avatar */ cuerpo?: { centro: P2; hombros: number } } | null }
/** `tira`: varios instantes seguidos, una fila por video, Woman y Man, en dos archivos (cuerpo y mano) */
export interface Pedido { id: string; nombre: string; titulo: string; poses: RigPose[]; instantes: Instante[]; sola: boolean; giros: number[]; tira?: boolean }
/** detección de MediaPipe sobre la mano dibujada (fracción de instantes) y error de yemas contra la del video (palmas) */
export interface S3 { deteccion: number; yemas: number | null }
export type S3Resultado = Record<Quien, S3> & { archivo: string; /** la misma detección sobre el video: el máximo que se puede pedir */ video: number | null };

const seguro = (s: string) => s.normalize("NFKD").replace(/[^\w-]+/g, "_");
export function pedidoLetra(a: Animacion, L: string, ref: RefLetra | null): Pedido {
  const tr = tramoDe(a), mov = !!ref?.trazo && (L === "J" || L === "Z"), n = ref?.trazo?.length ?? 1;
  const video = (k: number) => { if (!ref) return null; const p = mov ? ref.trazo![k] : ref.img; return { archivo: VIDEO.alfabeto, t: ref.t + k / 30, centro: medio(p), palma: ref.palma }; };
  const ins = mov ? [["inicio", tr.a, 0], ["pico", Math.round((tr.a + tr.b - 1) / 2), Math.round((n - 1) / 2)], ["final", tr.b - 1, n - 1]] as const : [["sostenida", Math.floor(a.poses.length / 2), 0]] as const;
  return { id: a.id, nombre: `letra_${L}`, titulo: `Letra ${L}`, poses: a.poses, sola: true, giros: mov ? [] : [-40, 40], instantes: ins.map(([nombre, i, k]) => ({ nombre, i, lado: "right", video: video(k) })) };
}
/** centro de encuadre: igual que en el avatar, cerca del nudillo del medio */
export const medio = (p: P2[]): P2 => [p[0][0] + (p[9][0] - p[0][0]) * 0.95, p[0][1] + (p[9][1] - p[0][1]) * 0.95];
export function pedidoPalabra(a: Animacion & { ref: Referencia | null }, tira = 0): Pedido {
  const tr = tramoDe(a), ref = a.ref, r = ref ? reloj(a, ref) : null;
  // la mano que más se mueve en el video
  const mueve = (h: Lado) => { let s = 0; const c = ref?.cuadros ?? []; for (let t = 1; t < c.length; t++) { const x = c[t].mano[h], y = c[t - 1].mano[h]; if (x && y) s += Math.hypot(x.p[8][0] - y.p[8][0], x.p[8][1] - y.p[8][1]); } return s; };
  const lado: Lado = mueve("left") > 1.3 * mueve("right") ? "left" : "right";
  const kf = tira ? Array.from({ length: tira }, (_, k) => Math.round(tr.a + ((tr.b - 1 - tr.a) * k) / Math.max(1, tira - 1))) : keyframes(a.clip.frames).map((k) => Math.min(tr.b - 1, Math.max(tr.a, k)));
  return { id: a.id, nombre: `palabra_${seguro(a.glosa)}`, titulo: `${a.glosa} (${a.fuente})`, poses: a.poses, sola: false, giros: [], tira: tira > 0, instantes: kf.map((i, k) => {
    const t = r ? r(i) : 0;
    // si en ese cuadro el video no muestra la mano, se encuadra donde estaba en el cuadro más cercano en que sí
    const m = ref?.cuadros.map((c, j) => ({ m: c.mano[lado], d: Math.abs(j - t) })).filter((x) => x.m).sort((a, b) => a.d - b.d)[0]?.m;
    const c = ref?.cuadros.map((x, j) => ({ c: x.centro, d: Math.abs(j - t) })).filter((x) => Number.isFinite(x.c[0])).sort((a, b) => a.d - b.d)[0]?.c;
    return { nombre: tira ? `${k + 1} de ${tira}` : ["inicio", "pico", "final"][k], i, lado, video: ref?.video ? { archivo: ref.video.archivo, t: ref.video.t0 + t / ref.fps, centro: m ? medio(m.p) : null, palma: ref.palma, cuerpo: c && { centro: c, hombros: ref.hombros } } : null };
  }) };
}

/** abre un servidor propio en un puerto propio (no 5173) y un navegador sin ventana, sin GPU */
export async function abrirEstudio(paginas = 2, /** con la tarjeta gráfica */ gpu = false) {
  const req = createRequire(path.join(WEB, "package.json"));
  // con require: el cargador de Vite intentaría transformar estos paquetes
  const { createServer } = req("vite") as typeof import("vite");
  const { chromium } = req("@playwright/test") as typeof import("@playwright/test");
  const srv = await createServer({ configFile: false, root: WEB, logLevel: "error", cacheDir: path.join(WEB, "node_modules/.vite-estudio"), resolve: { alias: { "@": path.join(WEB, "src") } },
    define: { __NC_DEFAULT__: "true", __APP_VERSION__: '"audit"' }, optimizeDeps: { noDiscovery: true, include: ["three", ...["loaders/GLTFLoader", "loaders/DRACOLoader", "loaders/KTX2Loader", "libs/meshopt_decoder.module"].map((x) => `three/examples/jsm/${x}.js`)] }, server: { host: "127.0.0.1", port: Number(process.env.SIGNSEAL_AUDIT_PORT ?? 5183), strictPort: false, hmr: false, watch: null } });
  await srv.listen();
  const url = `${srv.resolvedUrls!.local[0]}audit/estudio.html`, br = await chromium.launch(gpu ? { args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] } : {});
  const abrir = async () => { const p = await br.newPage(); p.on("pageerror", (e) => console.error("estudio:", e.message)); await p.goto(url); await p.waitForFunction(() => !!window.estudio, null, { timeout: 120_000 }); await p.evaluate((u) => window.estudio!.preparar(u), Object.values(ASL_MODELS) as string[]); return p; };
  const ps = [await abrir()]; ps.push(...(await Promise.all(Array.from({ length: paginas - 1 }, abrir))));
  return { ps, cerrar: async () => { await br.close(); await srv.close(); } };
}

/** dibuja muchas tomas sueltas, cada una en su archivo */
export async function fotografiar(tomas: { f: string; t: Toma }[], paginas = 4): Promise<void> {
  const est = await abrirEstudio(paginas), cola = [...tomas];
  try { await Promise.all(est.ps.map(async (pg) => { for (let x = cola.shift(); x; x = cola.shift()) { const u = await pg.evaluate((t) => window.estudio!.foto(t), x.t); writeFileSync(x.f, Buffer.from(u.slice(u.indexOf(",") + 1), "base64")); } })); } finally { await est.cerrar(); }
}

/** dibuja, saca los fotogramas, compone las láminas y pasa MediaPipe por las manos dibujadas */
export async function hacerLaminas(pedidos: Pedido[], paginas = 2): Promise<Map<string, S3Resultado>> {
  const tmp = path.join(SALIDA, `tmp_${process.pid}`), dest = path.join(SALIDA, "laminas");
  mkdirSync(tmp, { recursive: true }); mkdirSync(dest, { recursive: true });
  try {
    const est = await abrirEstudio(Math.min(paginas, pedidos.length));
    try {
    const cola = pedidos.map((p, n) => ({ p, n })), plan: unknown[] = [];
    await Promise.all(est.ps.map(async (pg) => {
      for (let x = cola.shift(); x; x = cola.shift()) {
        const { p, n } = x, filas: unknown[] = [];
        const foto = async (t: Toma, f: string) => { const u = await pg.evaluate((q) => window.estudio!.foto(q), t); writeFileSync(path.join(tmp, f), Buffer.from(u.slice(u.indexOf(",") + 1), "base64")); return f; };
        for (const [k, e] of p.instantes.entries()) {
          const poses = p.poses.slice(Math.max(0, e.i - 8), e.i + 1), base = `${n}_${k}`, cuerpo: Record<string, string> = {}, mano: Record<string, string> = {}, giros: Record<string, string[]> = {};
          for (const q of QUIENES) {
            cuerpo[q] = await foto({ url: ASL_MODELS[q], poses, vista: "cuerpo", lado: e.lado, W: 420, H: 420 }, `${base}_${q}_c.png`);
            mano[q] = await foto({ url: ASL_MODELS[q], poses, vista: "mano", lado: e.lado, sola: p.sola, W: 420, H: 420 }, `${base}_${q}_m.png`);
            giros[q] = []; for (const g of p.giros) giros[q].push(await foto({ url: ASL_MODELS[q], poses, vista: "mano", lado: e.lado, sola: p.sola, giro: g, W: 420, H: 420 }, `${base}_${q}_g${g}.png`));
          }
          let video: unknown = null;
          if (e.video) { const f = `${base}_v.png`; await correr(FFMPEG, ["-v", "error", "-y", "-ss", e.video.t.toFixed(4), "-i", e.video.archivo, "-frames:v", "1", path.join(tmp, f)]); video = { f, centro: e.video.centro, palma: e.video.palma, cuerpo: e.video.cuerpo }; }
          filas.push({ nombre: e.nombre, lado: e.lado, cuerpo, mano, giros, video });
        }
        plan.push({ id: p.id, titulo: p.titulo, tira: !!p.tira, salida: path.join(dest, `${p.nombre}${p.tira ? "_tira" : ""}.jpg`), filas });
      }
    }));
    writeFileSync(path.join(tmp, "plan.json"), JSON.stringify(plan));
  } finally { await est.cerrar(); }
    await correr(PY, [path.join(RAIZ, "tools/audit/lamina.py"), tmp], { maxBuffer: 1 << 26 });
    const r = JSON.parse(readFileSync(path.join(tmp, "s3.json"), "utf8")) as Record<string, S3Resultado>;
    return new Map(Object.entries(r));
  } finally { if (!process.env.AUDIT_CONSERVAR) rmSync(tmp, { recursive: true, force: true }); }
}
