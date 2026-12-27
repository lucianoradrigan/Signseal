/** Runtime de un modo: descarga verificada, VisionWorker + InferenceWorker y bomba de frames de la cámara. */
import type { Manifest } from "@signseal/asl-core";
import { type ArtifactIndex, bundleFor, fetchBundle, loadIndex, loadManifest, type Mode, type Progress } from "./artifacts";
import { type CameraHandle, processSize } from "./camera";
import { Ladder } from "./ladder";
import type { Delegate, InferOut, ModelId, Ready, VisionOut, VisionTask, WorkerError } from "./protocol";
import { Meter } from "./telemetry";

function rpcWorker(w: Worker) {
  let ready: ((r: Ready) => void) | null = null, fail: ((e: Error) => void) | null = null;
  const pending = new Map<number, { res: (o: InferOut) => void; rej: (e: Error) => void }>();
  let onLm: ((o: VisionOut) => void) | null = null, onLost: ((seq: number) => void) | null = null;
  w.onmessage = (e: MessageEvent<Ready | InferOut | VisionOut | WorkerError>) => {
    const m = e.data;
    if (m.type === "ready") ready?.(m);
    else if (m.type === "result") { pending.get(m.id)?.res(m); pending.delete(m.id); }
    else if (m.type === "landmarks") onLm?.(m);
    else if (m.type === "error") {
      const err = new Error(m.message);
      if (m.seq !== undefined) onLost?.(m.seq);
      if (m.id !== undefined && pending.has(m.id)) { pending.get(m.id)!.rej(err); pending.delete(m.id); } else fail?.(err);
    }
  };
  let onDead: ((e: Error) => boolean) | null = null;
  w.onerror = (e) => { const err = new Error(e.message); if (!onDead?.(err)) fail?.(err); };
  return {
    whenReady: () => new Promise<Ready>((res, rej) => { ready = res; fail = rej; }),
    pending, setOnLandmarks: (f: (o: VisionOut) => void) => { onLm = f; }, setOnLost: (f: (seq: number) => void) => { onLost = f; }, /** error sin atrapar en el worker; true: ya está resuelto */ setOnDead: (f: (e: Error) => boolean) => { onDead = f; }, onFail: (f: (e: Error) => void) => { fail = f; },
  };
}

export class InferenceClient {
  private w: Worker; private r: ReturnType<typeof rpcWorker>; private id = 0; info: Record<string, unknown> = {};
  constructor() {
    this.w = new Worker(new URL("./inference.worker.ts", import.meta.url), { type: "module", name: "inference" });
    this.r = rpcWorker(this.w);
  }
  async init(ortBase: string, wasm: Uint8Array<ArrayBuffer>, models: Partial<Record<ModelId, Uint8Array<ArrayBuffer>>>) {
    const threads = Math.min(4, Math.max(1, Math.floor((navigator.hardwareConcurrency ?? 2) / 2)));
    const p = this.r.whenReady();
    this.w.postMessage({ type: "init", ortBase, wasm, models, threads });
    this.info = (await p).info;
  }
  run(model: ModelId, feeds: Record<string, { data: Float32Array | Uint8Array; dims: number[]; dtype: "float32" | "bool" }>): Promise<InferOut> {
    const id = ++this.id;
    return new Promise((res, rej) => { this.r.pending.set(id, { res, rej }); this.w.postMessage({ type: "run", id, model, feeds }); });
  }
  close() { this.w.postMessage({ type: "close" }); setTimeout(() => this.w.terminate(), 500); }
}

/** cuánto se espera a los demás workers de visión cuando el primero ya está listo */
const LANE_MS = 10_000;
/**
 * MediaPipe en uno o más workers. Con varios se turnan los cuadros: cada uno tarda lo mismo, pero a la vez salen más por segundo (D-PN-14).
 * Los resultados se entregan siempre en el orden en que se mandaron: la rejilla de 30 descarta un cuadro anterior al último.
 */
export class VisionClient {
  private lanes: { w: Worker; r: ReturnType<typeof rpcWorker>; busy: number }[]; private queue: { seq: number; w: Worker; out: VisionOut | "lost" | null }[] = [];
  private listener: ((o: VisionOut) => void) | null = null; private fail: ((e: Error) => void) | null = null;
  constructor(lanes = 1) {
    this.lanes = Array.from({ length: lanes }, (_, i) => {
      const w = new Worker(new URL("./vision.worker.ts", import.meta.url), { type: "module", name: `vision${i || ""}` });
      return { w, r: rpcWorker(w), busy: 0 };
    });
    for (const l of this.lanes) {
      l.r.setOnLandmarks((o) => { l.busy = Math.max(0, l.busy - 1); this.deliver(o.seq, o); });
      l.r.setOnLost((seq) => { l.busy = Math.max(0, l.busy - 1); this.deliver(seq, "lost"); });
      l.r.setOnDead(() => this.drop(l.w));
    }
  }
  /** Un worker caído en marcha: si queda otro, se sigue con él y sus cuadros se dan por perdidos. Antes de estar listo, o si es el único, lo resuelve quien espera */
  private drop(w: Worker): boolean {
    if (!this.up || this.lanes.length < 2) return false;
    this.lanes = this.lanes.filter((l) => l.w !== w); w.terminate();
    for (const { seq } of this.queue.filter((x) => x.w === w && !x.out)) this.deliver(seq, "lost");
    return true;
  }
  private up = false;
  delegate: Delegate = "CPU";
  /** cuadros en vuelo */
  get busy() { return this.queue.length; }
  get size() { return this.lanes.length; }
  /** Basta con el primero: si otro no arranca (poca memoria), o tarda más de `LANE_MS` tras él, se sigue sin él. */
  async init(task: VisionTask, loaderUrl: string, wasm: Uint8Array<ArrayBuffer>, model: Uint8Array<ArrayBuffer>, delegate: Delegate = "CPU") {
    const starts = this.lanes.map((l) => {
      const p = l.r.whenReady();
      l.w.postMessage({ type: "init", task, loaderUrl, wasm, model, delegate });
      return p;
    });
    const late = () => starts[0].then(() => new Promise<never>((_, no) => { setTimeout(() => no(new Error("vision lane timeout")), LANE_MS); }));
    const up = await Promise.allSettled(starts.map((p, i) => (i ? Promise.race([p, late()]) : p)));
    if (up[0].status === "rejected") throw up[0].reason;
    this.delegate = (up[0].value.info?.delegate as Delegate) ?? "CPU";
    this.lanes = this.lanes.filter((l, i) => up[i].status === "fulfilled" || (l.w.terminate(), false));
    this.up = true;
    if (this.fail) this.onError(this.fail);
  }
  onLandmarks(f: (o: VisionOut) => void) { this.listener = f; }
  onError(f: (e: Error) => void) { this.fail = f; for (const l of this.lanes) l.r.onFail(f); }
  send(bitmap: ImageBitmap, ts: number, w: number, h: number, seq: number) {
    const l = this.lanes.reduce((a, b) => (b.busy < a.busy ? b : a));
    l.busy++; this.queue.push({ seq, w: l.w, out: null });
    l.w.postMessage({ type: "frame", bitmap, ts, w, h, seq }, [bitmap]);
  }
  /** El que llega antes que uno anterior lo espera; uno que falló no detiene a los demás. */
  private deliver(seq: number, out: VisionOut | "lost") {
    const q = this.queue.find((x) => x.seq === seq);
    if (!q) return;
    q.out = out;
    while (this.queue[0]?.out) { const { out: o } = this.queue.shift()!; if (o && o !== "lost") this.listener?.(o); }
  }
  close() { for (const { w } of this.lanes) { w.postMessage({ type: "close" }); setTimeout(() => w.terminate(), 500); } }
}

export interface Runtime { mode: Mode; manifest: Manifest; index: ArtifactIndex; vision: VisionClient; infer: InferenceClient; meter: Meter; close: () => void }

const MODELS: Record<Mode, ModelId[]> = { letters: ["m1_letras_v4"], words: ["m2_palabras_v4"], turns: ["unico_v4", "ctc_deletreo_v5"] };

/** Descarga, verifica y arranca los workers de un modo. */
export async function createRuntime(mode: Mode, onProgress?: Progress, signal?: AbortSignal, opts: { delegate?: Delegate; /** workers de MediaPipe */ lanes?: number; /** ONNX que se usa en lugar del de la release (solo pruebas en desarrollo) */ models?: Partial<Record<ModelId, Uint8Array<ArrayBuffer>>> } = {}): Promise<Runtime> {
  const [index, manifest] = await Promise.all([loadIndex(), loadManifest()]);
  const files = bundleFor(mode, index, manifest);
  const bytes = await fetchBundle(files, index, onProgress, signal);
  const abs = (rel: string) => new URL(`/artifacts/${rel}`, location.origin).href;
  const vision = new VisionClient(opts.lanes), infer = new InferenceClient();
  const task: VisionTask = mode === "letters" ? "hand" : "holistic";
  const taskFile = `${index.package}/${mode === "letters" ? manifest.extractor.hand_task.file : manifest.extractor.holistic_task.file}`;
  const models: Partial<Record<ModelId, Uint8Array<ArrayBuffer>>> = {};
  for (const id of MODELS[mode]) models[id] = opts.models?.[id] ?? bytes[`${index.package}/${manifest.modelos[id].file}`];
  const close = () => { vision.close(); infer.close(); };
  try { await Promise.all([
    vision.init(task, abs(`${index.runtime.tasks_vision}vision_wasm_module_internal.js`),
      bytes[`${index.runtime.tasks_vision}vision_wasm_module_internal.wasm`], bytes[taskFile], opts.delegate ?? "CPU"),
    infer.init(abs(index.runtime.ort), bytes[`${index.runtime.ort}ort-wasm-simd-threaded.wasm`], models),
  ]); } catch (e) { close(); throw e; }               // sin esto, cada reintento dejaría vivos los workers del anterior
  await warmUp(infer, MODELS[mode]);
  const meter = new Meter();
  meter.set({ threads: Number(infer.info.threads ?? 1), isolated: Boolean(infer.info.isolated), backend: `${String(infer.info.backend ?? "wasm")} · MP ${vision.delegate}` });
  return { mode, manifest, index, vision, infer, meter, close };
}

/** Primera inferencia de cada modelo durante la carga (la primera ejecución de ORT reserva memoria y compila). */
async function warmUp(infer: InferenceClient, ids: ModelId[]) {
  const z = (n: number) => new Float32Array(n);
  const v = (n: number) => { const a = new Uint8Array(n); a[0] = 1; return a; };
  type Feed = { data: Float32Array | Uint8Array; dims: number[]; dtype: "float32" | "bool" };
  for (const id of ids) {
    const feeds: Record<string, Feed> = id === "m1_letras_v4"
      ? { hand: { data: z(63), dims: [1, 21, 3], dtype: "float32" as const }, mirror: { data: z(1), dims: [1], dtype: "float32" as const } }
      : id === "ctc_deletreo_v5"
        ? { features: { data: z(32 * 522), dims: [1, 32, 174, 3], dtype: "float32" as const }, valid: { data: v(32), dims: [1, 32], dtype: "bool" as const } }
        : { features: { data: z(96 * 522), dims: [1, 96, 174, 3], dtype: "float32" as const }, valid: { data: v(96), dims: [1, 96], dtype: "bool" as const } };
    await infer.run(id, feeds).catch(() => undefined);
  }
}

/** parte de un cuadro, en [0, 1] y sin espejo */
export interface Region { x: number; y: number; w: number; h: number }
/** Bomba de frames: requestVideoFrameCallback → ImageBitmap reducida → VisionWorker (como mucho 1 en vuelo). */
export class FramePump {
  private handle = 0; private seq = 0; private running = false; private lastT = performance.now(); private preparing = false;
  /** frames en vuelo: 2 deja uno listo en la cola del worker mientras corre el otro (Holistic ≈ 70 ms en CPU) */
  maxInFlight = 1;
  /** seq → instante (performance.now) en que se capturó el frame: latencia de decisión */
  readonly sentAt = new Map<number, number>();
  /** parte del cuadro que se manda, en [0, 1]; null, entero. Se consulta en cada cuadro */
  region: (() => Region | null) | null = null;
  /** seq → qué parte se mandó y el tamaño del cuadro entero a esa escala */
  readonly sentRegion = new Map<number, { r: Region; w: number; h: number }>();
  constructor(private cam: CameraHandle, private vision: VisionClient, private meter: Meter, readonly ladder: Ladder,
    private onLadder?: (step: number) => void) {}
  start() {
    this.running = true;
    const v = this.cam.video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number };
    const tick = async (_now: number, meta?: { mediaTime: number }) => {
      if (!this.running) return;
      this.seq++;
      const now = performance.now();
      if (this.ladder.update(this.meter.t.fps, now - this.lastT)) { this.meter.set({ ladder: this.ladder.step }); this.onLadder?.(this.ladder.step); }
      this.lastT = now;
      const skip = this.preparing || this.vision.busy >= this.maxInFlight || (this.ladder.skipOdd && this.seq % 2 === 1);
      if (skip) this.meter.drop();
      else if (v.videoWidth > 0) {
        const r = this.region?.() ?? null, W = v.videoWidth, H = v.videoHeight;
        const cut = r && { x: Math.round(r.x * W), y: Math.round(r.y * H), w: Math.max(1, Math.round(r.w * W)), h: Math.max(1, Math.round(r.h * H)) };
        const [w, h] = processSize(cut?.w ?? W, cut?.h ?? H, this.ladder.maxSide), size = { resizeWidth: w, resizeHeight: h, resizeQuality: "medium" } as const;
        this.preparing = true;
        try {
          const bmp = await (cut ? createImageBitmap(v, cut.x, cut.y, cut.w, cut.h, size) : createImageBitmap(v, size));
          const ts = meta ? meta.mediaTime * 1000 : now;
          this.sentAt.set(this.seq, now);
          if (this.sentAt.size > 120) this.sentAt.delete(this.sentAt.keys().next().value!);
          if (cut) this.sentRegion.set(this.seq, { r: { x: cut.x / W, y: cut.y / H, w: cut.w / W, h: cut.h / H }, w: (w * W) / cut.w, h: (h * H) / cut.h });
          if (this.sentRegion.size > 120) this.sentRegion.delete(this.sentRegion.keys().next().value!);
          this.vision.send(bmp, ts, w, h, this.seq);
        } catch { /* vídeo aún sin frame */ } finally { this.preparing = false; }
      }
      schedule();
    };
    const schedule = () => {
      if (!this.running) return;
      if (v.requestVideoFrameCallback) this.handle = v.requestVideoFrameCallback(tick);
      else this.handle = requestAnimationFrame((n) => tick(n));
    };
    schedule();
  }
  stop() {
    this.running = false;
    const v = this.cam.video as any;
    if (v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(this.handle); else cancelAnimationFrame(this.handle);
  }
}

/** Runtime solo de visión (captura T3): un extractor, sin modelos ONNX. */
export interface VisionRuntime { task: VisionTask; manifest: Manifest; index: ArtifactIndex; vision: VisionClient; meter: Meter; close: () => void }
export async function createVisionRuntime(task: VisionTask, onProgress?: Progress, signal?: AbortSignal): Promise<VisionRuntime> {
  const [index, manifest] = await Promise.all([loadIndex(), loadManifest()]);
  const taskFile = `${index.package}/${task === "hand" ? manifest.extractor.hand_task.file : manifest.extractor.holistic_task.file}`;
  const files = [`${index.runtime.tasks_vision}vision_wasm_module_internal.js`, `${index.runtime.tasks_vision}vision_wasm_module_internal.wasm`, taskFile];
  const bytes = await fetchBundle(files, index, onProgress, signal);
  const vision = new VisionClient();
  await vision.init(task, new URL(`/artifacts/${files[0]}`, location.origin).href, bytes[files[1]], bytes[taskFile]);
  return { task, manifest, index, vision, meter: new Meter(), close: () => vision.close() };
}
