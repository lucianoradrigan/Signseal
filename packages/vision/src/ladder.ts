/**
 * Escalera de degradación (I3). Letras: 0 normal → 1 resolución 640 → 2 un frame de cada dos → 3 mensaje.
 * Palabras/turnos (D1): sin escalón "manos + pose"; 0 → 1 resolución 640 → 3 mensaje.
 * Sube un escalón si el fps procesado se mantiene < 15 durante 3 s; nunca baja sola dentro de una sesión.
 */
export class Ladder {
  step = 0; private below = 0;
  constructor(private mode: "letters" | "words") {}
  get maxSide() { return this.step >= 1 ? 640 : 960; }
  get skipOdd() { return this.mode === "letters" && this.step >= 2; }
  get struggling() { return this.step >= 3; }
  update(fps: number, dtMs: number): boolean {
    if (fps <= 0 || fps >= 15) { this.below = 0; return false; }
    this.below += dtMs;
    if (this.below < 3000 || this.step >= 3) return false;
    this.below = 0;
    this.step = this.mode === "words" && this.step === 1 ? 3 : this.step + 1;
    return true;
  }
}
