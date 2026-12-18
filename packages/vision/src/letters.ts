/**
 * Motor de letras: HandLandmarker (numHands 1) → rejilla de 30 fps (E14) → M1 por frame con mano → ventana de 5 frames
 * → letter_practice_decision / speed_drill_time / held_letter_sequence (incremental). Sin mano no se llama a M1.
 */
import { CausalWrists, handIso, HeldLetterTracker, LETTER_TH_V4, letterPracticeDecision, type LetterDecision, type LetterTh,
  localOf, type HeldLetter } from "@signseal/asl-core";
import type { CameraHandle } from "./camera";
import { framingHand, type FramingIssue } from "./framing";
import { Ladder } from "./ladder";
import { TimeResampler } from "./resample";
import { FramePump, type Runtime } from "./runtime";

export interface LetterFrame { framing: FramingIssue; present: boolean; probs: Float32Array | null; hand: number[][] | null;
  decision: LetterDecision | null; frameIndex: number; held?: HeldLetter[] }
export interface LettersOptions { dominant: "left" | "right"; th?: LetterTh }

export class LettersEngine {
  readonly pump: FramePump; private res = new TimeResampler(30); private chain: Promise<void> = Promise.resolve();
  private listeners = new Set<(f: LetterFrame) => void>();
  private win: { loc: number[][] | null; wrist: number[] | null; probs: number[] | null }[] = [];
  private wrists = new CausalWrists(); private target = -1; private n = 0;
  private held: HeldLetterTracker | null = null;
  /** recuento de la mano que MediaPipe ve (para la alerta de mano dominante) */
  handSeen = { declared: 0, other: 0 };
  readonly th: LetterTh;
  /** registro de intentos (I2.6): mano cruda por frame de la rejilla de 30 fps desde el inicio del intento (tope 60 s) */
  attemptRaw: Float32Array[] = [];
  /** probabilidades de M1 por frame de la última ventana decidida y su posición [inicio, fin) en attemptRaw */
  lastWindow: { probs: number[][]; range: [number, number] } | null = null;
  /** primera ventana de cada resultado en el intento (la máquina de práctica se queda con el primer mejor resultado) */
  windowByResult: Record<string, { probs: number[][]; range: [number, number] }> = {};
  dims: [number, number] = [0, 0];

  constructor(private rt: Runtime, private cam: CameraHandle, private opts: LettersOptions, onLadder?: (s: number) => void) {
    this.th = opts.th ?? (rt.manifest.modos.letras as any).umbrales_filtro ?? LETTER_TH_V4;
    this.pump = new FramePump(cam, rt.vision, rt.meter, new Ladder("letters"), onLadder);
    rt.vision.onLandmarks((o) => {
      rt.meter.frame(); rt.meter.sample("visionMs", o.ms);
      const sent = this.pump.sentAt.get(o.seq);
      // D-I2-05: medido con los vídeos de paridad (tools/parity/handedness.py): sobre la imagen SIN espejo que manda la
      // app, la etiqueta de HandLandmarker JS coincide con el lado anatómico (96 %); no se invierte (corrige D-I1-12)
      if (o.handLabel) {
        const actual = o.handLabel === "Left" ? "left" : "right";
        if (actual === this.opts.dominant) this.handSeen.declared++; else this.handSeen.other++;
      }
      for (const g of this.res.push(o.ts, o.hand!)) this.chain = this.chain.then(() => this.step(g, o.w, o.h, sent));
    });
  }
  start() { this.pump.start(); }
  stop() { this.pump.stop(); }
  on(f: (fr: LetterFrame) => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }

  /** Nuevo intento de una letra (índice en las 24 clases de M1); -1 = solo encuadre. */
  attempt(target: number) { this.target = target; this.win = []; this.wrists = new CausalWrists(); this.n = 0; this.held = null;
    if (target >= 0) this.resetLog();   // con -1 (fin del intento) se conservan para el registro
  }
  private resetLog() { this.attemptRaw = []; this.lastWindow = null; this.windowByResult = {}; }
  /** Deletreo sostenido: targets = índices; maxFrames null = principiante, 17 = rápido (sostén 13 + transición 4). */
  spell(targets: number[], maxFrames: number | null) { this.attempt(-1); this.resetLog(); this.held = new HeldLetterTracker(targets, this.th, maxFrames); }
  get heldResults() { return this.held?.out ?? []; }
  get heldIndex() { return this.held ? this.held.k : 0; }

  private async step(g: Float32Array, w: number, h: number, sentAt?: number) {
    const present = g[0] === g[0];
    this.dims = [w, h];
    if ((this.target >= 0 || this.held) && this.attemptRaw.length < 1800) this.attemptRaw.push(g);
    const raw = present ? Array.from({ length: 21 }, (_, j) => [g[j * 3], g[j * 3 + 1], g[j * 3 + 2]]) : null;
    let probs: Float32Array | null = null, H: number[][] | null = null;
    if (raw) {
      H = handIso(raw, w, h);
      const r = await this.rt.infer.run("m1_letras_v4", {
        hand: { data: Float32Array.from(H.flat()), dims: [1, 21, 3], dtype: "float32" },
        mirror: { data: Float32Array.of(this.opts.dominant === "left" ? 1 : 0), dims: [1], dtype: "float32" },
      });
      this.rt.meter.sample("modelMs", r.ms);
      probs = r.outputs.probs.data;
    }
    const loc = H ? localOf(H) : null;
    const wrist = H ? this.wrists.push(H) : null;
    let decision: LetterDecision | null = null;
    let heldClosed: HeldLetter[] | undefined;
    if (this.held && !this.held.done) {
      const P = probs ? Array.from(probs) : new Array(24).fill(1 / 24);
      heldClosed = this.held.push(loc ?? Array.from({ length: 21 }, () => [NaN, NaN, NaN]), wrist ?? [NaN, NaN], P);
    } else if (this.target >= 0) {
      this.n++;
      this.win.push({ loc, wrist, probs: probs ? Array.from(probs) : null });
      if (this.win.length > this.th.n_frames) this.win.shift();
      if (this.win.length === this.th.n_frames) {
        if (this.win.some((x) => !x.loc || !x.probs)) decision = { resultado: "sin_evidencia", motivo: "muestra la mano" };
        else {
          const N = this.attemptRaw.length;
          this.lastWindow = { probs: this.win.map((x) => x.probs!), range: [N - this.win.length, N] };
          decision = letterPracticeDecision(this.win.map((x) => x.loc!), this.win.map((x) => x.wrist!), this.win.map((x) => x.probs!), this.target, this.th);
          this.windowByResult[decision.resultado] ??= this.lastWindow;
        }
      }
    }
    if (sentAt !== undefined) this.rt.meter.sample("decisionMs", performance.now() - sentAt);
    const fr: LetterFrame = { framing: framingHand(g), present, probs, hand: H, decision, frameIndex: this.n, held: heldClosed };
    for (const l of this.listeners) l(fr);
  }
  /** segundos desde el inicio del intento según speed_drill_time (fin de la ventana / 30) */
  get elapsed() { return this.n / 30; }
  close() { this.stop(); this.listeners.clear(); }
}
