/**
 * Motor de palabras (orden de E6): Holistic → rejilla de 30 fps → OnlinePreprocessor (online, mano declarada) →
 * ActivitySegmenter; al cerrarse el primer segmento (o al agotar el tiempo) → segmento principal → recorte de los rasgos
 * ya preprocesados → sample96 → M2 → compuerta de cara (D1) → practice_decision_v4 (perfil gana_el_objetivo).
 */
import { ActivitySegmenter, faceGate, frameToNested, GANA_EL_OBJETIVO, HandednessOnline, OnlinePreprocessor,
  handIso, practiceDecisionV4, type PracticeTh, sample96, type Segment, type WordDecision } from "@signseal/asl-core";
import type { CameraHandle } from "./camera";
import { framingHolistic, type FramingIssue, handsUp } from "./framing";
import { Ladder } from "./ladder";
import type { VisionOut } from "./protocol";
import { TimeResampler } from "./resample";
import { FramePump, type Runtime } from "./runtime";

/**
 * `t`: hora del cuadro, en ms del reloj de la cámara. `hands`: las manos que se ven (izquierda, derecha), con la misma escala en los dos ejes.
 * `handsUp`: alguna está donde el segmentador la tomaría por una seña.
 */
export interface WordsFrame { t: number; framing: FramingIssue; active: boolean; listening: boolean; hands: (number[][] | null)[]; handsUp: boolean }
/** `attemptId`: el que recibió `begin` */
export interface WordResultEv { attemptId: number; decision: WordDecision; probs: Float32Array | null; segment: Segment | null; faceRate: number;
  frames: number; latencyMs: number; handAlert: boolean; top: { idx: number; p: number }[] }

const handAt = (g: Float32Array, k0: number, w: number, h: number) => (g[k0 * 4] === g[k0 * 4] ? handIso(Array.from({ length: 21 }, (_, j) => [g[(k0 + j) * 4], g[(k0 + j) * 4 + 1], g[(k0 + j) * 4 + 2]]), w, h) : null);
const has = (f: Float32Array, a: number, b: number) => { for (let k = a; k < b; k++) if (f[k * 4] === f[k * 4]) return true; return false; };

export class WordsEngine {
  readonly pump: FramePump; private res = new TimeResampler(30);
  private op: OnlinePreprocessor | null = null; private seg: ActivitySegmenter | null = null; private raw: Float32Array[] = [];
  private hand = new HandednessOnline(); private listening = false; private target = -1; private t0 = 0; private finishing = false;
  /** el intento en marcha; al cancelarlo cambia, y lo que responda después el modelo se descarta */
  private run = { id: 0 };
  private frameL = new Set<(f: WordsFrame) => void>(); private resultL = new Set<(r: WordResultEv) => void>();
  readonly th: PracticeTh; readonly noneIdx: number;
  /** tiempo máximo de un intento sin cierre de segmento */
  maxMs = 8000;

  constructor(private rt: Runtime, private cam: CameraHandle, private opts: { dominant: "left" | "right" }, onLadder?: (s: number) => void) {
    const modo = rt.manifest.modos.palabras as any;
    this.th = modo?.perfiles?.[modo.perfil_por_defecto]?.thresholds_extended ?? GANA_EL_OBJETIVO;
    this.noneIdx = rt.manifest.modelos.m2_palabras_v4.none_index ?? 205;
    this.pump = new FramePump(cam, rt.vision, rt.meter, new Ladder("words"), onLadder);
    this.pump.maxInFlight = 2;
    rt.vision.onLandmarks((o) => { this.receive(o); });
  }
  /** Un cuadro ya procesado por MediaPipe. */
  receive(o: VisionOut) {
    this.rt.meter.frame(); this.rt.meter.sample("visionMs", o.ms);
    const grid = this.res.push(o.ts, o.frame!);
    grid.forEach((g, i) => this.step(g, o.w, o.h, this.res.t - ((grid.length - 1 - i) * 1000) / 30));
  }
  start() { this.pump.start(); }
  stop() { this.pump.stop(); }
  onFrame(f: (fr: WordsFrame) => void) { this.frameL.add(f); return () => { this.frameL.delete(f); }; }
  onResult(f: (r: WordResultEv) => void) { this.resultL.add(f); return () => { this.resultL.delete(f); }; }

  /** Empieza a escuchar un intento (el flujo de E6 empieza en el primer frame capturado del intento). `id` vuelve en su resultado. */
  begin(target: number, id = 0) {
    const c = this.cam;
    this.op = new OnlinePreprocessor({ fps: 30, width: c.width, height: c.height, dominant_hand: this.opts.dominant });
    this.seg = new ActivitySegmenter(30);
    this.raw = []; this.hand = new HandednessOnline(); this.target = target; this.listening = true; this.finishing = false;
    this.t0 = performance.now(); this.run = { id };
  }
  cancel() { this.listening = false; this.run = { id: 0 }; }
  /** Cambió de dónde vienen los cuadros: la rejilla de 30 fps empieza de cero. */
  restart() { this.res.reset(); }

  private step(g: Float32Array, w: number, h: number, t: number) {
    let active = false;
    if (this.listening && this.op && this.seg) {
      this.raw.push(g);
      const nested = frameToNested(g);
      this.hand.step(nested);
      for (const o of this.op.push(nested)) active = this.seg.step(o.features);
      const timeout = performance.now() - this.t0 > this.maxMs;
      if ((this.seg.segments.length > 0 || timeout) && !this.finishing) { this.finishing = true; void this.finish(); }
    }
    const fr: WordsFrame = { t, framing: framingHolistic(g), active, listening: this.listening, hands: [handAt(g, 0, w, h), handAt(g, 21, w, h)], handsUp: handsUp(g, w, h) };
    for (const l of this.frameL) l(fr);
  }

  private async finish() {
    this.listening = false;
    const t0 = performance.now(), run = this.run, target = this.target;
    const feats = this.op!.features;
    const segs = this.seg!.finish();
    let main: Segment | null = null;
    for (const s of segs) if (!main || s[1] - s[0] > main[1] - main[0] || (s[1] - s[0] === main[1] - main[0] && s[2] > main[2])) main = s;
    // alerta de mano: el movimiento dice "izquierda" cuando la persona declaró derecha (o al revés)
    const est = this.hand.decisions.at(-1);
    const handAlert = this.raw.length >= 20 && est !== undefined && est !== "unknown" && est !== this.opts.dominant;
    const base = { attemptId: run.id, segment: main, frames: feats.length, handAlert, probs: null as Float32Array | null, top: [] as { idx: number; p: number }[] };
    if (!main) {
      this.emit({ ...base, decision: { resultado: "sin_evidencia", parecida: null, motivo: "no se detectó una seña" }, faceRate: 0, latencyMs: performance.now() - t0 });
      return;
    }
    const [a, b] = main;
    let face = 0;
    for (let t = a; t < b; t++) if (this.raw[t] && has(this.raw[t], 67, 132)) face++;
    const faceRate = face / Math.max(1, b - a);
    const gate = faceGate(faceRate);
    if (!gate.ok) {
      this.emit({ ...base, decision: { resultado: "sin_evidencia", parecida: null, motivo: gate.motivo! }, faceRate, latencyMs: performance.now() - t0 });
      return;
    }
    const s = sample96(feats.slice(a, b));
    const r = await this.rt.infer.run("m2_palabras_v4", {
      features: { data: s.features, dims: [1, 96, 174, 3], dtype: "float32" },
      valid: { data: s.valid, dims: [1, 96], dtype: "bool" },
    });
    if (run !== this.run) return;                                         // una pausa lo canceló mientras respondía el modelo
    this.rt.meter.sample("modelMs", r.ms);
    const probs = r.outputs.probs.data;
    // c_ok = c_ood = −1 y c_casi = 2 en gana_el_objetivo: las cosenos no deciden; se pasan neutros (como los casos dorados)
    const decision = practiceDecisionV4(1.0, probs, target, this.noneIdx, 0, 0, this.th);
    const top = Array.from(probs, (p, idx) => ({ idx, p })).sort((x, y) => y.p - x.p).slice(0, 5);
    const lat = performance.now() - t0;
    this.rt.meter.sample("decisionMs", lat);
    this.rt.meter.set({ faceRate });
    this.emit({ ...base, decision, probs, faceRate, latencyMs: lat, top });
  }
  private emit(r: WordResultEv) { for (const l of this.resultL) l(r); }
  /** registro de intentos (I2.6): frames crudos [132×4] del último intento/turno */
  get rawFrames() { return this.raw; }
  get dims(): [number, number] { return [this.cam.width, this.cam.height]; }
  close() { this.stop(); this.frameL.clear(); this.resultL.clear(); }
}
