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
/** lo mismo que se corre el avatar entre dos letras iguales (D-I8-19), en largos de palma */
const SHIFT = 0.25;
/** Soltar una letra que se repite: 5 cuadros seguidos sin mano, sin esa letra o con la muñeca desplazada. */
export class LetterRelease {
  private n = 0;
  /** `from`: la mano isótropa con que se aceptó la vez anterior; null si no se conoce, y entonces moverse no basta */
  constructor(private from: number[][] | null) {}
  get done(): boolean { return this.n >= RELEASE_FRAMES; }
  /** Devuelve true cuando ya se soltó. Hasta entonces, ninguna ventana cuenta. */
  push(hand: number[][] | null, shown: boolean): boolean {
    if (this.n < RELEASE_FRAMES) this.n = !hand || !shown || this.moved(hand) ? this.n + 1 : 0;
    return this.done;
  }
  private moved(h: number[][]): boolean {
    const f = this.from;
    return !!f && Math.hypot(h[0][0] - f[0][0], h[0][1] - f[0][1]) >= SHIFT * handSize(f);
  }
}
