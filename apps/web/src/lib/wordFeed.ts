/**
 * De los cuadros del motor de palabras a la sesión: la mano abierta en las esperas, cuándo se empieza a escuchar cada seña y su resultado. Sin React,
 * para probarlo con cuadros escritos a mano. Uno solo por pantalla, también de una sesión a otra.
 */
import type { WordResultEv, WordsFrame } from "@signseal/vision";
import type { ActorRefFrom } from "xstate";
import type { Decision } from "@/machines/practice";
import { currentItem, phaseOf, type sessionMachine, type SessionResult } from "@/machines/session";
import { isOpenHand, isWaiting, OpenHandHold } from "./openHand";

/** cuadros seguidos con las manos abajo: los mismos que usa el segmentador para dar una seña por terminada (`n_out`) */
const DOWN = 4;
/** Si las manos no bajan, se escucha igual: quien las tiene a la vista en reposo también puede practicar. */
export const WAIT_MS = 2000;
/** el límite llegó sin que el motor respondiera */
const NOTHING: Decision = { resultado: "sin_evidencia", motivo: "no se detectó una seña" };

export class WordFeed {
  /** barra de la cámara, de 0 a 1: el sostén de la mano abierta */
  bar = 0;
  /** la palabra ya se ve, pero todavía no se escucha: faltan bajar las manos */
  lower = false;
  /** la seña empezó y no ha terminado */
  signing = false;
  private open = new OpenHandHold();
  private down = 0;
  /** `since`: hora del primer cuadro del intento */
  private try: { id: number; since: number; heard: boolean } | null = null;
  private said = new Map<number, Decision>();

  /** `gesture`: se completó la mano abierta. `listen`: el motor empieza a escuchar esta seña */
  constructor(private actor: ActorRefFrom<typeof sessionMachine>, private gesture: () => void, private listen: (item: string, attemptId: number) => void) {}

  push(f: WordsFrame) {
    const s = this.actor.getSnapshot(), c = s.context, phase = phaseOf(s.value);
    this.down = f.handsUp ? 0 : this.down + 1;
    if (phase === "attempting") {
      if (this.try?.id !== c.attemptId) this.try = { id: c.attemptId, since: f.t, heard: false };
      // una mano que ya está arriba (la que empezó la sesión, o la seña anterior) abriría un segmento que nadie hizo
      if (!this.try.heard && (this.down >= DOWN || f.t - this.try.since >= WAIT_MS)) { this.try.heard = true; this.listen(currentItem(c)!, c.attemptId); }
    }
    this.lower = phase === "attempting" && !this.try!.heard && f.handsUp;
    this.signing = phase === "attempting" && f.active;
    // durante la cuenta, el intento y el resultado, la mano abierta puede ser parte de una seña: no se escucha, y la que venga de ahí no cuenta
    const waiting = isWaiting(phase), open = f.hands.some(isOpenHand), fired = waiting && this.open.push(f.t, open);
    if (!waiting && phase !== "idle") this.open.watch(f.t, open);
    this.bar = waiting ? this.open.progress : 0;
    if (fired) this.gesture();
  }

  /** El motor cerró la seña. Devuelve si contó: la de otro intento, no. */
  result(r: Pick<WordResultEv, "attemptId" | "decision" | "cause">): boolean {
    const s = this.actor.getSnapshot();
    if (!s.matches("attempting") || r.attemptId !== s.context.attemptId) return false;
    this.said.set(r.attemptId, { ...r.decision, cause: r.cause });
    this.actor.send({ type: "RESULT", attemptId: r.attemptId, ok: r.decision.resultado === "correcto" });
    return true;
  }
  /** resultado para explicarlo; la máquina solo sabe si salió */
  verdict = (r: SessionResult): Decision => this.said.get(r.attemptId) ?? NOTHING;
}
