/// <reference lib="webworker" />
/** VisionWorker: MediaPipe tasks-vision 1.1.0 (CPU, VIDEO, umbrales por defecto; igual que la referencia de paridad). */
import { HandLandmarker, HolisticLandmarker } from "@mediapipe/tasks-vision";
import { handToFrame, holisticToFrame } from "@signseal/asl-core";
import type { VisionFrame, VisionInit, VisionOut } from "./protocol";

declare const self: DedicatedWorkerGlobalScope;
let lm: HandLandmarker | HolisticLandmarker | null = null;
let task: VisionInit["task"] = "hand";
let lastTs = -1;

self.onmessage = async (e: MessageEvent<VisionInit | VisionFrame | { type: "close" }>) => {
  const m = e.data;
  try {
    if (m.type === "init") {
      task = m.task;
      const wasmUrl = URL.createObjectURL(new Blob([m.wasm], { type: "application/wasm" }));
      const fileset = { wasmLoaderPath: m.loaderUrl, wasmBinaryPath: wasmUrl };
      const base = { baseOptions: { modelAssetBuffer: m.model, delegate: "CPU" as const }, runningMode: "VIDEO" as const };
      lm = m.task === "holistic" ? await HolisticLandmarker.createFromOptions(fileset, base)
        : await HandLandmarker.createFromOptions(fileset, { ...base, numHands: 1 });
      self.postMessage({ type: "ready", info: { task: m.task } });
    } else if (m.type === "frame") {
      if (!lm) { m.bitmap.close(); return; }
      const ts = Math.max(m.ts, lastTs + 1);           // detectForVideo exige marcas de tiempo crecientes
      lastTs = ts;
      const t0 = performance.now();
      const res = lm.detectForVideo(m.bitmap, ts) as any;
      m.bitmap.close();
      const out: VisionOut = { type: "landmarks", seq: m.seq, ts: m.ts, w: m.w, h: m.h, ms: performance.now() - t0 };
      if (task === "hand") { out.hand = handToFrame(res); out.handLabel = res.handedness?.[0]?.[0]?.categoryName ?? null; }
      else out.frame = holisticToFrame(res);
      const tr = [out.hand?.buffer ?? out.frame!.buffer] as Transferable[];
      self.postMessage(out, tr);
    } else if (m.type === "close") {
      lm?.close(); lm = null; self.close();
    }
  } catch (err) {
    self.postMessage({ type: "error", message: String((err as Error)?.message ?? err) });
  }
};
