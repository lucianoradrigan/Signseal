/**
 * Motor de turnos (beta, Labs, NC) — SPEC §7–§8, apertura EXPLÍCITA (la app abre y cierra el turno):
 * Holistic → rejilla de 30 fps → OnlinePreprocessor desde el primer frame del turno → al cerrar:
 *  - compuerta de cara (D1, requiere_cara) sobre el segmento principal;
 *  - unico_v4 sobre el segmento principal (segment_activity) muestreado a 96 → probs y type (softmax);
 *  - ctc_deletreo_v5 sobre los frames completos del turno (primeros 320) → haz 8 → lectura sin ajustar y ajustada
 *    con el diccionario (CtcDictionary);
 *  - rest_gate (informativo en explícito) y free_turn_decision_v6(mode = "explicito").
 */
import { ActivitySegmenter, beamSearch, CTC_TMAX, ctcConf, CtcDictionary, faceGate, frameToNested, freeTurnDecisionV6,
  OnlinePreprocessor, restGate, sample96, type Gate, type TurnDecision, type TurnTh } from "@signseal/asl-core";
import type { CameraHandle } from "./camera";
import { framingHolistic, type FramingIssue } from "./framing";
import { Ladder } from "./ladder";
import { TimeResampler } from "./resample";
import { FramePump, type Runtime } from "./runtime";

export interface TurnFrame { framing: FramingIssue; open: boolean; frames: number }
export interface TurnResult {
  decision: TurnDecision; raw: string | null; adjusted: string | null; typeProbs: number[]; faceRate: number;
  gate: { block: boolean; frac: number }; frames: number; latencyMs: number; word: { id: string; p: number } | null;
  /** probabilidades de unico_v4 (registro de intentos, I2.6) */ probs?: number[];
}
const has = (f: Float32Array, a: number, b: number) => { for (let k = a; k < b; k++) if (f[k * 4] === f[k * 4]) return true; return false; };
const softmax = (x: ArrayLike<number>) => { const m = Math.max(...Array.from(x)); const e = Array.from(x, (v) => Math.exp(v - m)); const s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); };

export class TurnsEngine {
  readonly pump: FramePump; private res = new TimeResampler(30);
  private op: OnlinePreprocessor | null = null; private raw: Float32Array[] = []; private open = false; private busy = false;
  private frameL = new Set<(f: TurnFrame) => void>(); private resultL = new Set<(r: TurnResult) => void>();
  readonly classes: string[]; readonly th: TurnTh; readonly gate: Gate;
  /** turno máximo (s): 320 frames del CTC ≈ 10,7 s */
  maxMs = 10_000; private t0 = 0;

  constructor(private rt: Runtime, private cam: CameraHandle, private opts: { dominant: "left" | "right"; dict: CtcDictionary | null }, onLadder?: (s: number) => void) {
    const modo = rt.manifest.modos.turnos as any;
    this.classes = rt.manifest.modelos.unico_v4.classes as string[];
    this.th = modo?.umbrales ?? { tau_palabra: 0.3, tau_deletreo: 0.6 };
    const { y_cintura, x_lim, v_muneca, v_dedos, n_quieto, rho } = modo?.compuerta ?? {};
    this.gate = { y_cintura, x_lim: x_lim ?? null, v_muneca, v_dedos, n_quieto, rho };
    this.pump = new FramePump(cam, rt.vision, rt.meter, new Ladder("words"), onLadder);
    this.pump.maxInFlight = 2;
    rt.vision.onLandmarks((o) => {
      rt.meter.frame(); rt.meter.sample("visionMs", o.ms);
      for (const g of this.res.push(o.ts, o.frame!)) this.step(g);
    });
  }
  start() { this.pump.start(); }
  stop() { this.pump.stop(); }
  onFrame(f: (fr: TurnFrame) => void) { this.frameL.add(f); return () => { this.frameL.delete(f); }; }
  onResult(f: (r: TurnResult) => void) { this.resultL.add(f); return () => { this.resultL.delete(f); }; }
  get isOpen() { return this.open; }

  /** Abre el turno: el estado causal del preprocesado empieza en el siguiente frame. */
  openTurn() {
    if (this.open || this.busy) return;
    this.op = new OnlinePreprocessor({ fps: 30, width: this.cam.width, height: this.cam.height, dominant_hand: this.opts.dominant });
    this.raw = []; this.open = true; this.t0 = performance.now();
  }
  /** Cierra el turno y decide. */
  closeTurn() { if (this.open) { this.open = false; void this.finish(); } }
  cancel() { this.open = false; }

  private step(g: Float32Array) {
    if (this.open && this.op) {
      this.raw.push(g);
      this.op.push(frameToNested(g));
      if (performance.now() - this.t0 > this.maxMs) this.closeTurn();
    }
    for (const l of this.frameL) l({ framing: framingHolistic(g), open: this.open, frames: this.raw.length });
  }

  private async finish() {
    this.busy = true;
    try {
      const t0 = performance.now();
      const feats = this.op!.features;
      const n = feats.length;
      const base = { raw: null, adjusted: null, typeProbs: [] as number[], word: null, frames: n };
      const none = (motivo: string, faceRate = 0, gate = { block: false, frac: 0 }) =>
        this.emit({ ...base, decision: { tipo: "no_entendido", contenido: null, confianza: 0, requiere_confirmacion: false, motivo }, faceRate, gate, latencyMs: performance.now() - t0 });
      if (n < 8) return none("sin_senal");
      const seg = new ActivitySegmenter(30);
      for (const f of feats) seg.step(f);
      const segs = seg.finish();
      let a = 0, b = n;
      let main: [number, number, number] | null = null;
      for (const s of segs) if (!main || s[1] - s[0] > main[1] - main[0] || (s[1] - s[0] === main[1] - main[0] && s[2] > main[2])) main = s as [number, number, number];
      if (main && main[1] > main[0]) [a, b] = main;
      // compuerta de rest_gate (informativa en apertura explícita) y de cara (D1) sobre el segmento
      const [block, frac] = restGate(feats.slice(a, b) as number[][][], this.gate);
      let face = 0;
      for (let t = a; t < b; t++) if (this.raw[t] && has(this.raw[t], 67, 132)) face++;
      const faceRate = face / Math.max(1, b - a);
      const fg = faceGate(faceRate);
      if (!fg.ok) return this.emit({ ...base, decision: { tipo: "no_entendido", contenido: null, confianza: 0, requiere_confirmacion: false, motivo: fg.motivo! },
        faceRate, gate: { block, frac }, latencyMs: performance.now() - t0 });
      const s = sample96(feats.slice(a, b));
      const T = Math.min(n, CTC_TMAX);
      const full = new Float32Array(T * 174 * 3);
      for (let t = 0; t < T; t++) for (let j = 0; j < 174; j++) for (let c = 0; c < 3; c++) full[(t * 174 + j) * 3 + c] = feats[t][j][c];
      const [u, k] = await Promise.all([
        this.rt.infer.run("unico_v4", { features: { data: s.features, dims: [1, 96, 174, 3], dtype: "float32" }, valid: { data: s.valid, dims: [1, 96], dtype: "bool" } }),
        this.rt.infer.run("ctc_deletreo_v5", { features: { data: full, dims: [1, T, 174, 3], dtype: "float32" }, valid: { data: new Uint8Array(T).fill(1), dims: [1, T], dtype: "bool" } }),
      ]);
      this.rt.meter.sample("modelMs", u.ms + k.ms);
      const probs = Array.from(u.outputs.probs.data);
      const typeProbs = softmax(u.outputs.type.data);
      const lp = k.outputs.log_probs.data, C = 47;
      const rows = Array.from({ length: T }, (_, t) => lp.subarray(t * C, (t + 1) * C));
      const raw = beamSearch(rows);
      const conf = ctcConf(rows);
      const adjusted = this.opts.dict ? this.opts.dict.apply(raw) : null;
      const decision = freeTurnDecisionV6(typeProbs, probs, this.classes, raw, conf, "explicito", block, this.th);
      let j = -1;
      probs.forEach((p, i) => { const c = this.classes[i]; if (c !== "NADA" && !c.startsWith("LETTER:") && (j < 0 || p > probs[j])) j = i; });
      const lat = performance.now() - t0;
      this.rt.meter.sample("decisionMs", lat);
      this.emit({ decision, raw, adjusted, typeProbs, faceRate, gate: { block, frac }, frames: n, latencyMs: lat, word: j >= 0 ? { id: this.classes[j], p: probs[j] } : null, probs });
    } finally { this.busy = false; }
  }
  private emit(r: TurnResult) { for (const l of this.resultL) l(r); }
  /** registro de intentos (I2.6): frames crudos [132×4] del último intento/turno */
  get rawFrames() { return this.raw; }
  get dims(): [number, number] { return [this.cam.width, this.cam.height]; }
  close() { this.stop(); this.frameL.clear(); this.resultL.clear(); }
}
