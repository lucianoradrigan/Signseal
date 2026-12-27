/**
 * Rejilla de 30 fps por marcas de tiempo (E14): la cámara no garantiza 30 fps y el VisionWorker puede saltarse
 * frames. Interpola linealmente entre frames consecutivos (NaN si falta en alguno, como numpy) y emite los puntos
 * t0 + k/30 s ya cubiertos. Un punto que falta en uno de los dos cuadros vecinos falta también en la rejilla, aunque caiga justo sobre el
 * otro (0 × NaN = NaN); con `keep`, vale el del cuadro más cercano (D-PN-14).
 */
export class TimeResampler {
  private t0: number | null = null; private prev: { ts: number; f: Float32Array } | null = null; private k = 0;
  constructor(public fps = 30, private maxGapMs = 250, private keep = false) {}
  push(ts: number, f: Float32Array): Float32Array[] {
    const out: Float32Array[] = [];
    if (this.t0 === null) { this.t0 = ts; this.prev = { ts, f }; this.k = 1; out.push(f.slice()); return out; }
    const p = this.prev!;
    if (ts <= p.ts) return out;
    const dt = 1000 / this.fps;
    for (;;) {
      const tk = this.t0 + this.k * dt;
      if (tk > ts + 1e-6) break;
      if (ts - p.ts > this.maxGapMs) out.push(new Float32Array(f.length).fill(NaN));     // hueco largo: sin datos
      else {
        const w = (tk - p.ts) / (ts - p.ts);
        const g = new Float32Array(f.length);
        for (let i = 0; i < f.length; i++) {
          const a = p.f[i], b = f[i];
          g[i] = w <= 1e-6 ? a : this.keep && (a !== a || b !== b) ? (w < 0.5 ? a : b) : (1 - w) * a + w * b;
        }
        out.push(g);
      }
      this.k++;
    }
    this.prev = { ts, f };
    return out;
  }
  /** hora del último punto emitido, en el mismo reloj que `ts` */
  get t(): number { return (this.t0 ?? NaN) + ((this.k - 1) * 1000) / this.fps; }
  reset() { this.t0 = null; this.prev = null; this.k = 0; }
}
