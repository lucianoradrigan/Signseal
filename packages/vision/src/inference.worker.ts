/// <reference lib="webworker" />
/** InferenceWorker: ONNX Runtime Web (wasm, multihilo si crossOriginIsolated). Pesos de modelos-v1.0.1 byte a byte. */
import * as ort from "onnxruntime-web/wasm";
import type { InferInit, InferRun, ModelId } from "./protocol";

declare const self: DedicatedWorkerGlobalScope;
const sessions: Partial<Record<ModelId, ort.InferenceSession>> = {};

self.onmessage = async (e: MessageEvent<InferInit | InferRun | { type: "close" }>) => {
  const m = e.data;
  try {
    if (m.type === "init") {
      ort.env.wasm.wasmPaths = { mjs: `${m.ortBase}ort-wasm-simd-threaded.mjs` };   // URL absoluta (Vite no la reescribe)
      ort.env.wasm.wasmBinary = m.wasm.buffer;
      ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, m.threads) : 1;
      ort.env.wasm.proxy = false;
      for (const [id, bytes] of Object.entries(m.models) as [ModelId, Uint8Array][]) {
        sessions[id] = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
      }
      self.postMessage({ type: "ready", info: { threads: ort.env.wasm.numThreads, isolated: self.crossOriginIsolated, backend: "wasm",
        models: Object.keys(sessions) } });
    } else if (m.type === "run") {
      const s = sessions[m.model];
      if (!s) throw new Error(`modelo ${m.model} no cargado`);
      const feeds: Record<string, ort.Tensor> = {};
      for (const [k, v] of Object.entries(m.feeds)) feeds[k] = new ort.Tensor(v.dtype, v.data as any, v.dims);
      const t0 = performance.now();
      const res = await s.run(feeds);
      const ms = performance.now() - t0;
      const outputs: Record<string, { data: Float32Array; dims: number[] }> = {};
      const tr: Transferable[] = [];
      for (const [k, t] of Object.entries(res)) {
        const d = new Float32Array(t.data as Float32Array);
        outputs[k] = { data: d, dims: [...t.dims] };
        tr.push(d.buffer);
      }
      self.postMessage({ type: "result", id: m.id, ms, outputs }, tr);
    } else if (m.type === "close") {
      for (const s of Object.values(sessions)) await s?.release();
      self.close();
    }
  } catch (err) {
    self.postMessage({ type: "error", id: (m as InferRun).id, message: String((err as Error)?.message ?? err) });
  }
};
