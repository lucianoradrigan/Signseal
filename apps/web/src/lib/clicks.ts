/**
 * Sonido del metrónomo: un golpe corto de oscilador por pulso, sin archivos. No es un reloj: programa cada golpe a la hora que da `Beats`, un poco antes de
 * que llegue, para que un tirón de la pantalla no lo atrase. El navegador solo deja sonar después de un clic, así que se enciende con su botón.
 */
import { type Beats, COUNT_IN } from "./beats";

/** `blocked`: se pidió, pero el navegador no lo deja sonar */
export type SoundState = "off" | "on" | "blocked";
/** con cuánta anticipación se programa, y cuánto atraso todavía suena a tiempo */
const AHEAD_MS = 400, LATE_MS = 30;
const VOLUME = 0.25, LENGTH_S = 0.05;
/** la cuenta previa, más grave que las letras */
const COUNT_HZ = 660, LETTER_HZ = 990;

export class Clicks {
  state: SoundState = "off";
  private ctx: AudioContext | null = null; private wanted = false;
  private planned = new Set<OscillatorNode>(); private until = -Infinity;
  private listeners = new Set<() => void>();
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  private set(s: SoundState) { if (s !== this.state) { this.state = s; for (const f of this.listeners) f(); } }
  private read = () => { this.set(!this.wanted ? "off" : this.ctx?.state === "running" ? "on" : "blocked"); };

  /** Hay que llamarlo desde un clic. Suena una vez, para comprobar el volumen. */
  async enable() {
    this.wanted = true;
    try {
      const ctx = (this.ctx ??= new AudioContext());
      // si está bloqueado, `resume` no responde hasta el próximo clic
      await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 600))]);
      ctx.onstatechange = this.read;
    } catch { /* sin Web Audio: queda como bloqueado */ }
    this.read();
    if (this.state === "on" && this.until === -Infinity) this.click(this.ctx!.currentTime, LETTER_HZ);
  }
  disable() { this.wanted = false; this.cancel(); this.read(); }
  close() { this.disable(); if (this.ctx) { this.ctx.onstatechange = null; void this.ctx.close().catch(() => {}); } this.ctx = null; }

  /** Programa los pulsos que vienen. Se puede llamar en cada cuadro: ninguno suena dos veces. */
  plan(b: Beats, now: number) {
    if (this.state !== "on") return;
    for (let k = Math.max(0, b.beat(now)); k <= b.lastBeat && b.time(k) <= now + AHEAD_MS; k++) {
      const t = b.time(k);
      if (t <= this.until || t < now - LATE_MS) continue;
      this.until = t; this.click(this.at(t, now), k < COUNT_IN ? COUNT_HZ : LETTER_HZ);
    }
  }
  /** Al pausar: calla lo que ya estaba programado. */
  cancel() { for (const o of this.planned) o.disconnect(); this.planned.clear(); this.until = -Infinity; }

  /** hora de `performance.now()` → hora del audio, contando lo que tarda en llegar al altavoz */
  private at(t: number, now: number): number {
    const c = this.ctx!, o = c.getOutputTimestamp?.(), known = o?.performanceTime && o.contextTime;
    const at = known ? o.contextTime! + (t - o.performanceTime!) / 1000 : c.currentTime - (c.outputLatency || c.baseLatency || 0) + (t - now) / 1000;
    return Math.max(c.currentTime, at);
  }
  private click(at: number, hz: number) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.frequency.value = hz; g.gain.setValueAtTime(VOLUME, at); g.gain.exponentialRampToValueAtTime(0.001, at + LENGTH_S);
    o.connect(g).connect(c.destination); o.start(at); o.stop(at + LENGTH_S);
    this.planned.add(o); o.onended = () => { this.planned.delete(o); };
  }
}
