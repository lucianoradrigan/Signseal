/** Decodifica con WebCodecs los cuadros que pide el comparador (I8, T18) y los devuelve uno a uno. No guarda ni envía nada. */
import { readVideoTrack, runsFor } from "./mp4";
import type { FromWorker, RefFrame } from "./referenceVideo";

/** píxeles que se guardan en total: a 4 bytes, unos 144 MB en la seña más larga */
const BUDGET = 36e6;
const say = (m: FromWorker, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t);

/**
 * Una copia reducida del cuadro, hecha por la CPU. `createImageBitmap(VideoFrame)` y `copyTo` en RGBA pasan por el proceso de la GPU y esperan detrás de
 * los dibujos del avatar: sin GPU, 0,3 s por cuadro y 30 s por seña. La copia en el formato del video tarda 1 ms, y el color se convierte aquí.
 */
async function copy(f: VideoFrame, size: ImageBitmapOptions): Promise<ImageBitmap> {
  const nv12 = f.format === "NV12"; if (f.format !== "I420" && !nv12) return createImageBitmap(f, size);
  const { width: W, height: H } = f.visibleRect!, raw = new Uint8Array(f.allocationSize()), P = await f.copyTo(raw), rgba = new Uint8ClampedArray(W * H * 4), px = new Uint32Array(rgba.buffer);
  toRgba(raw, P, nv12, W, H, f.colorSpace, px);
  return createImageBitmap(new ImageData(rgba, W, H), size);
}
/** YUV 4:2:0 a RGBA, en enteros de 16 bits de fracción. Sin matriz declarada, la de alta definición (BT.709), como hace el navegador */
export function toRgba(raw: Uint8Array, P: PlaneLayout[], nv12: boolean, W: number, H: number, cs: { matrix?: string | null; fullRange?: boolean | null }, px: Uint32Array) {
  const old = /^(smpte170m|bt470bg)$/.test(cs.matrix ?? ""), [kr, kb] = old ? [0.299, 0.114] : [0.2126, 0.0722], full = !!cs.fullRange, Q = 65536, yk = full ? Q : Math.round((Q * 255) / 219), ck = full ? 1 : 255 / 224, y0 = full ? 0 : 16;
  const rv = Math.round(Q * ck * 2 * (1 - kr)), bu = Math.round(Q * ck * 2 * (1 - kb)), gu = Math.round((Q * ck * 2 * kb * (1 - kb)) / (1 - kr - kb)), gv = Math.round((Q * ck * 2 * kr * (1 - kr)) / (1 - kr - kb));
  const [Y, U] = P, V = nv12 ? { offset: U.offset + 1, stride: U.stride } : P[2], step = nv12 ? 2 : 1, cut = (x: number) => (x < 0 ? 0 : x > 255 ? 255 : x);
  for (let r = 0, o = 0; r < H; r++) {
    const y = Y.offset + r * Y.stride, u = U.offset + (r >> 1) * U.stride, v = V.offset + (r >> 1) * V.stride;
    for (let c = 0; c < W; c++) {
      const l = (raw[y + c] - y0) * yk + 32768, k = (c >> 1) * step, cu = raw[u + k] - 128, cv = raw[v + k] - 128;
      px[o++] = 0xff000000 | (cut((l + bu * cu) >> 16) << 16) | (cut((l - gu * cu - gv * cv) >> 16) << 8) | cut((l + rv * cv) >> 16);
    }
  }
}

async function decode(dir: string, want: RefFrame[]) {
  // todos los cuadros en un mensaje: con el avatar dibujándose, la página atiende uno por dibujo y 96 sueltos tardaban 30 s
  const ready: { v: string; f: number; bitmap: ImageBitmap }[] = []; let told = 0;
  if (typeof VideoDecoder === "undefined") throw new Error("This browser can't open video frames (WebCodecs).");
  const files = new Map<string, Set<number>>(); for (const r of want) files.set(r.v, (files.get(r.v) ?? new Set()).add(r.f));
  for (const [v, set] of files) {
    const r = await fetch(dir + v, { cache: "no-store" }); if (!r.ok || !/video/.test(r.headers.get("content-type") ?? "")) throw new Error("The reference video is not available on this computer.");
    const buf = await r.arrayBuffer(), track = readVideoTrack(buf), k = Math.min(1, Math.sqrt(BUDGET / (want.length * track.width * track.height))), jobs: Promise<void>[] = [];
    const size = { resizeWidth: Math.round(track.width * k), resizeHeight: Math.round(track.height * k), resizeQuality: "medium" as const }; let failed: Error | null = null;
    const dec = new VideoDecoder({ error: (e) => { failed = e; }, output: (f) => {
      if (!set.has(f.timestamp)) { f.close(); return; }
      set.delete(f.timestamp); jobs.push(copy(f, size).then((bitmap) => { ready.push({ v, f: f.timestamp, bitmap }); if (performance.now() - told > 500) { told = performance.now(); say({ progress: ready.length / want.length }); } }).finally(() => f.close()));
    } });
    const cfg: VideoDecoderConfig = { codec: track.codec, codedWidth: track.width, codedHeight: track.height, ...(track.description ? { description: track.description } : {}) }, soft: VideoDecoderConfig = { ...cfg, hardwareAcceleration: "prefer-software" };
    dec.configure((await VideoDecoder.isConfigSupported(soft)).supported ? soft : cfg);
    for (const [a, z] of runsFor(track, set)) {
      for (let i = a; i <= z; i++) {
        // sin adelantarse demasiado: cada cuadro decodificado ocupa memoria hasta que se copia
        while (dec.decodeQueueSize > 16 && !failed) await new Promise((ok) => setTimeout(ok, 1));
        if (failed) throw failed;
        const s = track.samples[i]; dec.decode(new EncodedVideoChunk({ type: s.key ? "key" : "delta", timestamp: s.frame, data: new Uint8Array(buf, s.offset, s.size) }));
      }
      await dec.flush();
    }
    await Promise.all(jobs); dec.close(); if (failed) throw failed;
  }
  say({ frames: ready }, ready.map((x) => x.bitmap));
}
self.onmessage = ({ data }: MessageEvent<{ dir: string; want: RefFrame[] }>) => {
  decode(data.dir, data.want).catch((e) => say({ error: e instanceof Error ? e.message : String(e) }));
};
