/** Mejora de una letra frente a uno mismo: la mediana de los últimos 5 aciertos. Un fallo no tiene tiempo, solo cuenta en el porcentaje. */
import type { Hand } from "@/store/settings";

/** en `numbers`, `letter` es la cifra */
export interface TimingKey { letter: string; mode: "letters" | "speed" | "spell" | "numbers"; hand: Hand }
export type Timing = TimingKey & { /** fecha ISO */ at: string; /** el avatar estaba a la vista */ avatar: boolean }
  /** un acierto sin tiempo: la letra ya se conocía antes de empezar, así que no es comparable */
  & ({ ok: true; latency_ms: number | null } | { ok: false; latency_ms: null });
export type Hit = Timing & { ok: true; latency_ms: number };
const isHit = (x: Timing): x is Hit => x.ok && x.latency_ms !== null;

const LAST = 5, MIN_HITS = 3;

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const same = (a: TimingKey, b: TimingKey) => a.letter === b.letter && a.mode === b.mode && a.hand === b.hand;
/** tiempos de los aciertos de esa letra, modo y mano, del más antiguo al más nuevo */
const times = (xs: Timing[], k: TimingKey) => xs.filter((x): x is Hit => isHit(x) && same(x, k)).sort((a, b) => (a.at < b.at ? -1 : 1)).map((x) => x.latency_ms);
const usual = (ms: number[]) => (ms.length < MIN_HITS ? null : median(ms.slice(-LAST)));
const best = (ms: number[]) => (ms.length ? Math.min(...ms) : null);

/** La mejor marca de Letter speed también vive en los ajustes (`speedBest`, en segundos), desde antes de que se guardaran los tiempos: vale la menor. */
export function bestMark(best_ms: number | null, before_s?: number): number | null {
  const x = Math.min(best_ms ?? Infinity, before_s === undefined ? Infinity : before_s * 1000);
  return x === Infinity ? null : x;
}
/** Lo guardado de una letra hasta ahora, para "My progress" y la mejor marca en pantalla. */
export function standing(history: Timing[], k: TimingKey) {
  const ms = times(history, k), all = history.filter((x) => same(x, k));
  return { usual_ms: usual(ms), best_ms: best(ms), attempts: all.length, hits: all.filter((x) => x.ok).length, rate: hitRate(all) };
}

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
  const past = times(history.filter((x) => x.at < hit.at), hit), usual_ms = usual(past), best_ms = best(past);
  return { usual_ms, faster_ms: usual_ms === null ? null : usual_ms - hit.latency_ms, best_ms, isBest: best_ms !== null && hit.latency_ms < best_ms };
}
/** aciertos sobre intentos, de 0 a 1; null sin intentos */
export function hitRate(xs: Timing[]): number | null {
  return xs.length ? xs.filter((x) => x.ok).length / xs.length : null;
}
/** La diferencia como se lee, con los mismos decimales que el tiempo. Si se redondea a cero, es lo de siempre. */
export function change(faster_ms: number, digits: number): { key: "faster" | "slower" | "same"; s: string } {
  const s = (Math.abs(faster_ms) / 1000).toFixed(digits);
  return { key: Number(s) === 0 ? "same" : faster_ms > 0 ? "faster" : "slower", s };
}
