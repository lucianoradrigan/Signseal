/**
 * Sostener y soltar una letra. Van por cuadros de la rejilla de 30 fps, no con un temporizador: sin cuadros no hay sostén.
 * Un objeto por intento. Aquí no entra ni sale la confianza de M1, solo si la letra se ve.
 */
import { handSize } from "@signseal/asl-core";

/** ¿la letra más probable de este cuadro es `target`? Sin mano no hay `probs`. */
export function showsLetter(probs: ArrayLike<number> | null, target: number): boolean {
  if (!probs) return false;
  for (let i = 0; i < probs.length; i++) if (probs[i] > probs[target]) return false;
  return true;
}

/** 0,4 s */
export const HOLD_FRAMES = 12;
const MAX_LOST = 2;
/**
 * Sostén después de la primera ventana correcta. Un cuadro está perdido si ni su ventana es correcta ni él muestra la letra:
 * una mano que falta un solo cuadro estropea 5 ventanas, y contarlas a todas cortaría el sostén. Con `frames = 0` (Letter
 * speed), la primera ventana correcta ya es el acierto.
 */
export class LetterHold {
  private n: number | null = null; private lost = 0; private done = false;
  constructor(readonly frames = HOLD_FRAMES) {}
  /** tiempo sostenido, de 0 a 1 */
  get progress(): number { return this.done ? 1 : this.n === null ? 0 : this.n / this.frames; }
  /** `correct`: la ventana que acaba en este cuadro es "correcto". `shown`: este cuadro muestra la letra (`showsLetter`). */
  push(correct: boolean, shown: boolean): "holding" | "lost" | "held" | null {
    if (this.done) return null;
    if (this.n === null) {
      if (!correct) return null;
      this.n = 0; this.lost = 0;
      if (this.frames > 0) return "holding";
    } else {
      this.n++;
      if (!correct && !shown && ++this.lost > MAX_LOST) { this.n = null; return "lost"; }
      if (this.n < this.frames) return null;
    }
    this.done = true;
    return "held";
  }
}

const RELEASE_FRAMES = 5;
/**
 * Cuánto hay que correr la mano para repetir una letra sin bajarla, en largos de palma (P-ML-02). Es el único número que hay que tocar para
 * calibrarlo con manos reales. El avatar se corre 0,25 entre dos letras iguales (D-I8-19).
 */
export const SHIFT = 0.33;
/** cuadros seguidos así de lejos, y cuadros (0,5 s) de los que sale la posición de reposo */
const SHIFT_FRAMES = 3, REST_FRAMES = 15;
/**
 * Soltar una letra que se repite: 5 cuadros seguidos sin mano o sin esa letra (una mano abierta no es ninguna), o la muñeca corrida de golpe. Se
 * compara con dónde estuvo en el último medio segundo, no con un punto fijo: así, ni un temblor ni una deriva lenta la sueltan.
 */
export class LetterRelease {
  private away = 0; private shifted = 0; private free = false;
  private rest: { x: number; y: number; palm: number }[] = [];
  /** `from`: la mano isótropa con que se aceptó la vez anterior; null si no se conoce */
  constructor(from: number[][] | null) { if (from) this.settle(from); }
  get done(): boolean { return this.free; }
  /** Devuelve true cuando ya se soltó. Hasta entonces, ninguna ventana cuenta. */
  push(hand: number[][] | null, shown: boolean): boolean {
    if (this.free) return true;
    this.away = !hand || !shown ? this.away + 1 : 0;
    // los cuadros corridos no entran en el reposo: lo acercarían a la mano y el tercero ya no contaría
    if (hand) { if (this.moved(hand)) this.shifted++; else { this.shifted = 0; this.settle(hand); } }
    return this.free = this.away >= RELEASE_FRAMES || this.shifted >= SHIFT_FRAMES;
  }
  private settle(h: number[][]) { this.rest.push({ x: h[0][0], y: h[0][1], palm: handSize(h) }); if (this.rest.length > REST_FRAMES) this.rest.shift(); }
  private moved(h: number[][]): boolean {
    const n = this.rest.length, mean = (k: "x" | "y" | "palm") => this.rest.reduce((s, r) => s + r[k], 0) / n;
    return n > 0 && Math.hypot(h[0][0] - mean("x"), h[0][1] - mean("y")) > SHIFT * mean("palm");
  }
}
