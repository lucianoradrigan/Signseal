/**
 * Palabras deletreadas en una sesión (Practice words), sin React. `WordRun` decide cada letra de una palabra; `SpellFeed` junta los cuadros del motor, el
 * reloj y la máquina de sesión, y dice qué hay que mostrar.
 *
 * Con metrónomo manda la rejilla de `beats.ts`: de ella salen la letra que toca, el pulso que se ve y el sonido, y cada cuadro vale para la letra que tocaba
 * al capturarlo. Sin metrónomo, cada letra espera a que salga, y la que se repite (BOOK), además, a que se suelte: una sola pose no vale por dos (H6).
 */
import { CausalWrists, LETTER_TH_V4, type LetterTh, localOf, MOTIVO_MANO } from "@signseal/asl-core";
import { type LetterFrame, LetterWindow } from "@signseal/vision";
import type { ActorRefFrom } from "xstate";
import { better, type Decision } from "@/machines/practice";
import { currentItem, phaseOf, type sessionMachine, type SessionPhase } from "@/machines/session";
import { Beats, COUNT_IN, type Tempo } from "./beats";
import type { Clicks } from "./clicks";
import { LetterRelease, showsLetter } from "./hold";
import { letterIndex } from "./letters";
import { isOpenHand, isWaiting, PAUSE_MS, SessionGesture } from "./openHand";

export type LetterState = "open" | "ok" | "missed";
/** Una letra ya resuelta. `k`: su lugar en la palabra */
export interface Spelled { k: number; letter: string; ok: boolean; /** lo más cerca que estuvo */ d: Decision;
  /** desde que tocaba hasta la primera ventana correcta; `timed`: se puede comparar con otras veces */ seconds: number | null; timed: boolean }

interface Track { win: LetterWindow; /** cuadros desde que toca */ n: number; seconds: number | null; skipped: boolean; /** la cortó una pausa */ cut: boolean;
  /** `early`: solo se pareció a la letra anterior de la palabra, porque la mano venía de ahí */ best: Decision | null; early: Decision | null }

export class WordRun {
  readonly letters: string[]; private targets: number[]; private tracks: Track[];
  private wrists = new CausalWrists();
  /** sin metrónomo: la letra que toca y, si se repite, lo que falta para soltarla */
  private k = 0; private wait: LetterRelease | null = null;
  /** la letra es la misma de antes y la mano todavía no la soltó */
  release = false;
  /** la última letra, si salió: la palabra siguiente puede empezar con ella (CAT, TEA) */
  private tail: { target: number; wait: LetterRelease } | null = null;
  constructor(readonly word: string, private th: LetterTh, readonly beats: Beats | null, before: WordRun | null = null) {
    this.letters = [...word]; this.targets = this.letters.map(letterIndex); this.tracks = this.letters.map(() => this.fresh());
    const b = before?.tail;
    if (!beats && b?.target === this.targets[0] && !b.wait.done) { this.wait = b.wait; this.release = true; }
  }
  private fresh(): Track { return { win: new LetterWindow(this.th), n: 0, seconds: null, skipped: false, cut: false, best: null, early: null }; }

  /** letra que toca: −1 durante la cuenta, y el número de letras al terminar */
  letter(now: number): number { return this.beats ? this.beats.letter(now) : this.k; }
  state(i: number, now: number): LetterState { return this.beats ? this.beats.state(i, now) : i >= this.k ? "open" : this.tracks[i].skipped ? "missed" : "ok"; }
  done(now: number): boolean { return this.beats ? this.beats.finished(now) : this.k >= this.letters.length; }

  /** Un cuadro de esta palabra, que llega en `now`. */
  push(f: LetterFrame, now: number) {
    const i = this.beats ? this.beats.letter(f.at) : this.k;
    if (i < 0 || i >= this.letters.length) return;
    const tr = this.tracks[i], target = this.targets[i], open = isOpenHand(f.hand), wrist = this.wrists.push(f.hand);
    tr.n++;
    if (this.beats && this.state(i, now) !== "open") return;                // ya está decidida: lo que queda es esperar el pulso
    if (this.wait) { this.release = !this.wait.push(f.hand, showsLetter(open ? null : f.probs, target)); if (this.release) return; }
    // una mano abierta no es ninguna letra, aunque M1 siempre elija una
    if (open) { tr.win = new LetterWindow(this.th); return; }
    const d = tr.win.push({ loc: f.hand && localOf(f.hand), wrist, probs: f.probs, outside: f.outside }, target);
    if (!d) return;
    if (d.resultado === "correcto") this.accept(i, f, now);
    else { const key = d.parecida !== undefined && d.parecida === this.targets[i - 1] ? "early" : "best"; if (better(d, tr[key])) tr[key] = d; }
  }
  private accept(i: number, f: LetterFrame, now: number) {
    const tr = this.tracks[i];
    if (this.beats) { this.beats.push(f.at, now, true); if (this.state(i, now) === "ok") tr.seconds = tr.n / 30; return; }
    tr.seconds = tr.n / 30;
    if (i === this.letters.length - 1) this.tail = { target: this.targets[i], wait: new LetterRelease(f.hand) };
    this.next(this.targets[i + 1] === this.targets[i] ? new LetterRelease(f.hand) : null);
  }
  private next(wait: LetterRelease | null) { this.k++; this.wait = wait; this.release = !!wait; }
  /** Un cuadro de fuera del intento (en pausa, en la cuenta): soltar la letra también vale ahí. */
  idle(f: LetterFrame) {
    const probs = isOpenHand(f.hand) ? null : f.probs;
    if (this.wait) this.release = !this.wait.push(f.hand, showsLetter(probs, this.targets[this.k]));
    this.tail?.wait.push(f.hand, showsLetter(probs, this.tail.target));
  }

  /** Sin metrónomo no hay límite de tiempo: saltar es la única forma de fallar una letra, y de no quedarse atascado en ella. */
  skip() { if (this.beats || this.k >= this.letters.length) return; this.tracks[this.k].skipped = true; this.next(null); }

  /** `at`: puede ser antes de ahora (cuando se abrió la mano) */
  pause(at: number) {
    if (this.beats) { this.beats.pause(at); return; }
    const tr = this.tracks[this.k];
    if (tr) { tr.cut = true; tr.win = new LetterWindow(this.th); }
  }
  /** Sigue en la misma letra, que empieza de cero */
  resume(t0: number) {
    if (!this.beats) return;
    this.beats.resume(t0);
    for (let i = this.beats.from; i < this.tracks.length; i++) this.tracks[i] = this.fresh();
  }

  /** Las letras ya resueltas, en orden */
  spelled(now: number): Spelled[] {
    return this.letters.flatMap((letter, k): Spelled[] => {
      const s = this.state(k, now), tr = this.tracks[k];
      if (s === "open") return [];
      // la primera incluye leer la palabra, y con metrónomo el ritmo lo pone el pulso: esos tiempos no dicen cuánto tarda la persona
      if (s === "ok") return [{ k, letter, ok: true, d: { resultado: "correcto" }, seconds: tr.seconds, timed: !this.beats && k > 0 && !tr.cut }];
      return [{ k, letter, ok: false, d: tr.best ?? tr.early ?? { resultado: "sin_evidencia", motivo: MOTIVO_MANO }, seconds: null, timed: false }];
    });
  }
}

/** Lo que cambia en pantalla. Es otro objeto solo cuando algo cambió, así que la letra y el pulso llegan siempre juntos. */
export interface SpellView {
  /** letra que toca: −1 durante la cuenta */
  letter: number;
  /** la palabra en curso o la que acaba de terminar, y sus letras; vacías si la siguiente todavía no empieza */
  word: string;
  states: LetterState[];
  /** último pulso; −1 sin metrónomo o antes del primero */
  beat: number;
  release: boolean;
  /** palabras terminadas en esta sesión */
  words: { word: string; letters: Spelled[] }[];
}
const NOTHING: SpellView = { letter: -1, word: "", states: [], beat: -1, release: false, words: [] };

/** Entre que empieza la cuenta y suena su primer pulso: así también ese sonido se puede programar antes de su hora. */
export const LEAD_MS = 200;

/** De los cuadros y el reloj a la sesión. Uno solo por pantalla. */
export class SpellFeed {
  view = NOTHING;
  /** ritmo de las palabras que empiecen; null, sin metrónomo */
  tempo: Tempo | null = null;
  th: LetterTh = LETTER_TH_V4;
  /** Al terminar una palabra, o al dejarla a medias (`whole` en false): sus letras resueltas */
  onWord: (word: string, letters: Spelled[], whole: boolean) => void = () => {};
  /** barra de la cámara: el avance de la mano abierta que empieza o sigue */
  bar = 0;
  /** `before`: la palabra anterior, hasta que empieza la siguiente */
  private run: WordRun | null = null; private before: WordRun | null = null; private phase: SessionPhase = "idle"; private words: SpellView["words"] = [];
  private gesture = new SessionGesture(); private opened: number | null = null; private doneAt: number | null = null;
  private listeners = new Set<() => void>();

  /** `onGesture`: se completó la mano abierta. `clicks`: el sonido del metrónomo */
  constructor(private actor: ActorRefFrom<typeof sessionMachine>, private onGesture: () => void, private clicks?: Pick<Clicks, "plan" | "cancel">) {}

  /** Sigue los cambios de estado de la sesión; devuelve cómo dejar de hacerlo */
  connect() { const s = this.actor.subscribe(() => this.sync()); this.sync(); return () => s.unsubscribe(); }
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  private get ctx() { return this.actor.getSnapshot().context; }

  private sync(now = performance.now()) {
    const phase = phaseOf(this.actor.getSnapshot().value), was = this.phase;
    if (phase === was) return;
    this.phase = phase;
    if (phase === "countdown" && (was === "armed" || was === "summary")) { this.run = this.before = null; this.words = []; }
    else if ((was === "success" || was === "miss") && phase !== "summary") { this.before = this.run; this.run = null; }      // viene otra palabra
    if (phase === "countdown" && this.run) { this.doneAt = null; this.run.resume(now + LEAD_MS); }
    else if ((phase === "countdown" || phase === "attempting") && !this.run) this.begin(now);
    else if (phase === "paused") { this.clicks?.cancel(); this.run?.pause(this.opened ?? now); }
    else if (phase === "success" || phase === "miss") this.finish(now, true);
    else if (was === "paused" && this.run) { this.finish(now, false); this.run = null; }                     // se terminó con la palabra a medias
    this.refresh(now);
  }
  private begin(now: number) {
    const word = currentItem(this.ctx)!;
    this.doneAt = null; this.run = new WordRun(word, this.th, this.tempo && new Beats(now + LEAD_MS, this.tempo, word.length), this.before); this.before = null;
  }
  private finish(now: number, whole: boolean) {
    const { word } = this.run!, letters = this.run!.spelled(now);
    if (whole) this.words = [...this.words, { word, letters }];
    if (letters.length) this.onWord(word, letters, whole);
  }

  push(f: LetterFrame, now = performance.now()) {
    const r = this.run;
    // con metrónomo decide la hora del cuadro, aunque llegue cuando ya suena la letra siguiente o la sesión está en pausa
    if (r?.beats || (this.phase === "attempting" && f.attemptId === this.ctx.attemptId)) r?.push(f, now); else (r ?? this.before)?.idle(f);
    const waiting = isWaiting(this.phase), fired = this.gesture.push(f.t, isOpenHand(f.hand), waiting);
    this.bar = waiting ? this.gesture.progress : 0;
    if (fired) { this.opened = f.at - PAUSE_MS; this.onGesture(); this.opened = null; }
    this.tick(now);                                                          // también aquí: si no, el pulso podría verse un cuadro antes que su número
  }
  /** Con metrónomo, en cada cuadro de la pantalla y de la cámara: mira qué hora es en la rejilla. No lleva ninguna cuenta propia. */
  tick(now = performance.now()) {
    const b = this.run?.beats;
    if (b && (this.phase === "countdown" || this.phase === "attempting")) this.clicks?.plan(b, now);
    if (b && this.phase === "countdown") { const left = COUNT_IN - Math.max(0, b.beat(now)); if (left !== this.ctx.count) this.actor.send({ type: "COUNT", left: Math.max(0, left) }); }
    this.settle(now); this.refresh(now);
  }
  skip() { if (this.phase !== "attempting") return; this.run?.skip(); this.settle(performance.now()); this.refresh(performance.now()); }

  private settle(now: number) {
    const r = this.run;
    if (this.phase !== "attempting" || !r?.done(now)) return;
    this.doneAt ??= now;
    const ok = r.letters.every((_, i) => r.state(i, now) === "ok");
    // la mano se está abriendo para pausar: las letras que tapó no son fallos. Si termina el gesto, se vuelve a la primera de ellas
    if (!ok && this.gesture.progress > 0 && now < this.doneAt + PAUSE_MS) return;
    this.actor.send({ type: "RESULT", attemptId: this.ctx.attemptId, ok });
  }
  private refresh(now: number) {
    const r = this.run, v = this.view, n = r?.letters.length ?? 0;
    const x: SpellView = !r ? { ...NOTHING, words: this.words }
      : { letter: Math.min(r.letter(now), n - 1), word: r.word, states: r.letters.map((_, i) => r.state(i, now)), beat: r.beats?.beat(now) ?? -1, release: r.release, words: this.words };
    if (x.word === v.word && x.letter === v.letter && x.beat === v.beat && x.release === v.release && x.words === v.words && x.states.join() === v.states.join()) return;
    this.view = x; for (const f of this.listeners) f();
  }
}
