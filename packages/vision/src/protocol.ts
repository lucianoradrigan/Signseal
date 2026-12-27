/** Mensajes entre la página y los workers. */
export type VisionTask = "hand" | "holistic";
export type Delegate = "CPU" | "GPU";
export interface VisionInit { type: "init"; task: VisionTask; loaderUrl: string; wasm: Uint8Array<ArrayBuffer>; model: Uint8Array<ArrayBuffer>; delegate?: Delegate }
export interface VisionFrame { type: "frame"; bitmap: ImageBitmap; ts: number; w: number; h: number; seq: number }
export interface VisionOut { type: "landmarks"; seq: number; ts: number; w: number; h: number; ms: number;
  hand?: Float32Array; frame?: Float32Array; handLabel?: "Left" | "Right" | null }
export type ModelId = "m1_letras_v4" | "m2_palabras_v4" | "unico_v4" | "ctc_deletreo_v5";
export interface InferInit { type: "init"; ortBase: string; wasm: Uint8Array<ArrayBuffer>; models: Partial<Record<ModelId, Uint8Array<ArrayBuffer>>>; threads: number }
export interface InferRun { type: "run"; id: number; model: ModelId; feeds: Record<string, { data: Float32Array | Uint8Array; dims: number[]; dtype: "float32" | "bool" }> }
export interface InferOut { type: "result"; id: number; ms: number; outputs: Record<string, { data: Float32Array; dims: number[] }> }
export interface WorkerError { type: "error"; id?: number; /** el cuadro que no se pudo procesar */ seq?: number; message: string }
export interface Ready { type: "ready"; info: Record<string, unknown> }
