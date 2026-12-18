/**
 * Arnés de paridad del extractor (solo en el servidor de desarrollo; no entra en el build de producción).
 * Usa el código REAL de packages/vision (VisionClient + vision.worker + adaptador de asl-core) sobre frames PNG
 * decodificados por OpenCV (tools/parity/prep.py). Lo maneja tools/parity/run.mjs con Playwright.
 */
import { fetchVerified, loadIndex, loadManifest, VisionClient, type VisionOut } from "@signseal/vision";

interface Vid { id: string; task: "hand" | "holistic"; n_frames: number; ts: number[]; width: number; height: number }
const clients: Partial<Record<Vid["task"], VisionClient>> = {};

async function client(task: Vid["task"]) {
  const idx = await loadIndex(), man = await loadManifest();
  const rel = (f: string) => `${idx.package}/${f}`;
  const tv = idx.runtime.tasks_vision;
  const [wasm, model] = await Promise.all([
    fetchVerified(`${tv}vision_wasm_module_internal.wasm`, idx.files[`${tv}vision_wasm_module_internal.wasm`].sha256),
    fetchVerified(rel(task === "hand" ? man.extractor.hand_task.file : man.extractor.holistic_task.file),
      idx.files[rel(task === "hand" ? man.extractor.hand_task.file : man.extractor.holistic_task.file)].sha256),
  ]);
  const c = new VisionClient();      // un worker nuevo por vídeo: marcas de tiempo desde cero, como en Python
  const delegate = new URLSearchParams(location.search).get("delegate") === "GPU" ? "GPU" : "CPU";
  await c.init(task, new URL(`/artifacts/${tv}vision_wasm_module_internal.js`, location.origin).href, wasm, model, delegate);
  (window as any).delegate = c.delegate;
  return c;
}

(window as any).runVideo = async (v: Vid) => {
  clients[v.task]?.close();
  const c = (clients[v.task] = await client(v.task));
  const per = v.task === "holistic" ? 132 * 4 : 21 * 3;
  const out = new Float32Array(v.n_frames * per);
  let resolve: (o: VisionOut) => void = () => {};
  c.onLandmarks((o) => resolve(o));
  const t0 = performance.now();
  for (let i = 0; i < v.n_frames; i++) {
    const blob = await (await fetch(`/__parity_frames/${v.id}/${String(i).padStart(5, "0")}.png`)).blob();
    const bmp = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    const done = new Promise<VisionOut>((r) => (resolve = r));
    c.send(bmp, v.ts[i], v.width, v.height, i);
    const o = await done;
    out.set(v.task === "holistic" ? o.frame! : o.hand!, i * per);
  }
  const ms = (performance.now() - t0) / v.n_frames;
  await fetch(`/__parity_out/${v.id}`, { method: "POST", body: out.buffer });
  return ms;
};
(window as any).ready = true;
document.getElementById("log")!.textContent = "ready";

/** I2.8 (D-I1-12): etiqueta de lateralidad de HandLandmarker JS por frame → [{label, wrist:[x,y]} | null]. */
(window as any).runHandLabels = async (v: Vid) => {
  clients.hand?.close();
  const c = (clients.hand = await client("hand"));
  const out: ({ label: string | null; wrist: [number, number] } | null)[] = [];
  let resolve: (o: VisionOut) => void = () => {};
  c.onLandmarks((o) => resolve(o));
  const get = async (u: string) => { for (let k = 0; ; k++) { try { return await (await fetch(u)).blob(); } catch (e) { if (k >= 4) throw e; await new Promise((r) => setTimeout(r, 500)); } } };
  for (let i = 0; i < v.n_frames; i++) {
    const blob = await get(`/__parity_frames/${v.id}/${String(i).padStart(5, "0")}.png`);
    const bmp = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    const done = new Promise<VisionOut>((r) => (resolve = r));
    c.send(bmp, v.ts[i], v.width, v.height, i);
    const o = await done;
    out.push(o.hand && o.hand[0] === o.hand[0] ? { label: o.handLabel ?? null, wrist: [o.hand[0], o.hand[1]] } : null);
  }
  return out;
};
