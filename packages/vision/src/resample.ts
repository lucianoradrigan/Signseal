/**
 * Rejilla de 30 fps por marcas de tiempo (E14): la cámara no garantiza 30 fps y el VisionWorker puede saltarse
 * frames. Interpola linealmente entre frames consecutivos (NaN si falta en alguno, como numpy) y emite los puntos
 * t0 + k/30 s ya cubiertos. Con una cámara estable a 30 fps es la identidad (salvo el desfase de la rejilla).
 */
export class TimeResampler {
  private t0: number | null = null; private prev: { ts: number; f: Float32Array } | null = null; private k = 0;
  constructor(public fps = 30, private maxGapMs = 250) {}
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
        for (let i = 0; i < f.length; i++) g[i] = w <= 1e-6 ? p.f[i] : (1 - w) * p.f[i] + w * f[i];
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
