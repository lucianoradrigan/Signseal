/**
 * Mano abierta ("5"): la seña que empieza, pausa y sigue. Sale de la geometría de los 21 puntos, no de M1, que solo conoce
 * 24 letras y siempre elige alguna. `H` es la mano isótropa (`LetterFrame.hand`); las distancias, en 3D y en largos de palma.
 */
import type { SessionPhase } from "@/machines/session";

/** yema más lejos de la muñeca que su nudillo medio: dedo estirado */
const REACH = 1.15;
/** separación entre yemas vecinas */
const SPREAD = 0.25;
/** yema del pulgar a la base del meñique. Sin esta condición, la B pública también es "mano abierta" */
const THUMB = 1.1;

export function isOpenHand(H: number[][] | null): boolean {
  if (!H) return false;
  const d = (a: number, b: number) => Math.hypot(H[a][0] - H[b][0], H[a][1] - H[b][1], H[a][2] - H[b][2]);
  const palm = d(0, 9);
  return [8, 12, 16, 20].every((k) => d(k, 0) > REACH * d(k - 2, 0)) && [8, 12, 16].every((k) => d(k, k + 4) >= SPREAD * palm) && d(4, 17) > THUMB * palm;
}

/** sostén para empezar o seguir, y para pausar */
export const START_MS = 800, PAUSE_MS = 1500;
const SHARE = 0.8, REARM_MS = 500;
/** un hueco más largo entre cuadros no cuenta como mano vista (el mismo límite que `TimeResampler`) */
const GAP_MS = 250;
const EPS = 1e-6;

/**
 * Sostén de la mano abierta: 80 % de los cuadros durante `holdMs`, empezando y terminando en uno abierto. Dispara una vez y
 * no se rearma hasta ver 0,5 s seguidos sin ella, así que la mano que empezó la sesión no la pausa. Usar uno solo para todo.
 */
export class OpenHandHold {
  private seen: { t: number; open: boolean }[] = [];
  private last = -Infinity;
  private armed = true;
  private closedSince: number | null = null;
  /** parte del sostén ya cumplida, de 0 a 1 */
  progress = 0;

  /** Olvida lo sostenido, para que un gesto no empiece en una pantalla y termine en otra. Si ya había disparado, sigue pidiendo cerrar la mano. */
  restart() { this.seen = []; this.progress = 0; }

  /** Un cuadro en que la mano abierta no es una orden. Después solo cuenta si lleva 0,5 s sin ella: la que venga abierta de aquí, no. */
  watch(t: number, open: boolean) {
    if (t < this.last || t - this.last > GAP_MS) this.closedSince = null;
    this.last = t; this.restart();
    this.closedSince = open ? null : this.closedSince ?? t;
    this.armed = this.closedSince !== null && t - this.closedSince >= REARM_MS - EPS;
  }

  /** `t` en ms, creciente (si retrocede, empieza de nuevo). Sin mano, `open` es false. Devuelve true en el cuadro en que dispara. */
  push(t: number, open: boolean, holdMs = START_MS): boolean {
    if (t < this.last || t - this.last > GAP_MS) { this.seen = []; this.closedSince = null; }
    this.last = t; this.progress = 0;
    if (!this.armed) {
      this.closedSince = open ? null : this.closedSince ?? t;
      this.armed = this.closedSince !== null && t - this.closedSince >= REARM_MS - EPS;
      return false;
    }
    const s = this.seen;
    s.push({ t, open });
    while (s.length > 1 && s[1].t <= t - holdMs + EPS) s.shift();          // queda uno al principio exacto del sostén, o justo antes
    let from = t, n = 0;                                                     // el comienzo más antiguo que cumple el 80 %
    for (let i = s.length - 1; i >= 0; i--) if (s[i].open && ++n >= SHARE * (s.length - i)) from = s[i].t;
    this.progress = Math.min(1, (t - from) / holdMs);
    if (!open || t - from < holdMs - EPS) return false;
    this.seen = []; this.armed = false; this.closedSince = null; this.progress = 0;
    return true;
  }
}

/** La mano abierta a lo largo de una sesión: empieza y sigue a los 0,8 s, y pausa a los 1,5 s. Un gesto no empieza en una pantalla y termina en otra. */
export class SessionGesture {
  private hold = new OpenHandHold();
  private waiting: boolean | null = null;
  get progress() { return this.hold.progress; }
  /** Un cuadro en que la mano abierta es la respuesta (el número 5) y no una orden. La que quede en alto después tiene que cerrarse 0,5 s para volver a mandar. */
  answer(t: number, open: boolean) { this.waiting = null; this.hold.watch(t, open); }
  /** `waiting`: la sesión espera la mano (lista, en pausa o en el resumen). Devuelve true en el cuadro en que se completa. */
  push(t: number, open: boolean, waiting: boolean): boolean {
    if (waiting !== this.waiting) { this.hold.restart(); this.waiting = waiting; }
    return this.hold.push(t, open, waiting ? START_MS : PAUSE_MS);
  }
}
/** en ellos, la mano abierta empieza o sigue */
export const isWaiting = (p: SessionPhase) => p === "armed" || p === "paused" || p === "summary";
