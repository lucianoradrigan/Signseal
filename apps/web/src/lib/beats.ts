/**
 * Rejilla de pulsos del deletreo: el único reloj del metrónomo. El pulso k va en t0 + k · periodo, así que no se atrasa, y de
 * ahí salen la letra que toca, el pulso que se ve y el sonido. Las horas son de `performance.now()`, como `FramePump.sentAt`.
 */
/** letras por minuto */
export const TEMPO = { slow: 30, medium: 60, fast: 106 } as const;
export type Tempo = keyof typeof TEMPO;
/** pulsos de la cuenta previa: 0, 1 y 2 */
export const COUNT_IN = 3;
/** cuánto se espera, después del pulso, a los cuadros que venían en camino */
const LATE_MS = 250;
const EPS = 1e-6;

export class Beats {
  readonly period: number;
  private first = 0;                    // letra del primer pulso después de la cuenta
  private cut = Infinity;               // hora de la pausa
  private ok: boolean[];
  constructor(private t0: number, tempo: Tempo, readonly letters: number) {
    this.period = 60_000 / TEMPO[tempo];
    this.ok = new Array(letters).fill(false);
  }

  /** hora del pulso `k`: para programar el sonido */
  time(k: number): number { return this.t0 + k * this.period; }
  /** último pulso que ya sonó, −1 antes del primero. En pausa no avanza. */
  beat(t: number): number { return Math.floor((Math.min(t, this.cut) - this.t0) / this.period + EPS); }
  /** letra que toca: −1 durante la cuenta, `letters` al terminar la palabra */
  letter(t: number): number {
    const k = this.beat(t) - COUNT_IN;
    return k < 0 ? -1 : Math.min(this.first + k, this.letters);
  }
  /** letra del primer pulso después de la cuenta: 0, o la que se repite tras una pausa */
  get from(): number { return this.first; }
  /** el que cierra la última letra: después no suena ninguno */
  get lastBeat(): number { return COUNT_IN + this.letters - this.first; }
  /** pulso que cierra la letra `i` */
  private end(i: number): number { return this.time(COUNT_IN + i - this.first + 1); }

  /**
   * Un cuadro capturado en `sentAt` que llega en `now`: vale para la letra que tocaba al capturarlo, aunque ya suene la
   * siguiente, mientras esa letra no se haya cerrado. `correct` se decide contra `letter(sentAt)`.
   */
  push(sentAt: number, now: number, correct: boolean): void {
    const i = this.letter(sentAt);
    if (this.cut !== Infinity && i >= this.letter(this.cut)) return;        // en pausa, la letra que se va a repetir ya no cuenta
    if (correct && i >= 0 && i < this.letters && this.state(i, now) === "open") this.ok[i] = true;
  }
  /** `ok` desde que se acierta; `missed`, 250 ms después de su pulso final */
  state(i: number, now: number): "open" | "ok" | "missed" {
    if (this.ok[i]) return "ok";
    if (i < this.first) return "missed";                                    // quedó atrás antes de una pausa
    const end = this.end(i);
    return end <= this.cut && now >= end + LATE_MS ? "missed" : "open";
  }
  /** sonó el último pulso y la última letra ya está decidida */
  finished(now: number): boolean { return this.letter(now) === this.letters && this.state(this.letters - 1, now) !== "open"; }

  /** Pausa en `at`. Puede ser antes de ahora (cuando se abrió la mano): desde la letra de esa hora, todo se repite. */
  pause(at: number): void {
    if (this.cut !== Infinity) return;
    const i = this.letter(at);
    this.cut = at;
    this.ok.fill(false, Math.max(i, this.first));
  }
  /** Sigue con otra cuenta previa y la misma letra */
  resume(now: number): void {
    if (this.cut === Infinity) return;
    this.first = Math.max(this.letter(this.cut), this.first);
    this.t0 = now; this.cut = Infinity;
  }
}
