/**
 * De los cuadros del motor a la sesión de letras: la mano abierta, el sostén, soltar una letra que se repite y por qué no cuenta. Sin React, para
 * probarlo con cuadros escritos a mano. Uno solo por pantalla, también de una sesión a otra: recuerda qué letra hay que soltar.
 */
import type { LetterFrame } from "@signseal/vision";
import type { ActorRefFrom } from "xstate";
import { better, type Decision } from "@/machines/practice";
import { currentItem, type SessionCtx, type sessionMachine, type SessionResult } from "@/machines/session";
import { HOLD_FRAMES, LetterHold, LetterRelease, showsLetter } from "./hold";
import { letterIndex } from "./letters";
import { isOpenHand, OpenHandHold, PAUSE_MS, START_MS } from "./openHand";

/** aviso mientras hay que soltar la letra */
export const RELEASE = "release";
/** la letra salió, pero no llegó a los 0,4 s */
export const SHORT = "no se sostuvo";
/** cuadros seguidos (0,27 s) para cambiar el aviso: si no, parpadearía */
const NOTE_FRAMES = 8;

interface Try { id: number; letter: number; hold: LetterHold; wait: LetterRelease | null; /** última mano que mostró la letra */ hand: number[][] | null;
  /** lo más cerca que estuvo; `early`, mientras la mano seguía en la letra anterior */ best: Decision | null; early: Decision | null; came: boolean; over: boolean }

export class LetterFeed {
  /** barra de la cámara, de 0 a 1: el sostén de la letra o, en espera, el de la mano abierta */
  bar = 0;
  /** por qué la letra no cuenta ahora: `RELEASE`, un motivo del motor o null */
  note: string | null = null;
  private open = new OpenHandHold(); private waiting: boolean | null = null;
  private try: Try | null = null; private release: { letter: number; wait: LetterRelease } | null = null;
  private next: string | null = null; private same = 0;

  /** `gesture`: se completó la mano abierta. `frames`: sostén que hace falta; 0, la primera ventana correcta ya es el acierto */
  constructor(private actor: ActorRefFrom<typeof sessionMachine>, private gesture: () => void, private frames = HOLD_FRAMES) {}

  push(f: LetterFrame) {
    const s = this.actor.getSnapshot(), c = s.context, trying = s.matches("attempting");
    // una mano abierta no es ninguna letra, aunque M1 siempre elija una
    const open = isOpenHand(f.hand), probs = open ? null : f.probs;
    if (trying && f.attemptId === c.attemptId) {
      if (this.try?.id !== c.attemptId) this.begin(c);
      this.letter(f, probs, open);
    } else {
      if (!trying) this.finish();
      if (this.release) this.release.wait.push(f.hand, showsLetter(probs, this.release.letter));
    }
    this.hand(f.t, open);
  }

  /** resultado para el registro y para explicarlo; la máquina solo sabe si salió */
  verdict(r: SessionResult): Decision {
    if (r.ok) return { resultado: "correcto" };
    const a = this.try?.id === r.attemptId ? this.try : null;
    return a?.came ? { resultado: "casi", motivo: SHORT } : a?.best ?? a?.early ?? { resultado: "sin_evidencia", motivo: "muestra la mano" };
  }

  private begin(c: SessionCtx) {
    this.finish();
    this.try = { id: c.attemptId, letter: letterIndex(currentItem(c)!), hold: new LetterHold(this.frames), wait: c.mustRelease ? this.release?.wait ?? null : null, hand: null, best: null, early: null, came: false, over: false };
    this.note = this.next = null; this.same = 0;
  }
  private finish() {
    const a = this.try;
    if (!a || a.over) return;
    a.over = true; this.release = a.hand && { letter: a.letter, wait: new LetterRelease(a.hand) };      // si no llegó a mostrarse, no hay nada que soltar
  }

  private letter(f: LetterFrame, probs: Float32Array | null, open: boolean) {
    const a = this.try!, shown = showsLetter(probs, a.letter), free = !a.wait || a.wait.push(f.hand, shown), correct = free && !open && f.decision?.resultado === "correcto";
    if (free && shown) a.hand = f.hand;
    // la siguiente letra sale con la mano todavía en la anterior: que se parezca a esa no explica un fallo, salvo que no haya otra cosa
    const from = !a.wait && this.release, key = from && !from.wait.push(f.hand, showsLetter(probs, from.letter)) ? "early" : "best";
    if (correct) a.came = true;
    else if (free && f.decision && f.decision.resultado !== "correcto" && better(f.decision, a[key])) a[key] = f.decision;
    this.explain(free ? (correct ? null : f.decision?.motivo || null) : RELEASE, !free);
    const e = a.hold.push(correct, free && shown), seconds = f.frameIndex / 30;
    if (e === "holding") this.actor.send({ type: "HOLD", attemptId: a.id, seconds });
    else if (e === "lost") this.actor.send({ type: "LOST", attemptId: a.id });
    else if (e === "held") this.actor.send({ type: "RESULT", attemptId: a.id, ok: true, seconds });
  }
  private explain(note: string | null, now: boolean) {
    this.same = note === this.next ? this.same + 1 : 1; this.next = note;
    if (now || this.same >= NOTE_FRAMES) this.note = note;
  }

  private hand(t: number, open: boolean) {
    const s = this.actor.getSnapshot(), waiting = ["armed", "paused", "summary"].some((x) => s.value === x);
    if (waiting !== this.waiting) { this.open.restart(); this.waiting = waiting; }
    const fired = this.open.push(t, open, waiting ? START_MS : PAUSE_MS);
    this.bar = waiting ? this.open.progress : s.matches({ attempting: "holding" }) ? this.try?.hold.progress ?? 0 : 0;
    if (fired) this.gesture();
  }
}
