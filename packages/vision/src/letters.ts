/**
 * Motor de letras: HandLandmarker (numHands 1) → rejilla de 30 fps (E14) → M1 por frame con mano → ventana de 5 frames
 * → letter_practice_decision / speed_drill_time. En una palabra (`follow`) la ventana de cada letra la lleva la sesión. Sin mano, o con
 * la mano fuera del recuadro (`setBox`), no se llama a M1. Con `read` (los números), decide ese lector y M1 no se usa.
 */
import { CausalWrists, handIso, LETTER_TH_V4, letterPracticeDecision, type LetterDecision, type LetterTh, localOf, MOTIVO_MANO } from "@signseal/asl-core";
import type { CameraHandle } from "./camera";
import type { FramingIssue } from "./framing";
import { Ladder } from "./ladder";
import type { VisionOut } from "./protocol";
import { TimeResampler } from "./resample";
import { FramePump, type Region, type Runtime } from "./runtime";

/**
 * `present`: hay una mano que cuenta. `outside`: la hay, pero fuera del recuadro; entonces `present` es false y no hay `hand` ni `probs`.
 * `unread`: por qué el lector (`read`) no la leyó, si está mal puesta; hay `hand`, pero no `probs`.
 * `t`: hora del cuadro, en ms del reloj de la cámara. `at`: la misma hora en el de `performance.now()`, el del metrónomo; no es la de llegada.
 * `attemptId`: el intento en marcha cuando se capturó; si ya empezó otro, no hay `decision`.
 */
export interface LetterFrame { t: number; at: number; attemptId: number; framing: FramingIssue; present: boolean; outside: boolean; unread?: string | null; probs: Float32Array | null; hand: number[][] | null;
  decision: LetterDecision | null; frameIndex: number }
/** motivo de `sin_evidencia` cuando la mano se ve, pero fuera del recuadro */
export const MOTIVO_FUERA = "fuera_del_recuadro";
/** y cuando está en el recuadro, pero de dorso o acostada (solo los números) */
export const MOTIVO_DORSO = "dorso", MOTIVO_ACOSTADA = "acostada";
/** ¿cuenta esta mano? Recibe los 21 puntos como los da MediaPipe: en [0, 1] sobre el cuadro de la cámara, sin espejo */
export type HandBoxTest = (hand: number[][]) => boolean;
/**
 * Qué parte del cuadro mirar para un recuadro (D-ML-15). El detector achica lo que recibe a 192 px: con el cuadro entero, una mano a un metro casi no
 * se ve. Un cuadrado 1,6 veces el recuadro, corrido para no salirse; null si ya sería casi todo el cuadro.
 */
export const LOOK = 1.6;
export function lookAt(box: Region, w: number, h: number): Region | null {
  const side = LOOK * Math.max(box.w * w, box.h * h), sw = Math.min(side, w), sh = Math.min(side, h);
  if (sw * sh > 0.85 * w * h) return null;
  const at = (c: number, len: number, max: number) => Math.min(max - len, Math.max(0, c - len / 2));
  return { x: at((box.x + box.w / 2) * w, sw, w) / w, y: at((box.y + box.h / 2) * h, sh, h) / h, w: sw / w, h: sh / h };
}
/** Sin mano en el recuadro se alternan 3 cuadros recortados y 3 enteros, para poder decir "tu mano está fuera". Tres: tras cada cambio, el primero suele perderse */
const LOOK_RUN = 3;
/** Los últimos `n_frames` cuadros de una letra y lo que decide M1 sobre ellos. Una por letra: al cambiar de letra se empieza otra. */
export class LetterWindow {
  private win: { loc: number[][] | null; wrist: number[] | null; probs: number[] | null; outside: boolean; unread?: string | null }[] = [];
  constructor(private th: LetterTh) {}
  get length() { return this.win.length; }
  /** probabilidades de sus cuadros; solo si están todos y en todos se ve la mano */
  get probs(): number[][] | null { return this.win.length === this.th.n_frames && this.win.every((x) => x.loc && x.probs) ? this.win.map((x) => x.probs!) : null; }
  /** `loc`: la mano en su marco local (`localOf`); `wrist`, de `CausalWrists`. Mientras no esté llena, null. */
  push(f: { loc: number[][] | null; wrist: number[] | null; probs: ArrayLike<number> | null; outside: boolean; unread?: string | null }, target: number): LetterDecision | null {
    this.win.push({ ...f, probs: f.probs ? Array.from(f.probs) : null });
    if (this.win.length > this.th.n_frames) this.win.shift();
    if (this.win.length < this.th.n_frames) return null;
    const lost = this.win.findLast((x) => !x.loc || !x.probs);            // el más reciente: dónde está la mano ahora
    if (lost) return { resultado: "sin_evidencia", motivo: lost.outside ? MOTIVO_FUERA : lost.unread ?? MOTIVO_MANO };
    return letterPracticeDecision(this.win.map((x) => x.loc!), this.win.map((x) => x.wrist!), this.win.map((x) => x.probs!), target, this.th);
  }
}
/** Lee la mano (`handIso`) en lugar de M1: la probabilidad de cada cosa que conoce o, si está mal puesta, el motivo */
export type HandReader = (hand: number[][], left: boolean) => Float32Array | string;
export interface LettersOptions { dominant: "left" | "right"; th?: LetterTh; read?: HandReader }

export class LettersEngine {
  readonly pump: FramePump; private res: TimeResampler; private chain: Promise<void> = Promise.resolve();
  private listeners = new Set<(f: LetterFrame) => void>();
  private win: LetterWindow; private wrists = new CausalWrists(); private target = -1; private n = 0;
  private following = false;
  private box: HandBoxTest | null = null; private epoch = 0;
  /** cuadros seguidos sin mano en el recuadro, y la que se vio fuera en el último cuadro entero */
  private area: Region | null = null; private misses = 0; private stray: Float32Array | null = null;
  /** el intento en marcha y el anterior. `since`: cuándo empezó (performance.now()) */
  private run = { id: 0, since: -Infinity }; private before = this.run;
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
    this.win = new LetterWindow(this.th);
    // con las letras, un cuadro sin mano ya no borra también los vecinos (D-ML-19); los números siguen como se midieron (D-PN-20)
    this.res = new TimeResampler(30, 250, !opts.read);
    this.pump = new FramePump(cam, rt.vision, rt.meter, new Ladder("letters"), onLadder);
    this.pump.region = () => { const v = cam.video; return this.area && this.whole === false ? lookAt(this.area, v.videoWidth, v.videoHeight) : null; };
    rt.vision.onLandmarks((o) => { this.receive(this.place(o)); });
  }
  /** ¿toca mirar el cuadro entero? */
  private get whole() { return this.misses > 0 && Math.floor((this.misses - 1) / LOOK_RUN) % 2 === 1; }
  /** De la parte que se miró al cuadro entero: el recuadro, M1 y el registro reciben la mano como si nunca se hubiera recortado. */
  private place(o: VisionOut): VisionOut {
    const s = this.pump.sentRegion.get(o.seq), hand = o.hand!;
    if (s) { for (let j = 0; j < 63; j += 3) { hand[j] = s.r.x + hand[j] * s.r.w; hand[j + 1] = s.r.y + hand[j + 1] * s.r.h; hand[j + 2] *= s.r.w; } }
    if (!this.area || !this.box) return o;
    const seen = hand[0] === hand[0], inside = seen && this.box(Array.from({ length: 21 }, (_, j) => [hand[j * 3], hand[j * 3 + 1], hand[j * 3 + 2]]));
    if (seen) this.stray = inside ? null : hand;
    else if (!s && this.misses % LOOK_RUN !== 1) this.stray = null;       // el primer cuadro entero tras los recortados no prueba que se fue
    this.misses = inside ? 0 : this.misses + 1;
    return { ...o, w: s?.w ?? o.w, h: s?.h ?? o.h, hand: seen || !this.stray ? hand : this.stray.slice() };
  }
  /**
   * Un cuadro ya procesado por MediaPipe; `sent`, cuándo se capturó. El intento de cada punto de la rejilla se anota aquí, antes de esperar al modelo:
   * el anterior al comienzo del actual es del intento anterior, y ni entra en la ventana nueva (H11) ni cuenta en su tiempo. Va punto por punto porque,
   * a pocos cuadros por segundo, un cuadro trae varios, y los primeros pueden ser de antes de que apareciera la letra.
   */
  receive(o: VisionOut, sent = this.pump.sentAt.get(o.seq)) {
    const shot = sent ?? performance.now();
    this.rt.meter.frame(); this.rt.meter.sample("visionMs", o.ms);
    // D-I2-05: medido con los vídeos de paridad (tools/parity/handedness.py): sobre la imagen SIN espejo que manda la
    // app, la etiqueta de HandLandmarker JS coincide con el lado anatómico (96 %); no se invierte (corrige D-I1-12)
    if (o.handLabel) {
      const actual = o.handLabel === "Left" ? "left" : "right";
      if (actual === this.opts.dominant) this.handSeen.declared++; else this.handSeen.other++;
    }
    const now = this.run, before = this.before, epoch = this.epoch, grid = this.res.push(o.ts, o.hand!);
    grid.forEach((g, i) => {
      const t = this.res.t - ((grid.length - 1 - i) * 1000) / 30, at = shot - (o.ts - t), run = sent !== undefined && at < now.since ? before : now;
      this.chain = this.chain.then(() => this.step(g, o.w, o.h, { t, at, run, epoch, sent }));
    });
  }
  start() { this.pump.start(); }
  stop() { this.pump.stop(); }
  on(f: (fr: LetterFrame) => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }

  /** Nuevo intento de una letra (índice en las 24 clases de M1); -1 = solo encuadre. `id` sale en cada uno de sus cuadros. */
  attempt(target: number, id = 0) {
    this.before = this.run; this.run = { id, since: performance.now() };
    this.target = target; this.win = new LetterWindow(this.th); this.wrists = new CausalWrists(); this.n = 0; this.following = false;
    if (target >= 0) this.resetLog();   // con -1 (fin del intento) se conservan para el registro
  }
  /** Nuevo intento en que decide quien escucha (una palabra: `apps/web/src/lib/speller.ts`): el motor da la mano y las probabilidades, y guarda el registro. */
  follow(id: number) { this.attempt(-1, id); this.resetLog(); this.following = true; }
  /** Recuadro de la mano; null, el cuadro entero. El registro del intento guarda la mano aunque esté fuera. `area`: ese recuadro, para mirar de cerca. */
  setBox(test: HandBoxTest | null, area: Region | null = null) { this.box = test; this.area = area; this.misses = 0; this.stray = null; }
  /** Después de una pausa: lo que venía en camino se descarta, y la rejilla de 30 fps y el intento empiezan de cero. */
  restart() { this.epoch++; this.res.reset(); if (this.following) this.follow(this.run.id); else this.attempt(this.target, this.run.id); }
  private resetLog() { this.attemptRaw = []; this.lastWindow = null; this.windowByResult = {}; }

  private async step(g: Float32Array, w: number, h: number, { t, at, run, epoch, sent }: { t: number; at: number; run: { id: number }; epoch: number; sent?: number }) {
    if (epoch !== this.epoch) return;
    this.dims = [w, h];
    if (run === this.run && (this.target >= 0 || this.following) && this.attemptRaw.length < 1800) this.attemptRaw.push(g);
    const seen = g[0] === g[0] ? Array.from({ length: 21 }, (_, j) => [g[j * 3], g[j * 3 + 1], g[j * 3 + 2]]) : null;
    const outside = !!seen && !!this.box && !this.box(seen), raw = outside ? null : seen;
    let probs: Float32Array | null = null, H: number[][] | null = null;
    let unread: string | null = null; const { read } = this.opts;
    if (raw && read) { H = handIso(raw, w, h); const x = read(H, this.opts.dominant === "left"); if (typeof x === "string") unread = x; else probs = x; }
    else if (raw) {
      H = handIso(raw, w, h);
      const r = await this.rt.infer.run("m1_letras_v4", {
        hand: { data: Float32Array.from(H.flat()), dims: [1, 21, 3], dtype: "float32" },
        mirror: { data: Float32Array.of(this.opts.dominant === "left" ? 1 : 0), dims: [1], dtype: "float32" },
      });
      if (epoch !== this.epoch) return;                                  // `restart` llegó mientras respondía el modelo
      this.rt.meter.sample("modelMs", r.ms);
      probs = r.outputs.probs.data;
    }
    const mine = run === this.run;                                       // se mira ahora: el intento pudo cambiar mientras respondía el modelo
    const loc = H ? localOf(H) : null;
    const wrist = H && mine ? this.wrists.push(H) : null;
    let decision: LetterDecision | null = null;
    if (mine && this.target >= 0) {
      this.n++;
      decision = this.win.push({ loc, wrist, probs, outside, unread }, this.target);
      const full = decision && this.win.probs;
      if (full) {
        const N = this.attemptRaw.length;
        this.lastWindow = { probs: full, range: [N - this.win.length, N] };
        this.windowByResult[decision!.resultado] ??= this.lastWindow;
      }
    }
    if (sent !== undefined) this.rt.meter.sample("decisionMs", performance.now() - sent);
    const fr: LetterFrame = { t, at, attemptId: run.id, framing: raw ? "ok" : "hand", present: !!raw, outside, unread, probs, hand: H, decision, frameIndex: this.n };
    for (const l of this.listeners) l(fr);
  }
  /** segundos desde el inicio del intento según speed_drill_time (fin de la ventana / 30) */
  get elapsed() { return this.n / 30; }
  close() { this.stop(); this.listeners.clear(); }
}
