/** Medidas del banco de palabras (D-PN-13): acierto, aceptación equivocada, top-1 y top-5, intervalos por persona y reparto de los fallos. Sin archivos. */
import { azar, CLASES, NADA } from "./palabras_motor";

/** Un intento ya leído en una condición. `probs` null: la app dijo que no vio una seña o que faltaba la cara. */
export interface Fila { i: number; persona: string; mitad: string; y: number; estado: string; mano: "left" | "right"; probs: Float32Array | null }
export type Regla = (p: Float32Array, objetivo: number) => boolean;

/** La regla de hoy (`GANA_EL_OBJETIVO`): "correcto" si ninguna otra opción, tampoco NADA, tiene más probabilidad. Igual a `practiceDecisionV4`; lo comprueba una prueba. */
export const hoy: Regla = (p, t) => { const v = p[t]; for (let i = 0; i < CLASES; i++) if (p[i] > v) return false; return true; };
/** Puesto de una seña entre las 205, sin contar NADA; 1 es la primera. */
export const puesto = (p: Float32Array, t: number) => { let n = 1; for (let i = 0; i < NADA; i++) if (p[i] > p[t]) n++; return n; };

// ------------------------------------------------------------------ intervalos por persona
export interface Valor { v: number; ic: [number, number]; n: number; personas: Record<string, number> }
const q = (s: Float64Array, p: number) => { const k = p * (s.length - 1), a = Math.floor(k); return s[a] + (s[Math.min(a + 1, s.length - 1)] - s[a]) * (k - a); };
/**
 * Media con su intervalo del 95 % remuestreando personas. `grupo`: con promedio por seña (cada seña pesa igual); sin él, cada intento pesa igual.
 * `x` puede ser una diferencia pareada.
 */
export function media(d: { persona: string; x: number; grupo?: number }[], vueltas = 10_000): Valor {
  const ps = [...new Set(d.map((r) => r.persona))].sort(), G = d.some((r) => r.grupo !== undefined) ? 1 + Math.max(...d.map((r) => r.grupo!)) : 1;
  const S = ps.map(() => new Float64Array(G)), N = ps.map(() => new Float64Array(G)), ix = new Map(ps.map((p, i) => [p, i]));
  for (const r of d) { const p = ix.get(r.persona)!, g = r.grupo ?? 0; S[p][g] += r.x; N[p][g]++; }
  const de = (c: number[]) => {
    let t = 0, m = 0;
    for (let g = 0; g < G; g++) { let s = 0, n = 0; for (const p of c) { s += S[p][g]; n += N[p][g]; } if (n) { t += s / n; m++; } }
    return m ? t / m : NaN;
  };
  const r = azar(`personas ${ps.length}`), B = new Float64Array(vueltas), memo = new Map<string, number>();
  for (let b = 0; b < vueltas; b++) {
    const c = ps.map(() => Math.floor(r() * ps.length)).sort((a, z) => a - z), k = c.join();
    let v = memo.get(k); if (v === undefined) memo.set(k, (v = de(c)));
    B[b] = v;
  }
  B.sort();
  return { v: de(ps.map((_, i) => i)), ic: [q(B, 0.025), q(B, 0.975)], n: d.length, personas: Object.fromEntries(ps.map((p, i) => [p, de([i])])) };
}

// ------------------------------------------------------------------ parecidas
/** Por cada seña, las 3 a las que M2 da más probabilidad cuando se hace esa, con los intentos de `filas`. */
export function parecidas(filas: Fila[], n = 3): number[][] {
  const S = Array.from({ length: NADA }, () => new Float64Array(NADA));
  for (const f of filas) if (f.probs) for (let i = 0; i < NADA; i++) S[f.y][i] += f.probs[i];
  return S.map((s, y) => [...s.keys()].filter((i) => i !== y && s[i] > 0).sort((a, b) => s[b] - s[a]).slice(0, n));
}
/** Las de cada mitad salen de la otra: nadie se mide con sus propias confusiones. */
export function parecidasCruzadas(filas: Fila[]): (f: Fila) => number[] {
  const de = Object.fromEntries(["elige", "comprueba"].map((m) => [m, parecidas(filas.filter((f) => f.mitad !== m))]));
  return (f) => de[f.mitad][f.y];
}

// ------------------------------------------------------------------ las tres medidas
export interface Medidas { acierto: Valor; parecidas: Valor; cualquiera: Valor; top1: Valor; top5: Valor; sin_sena: number; sin_cara: number }
export const acierta = (f: Fila, regla: Regla = hoy) => +(f.probs !== null && regla(f.probs, f.y));
export function aceptaParecidas(f: Fila, par: (f: Fila) => number[], regla: Regla = hoy) { const t = par(f); return f.probs && t.length ? t.filter((o) => regla(f.probs!, o)).length / t.length : 0; }
export function aceptaCualquiera(f: Fila, regla: Regla = hoy) { if (!f.probs) return 0; let n = 0; for (let t = 0; t < NADA; t++) if (t !== f.y && regla(f.probs, t)) n++; return n / (NADA - 1); }
export function medidas(filas: Fila[], par: (f: Fila) => number[], regla: Regla = hoy, vueltas?: number): Medidas {
  const m = (x: (f: Fila) => number, porSena = false) => media(filas.map((f) => ({ persona: f.persona, x: x(f), ...(porSena ? { grupo: f.y } : {}) })), vueltas);
  const estado = (e: string) => filas.filter((f) => f.estado === e).length / filas.length;
  return { acierto: m((f) => acierta(f, regla)), parecidas: m((f) => aceptaParecidas(f, par, regla)), cualquiera: m((f) => aceptaCualquiera(f, regla)),
    top1: m((f) => +(f.probs !== null && puesto(f.probs, f.y) === 1), true), top5: m((f) => +(f.probs !== null && puesto(f.probs, f.y) <= 5), true),
    sin_sena: estado("sin_sena"), sin_cara: estado("sin_cara") };
}
/** Diferencia pareada de acierto: los mismos intentos en `b` y en `a`. */
export function diferencia(a: Fila[], b: Fila[], de: (f: Fila) => number = (f) => acierta(f)): Valor {
  const A = new Map(a.map((f) => [f.i, f])), c = b.filter((f) => A.has(f.i));
  return media(c.map((f) => ({ persona: f.persona, x: de(f) - de(A.get(f.i)!) })));
}

// ------------------------------------------------------------------ de quién es cada fallo
export const CAUSAS = ["pocos_cuadros", "recorte", "mano_perdida", "regla", "confusion", "modelo"] as const;
export type Causa = (typeof CAUSAS)[number];
/** D-PN-13.17: la primera que se cumpla. `f` falló a 8 cuadros por segundo; `sinMano`: fracción de cuadros del intento sin ninguna mano. */
export function causa(f: Fila, m30: Fila, entero: Fila, sinMano: number, par: number[]): Causa {
  if (acierta(m30)) return "pocos_cuadros";
  if (acierta(entero)) return "recorte";
  if (sinMano > 0.2) return "mano_perdida";
  const p = f.probs ?? entero.probs!, orden = [...p.keys()].sort((a, b) => p[b] - p[a]);
  if (orden[1] === f.y && p[orden[0]] - p[f.y] < 0.1) return "regla";
  return par.includes(orden[0]) ? "confusion" : "modelo";
}
