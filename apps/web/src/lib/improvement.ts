/** Mejora de una letra frente a uno mismo: la mediana de los últimos 5 aciertos. Un fallo no tiene tiempo, solo cuenta en el porcentaje. */
import type { Hand } from "@/store/settings";

export interface TimingKey { letter: string; mode: "letters" | "speed" | "spell"; hand: Hand }
export type Timing = TimingKey & { /** fecha ISO */ at: string; /** el avatar estaba a la vista */ avatar: boolean }
  & ({ ok: true; latency_ms: number } | { ok: false; latency_ms: null });
export type Hit = Extract<Timing, { ok: true }>;

const LAST = 5, MIN_HITS = 3;

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const same = (a: TimingKey, b: TimingKey) => a.letter === b.letter && a.mode === b.mode && a.hand === b.hand;

export interface Improvement {
  /** lo habitual; null con menos de 3 aciertos anteriores ("Building your baseline") */
  usual_ms: number | null;
  /** cuánto más rápido que lo habitual; negativo si fue más lento */
  faster_ms: number | null;
  /** mejor marca anterior, de siempre; null si es el primer acierto */
  best_ms: number | null;
  /** mejora la marca anterior; el primer acierto no tiene cuál mejorar */
  isBest: boolean;
}
/** Compara un acierto con los anteriores de la misma letra, modo y mano. `history` va en cualquier orden y puede incluirlo a él. */
export function improvement(history: Timing[], hit: Hit): Improvement {
  const past = history.filter((x): x is Hit => x.ok && same(x, hit) && x.at < hit.at).sort((a, b) => (a.at < b.at ? -1 : 1)).map((x) => x.latency_ms);
  const usual_ms = past.length < MIN_HITS ? null : median(past.slice(-LAST)), best_ms = past.length ? Math.min(...past) : null;
  return { usual_ms, faster_ms: usual_ms === null ? null : usual_ms - hit.latency_ms, best_ms, isBest: best_ms !== null && hit.latency_ms < best_ms };
}
/** aciertos sobre intentos, de 0 a 1; null sin intentos */
export function hitRate(xs: Timing[]): number | null {
  return xs.length ? xs.filter((x) => x.ok).length / xs.length : null;
}
