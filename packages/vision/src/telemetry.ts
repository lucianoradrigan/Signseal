/** Telemetría local (nunca sale del dispositivo): medias móviles para el panel ?debug=1 y el informe de rendimiento. */
export interface Telemetry { fps: number; visionMs: number; modelMs: number; decisionMs: number; dropped: number; frames: number;
  ladder: number; threads: number; isolated: boolean; backend: string; faceRate?: number }
type Listener = (t: Telemetry) => void;

export class Meter {
  private times: number[] = [];
  private sums: Record<string, number[]> = { visionMs: [], modelMs: [], decisionMs: [] };
  t: Telemetry = { fps: 0, visionMs: 0, modelMs: 0, decisionMs: 0, dropped: 0, frames: 0, ladder: 0, threads: 1, isolated: false, backend: "wasm" };
  private ls = new Set<Listener>();
  private last = 0;
  /** historial completo para el informe de rendimiento (local; acotado) */
  private hist: Record<string, number[]> = { visionMs: [], modelMs: [], decisionMs: [], fps: [] };
  private lastFpsAt = 0;
  frame(now = performance.now()) {
    this.times.push(now);
    while (this.times.length && now - this.times[0] > 2000) this.times.shift();
    this.t.fps = this.times.length > 1 ? ((this.times.length - 1) * 1000) / (now - this.times[0]) : 0;
    this.t.frames++;
    if (now - this.lastFpsAt >= 1000 && this.times.length > 5) { this.lastFpsAt = now; this.push("fps", this.t.fps); }
    this.emit(now);
  }
  sample(k: "visionMs" | "modelMs" | "decisionMs", ms: number) {
    const a = this.sums[k]; a.push(ms); if (a.length > 60) a.shift();
    this.push(k, ms);
    this.t[k] = a.reduce((s, v) => s + v, 0) / a.length;
  }
  /** percentil sobre la ventana actual (informe de rendimiento) */
  pct(k: "visionMs" | "modelMs" | "decisionMs", p: number) {
    const a = [...this.sums[k]].sort((x, y) => x - y);
    return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0;
  }
  private push(k: string, v: number) { const h = this.hist[k]; h.push(v); if (h.length > 20000) h.shift(); }
  /** p50/p95 (p10 para fps) de todo lo medido desde reset(): base de docs/rendimiento.md */
  report() {
    const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null; };
    const r: Record<string, unknown> = { frames: this.t.frames, dropped: this.t.dropped, ladder: this.t.ladder, threads: this.t.threads,
      isolated: this.t.isolated, backend: this.t.backend };
    for (const k of ["visionMs", "modelMs", "decisionMs"]) r[k] = { n: this.hist[k].length, p50: q(this.hist[k], 0.5), p95: q(this.hist[k], 0.95) };
    r.fps = { n: this.hist.fps.length, p10: q(this.hist.fps, 0.1), p50: q(this.hist.fps, 0.5) };
    return r;
  }
  reset() { for (const k in this.hist) this.hist[k] = []; this.t.frames = 0; this.t.dropped = 0; }
  drop() { this.t.dropped++; }
  set(p: Partial<Telemetry>) { Object.assign(this.t, p); this.emit(performance.now(), true); }
  on(l: Listener): () => void { this.ls.add(l); return () => { this.ls.delete(l); }; }
  private emit(now: number, force = false) {
    if (!force && now - this.last < 250) return;
    this.last = now;
    for (const l of this.ls) l({ ...this.t });
  }
}
