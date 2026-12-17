/**
 * Letras (SPEC §4–§5): letter_practice_decision, speed_drill_time, held_letter_sequence, entrada de M1, marco local,
 * muñecas (E7), derotate_by_shoulders y remuestreo a 30 fps (E14). Puerto de letter_practice.py, guided_v5.py,
 * held_v6.py, letter_filter_v4.py y evaluate_t3.dominant_hand_iso.
 */
import { f32, nanmedian } from "./nd";

export interface LetterTh { n_frames: number; s_max: number; w_max: number; tau_ok: number; tau_casi: number; tau_other: number }
export const LETTER_TH_V4: LetterTh = { n_frames: 5, s_max: 0.08, w_max: 1.0, tau_ok: 0.7, tau_casi: 0.1, tau_other: 0.4 };
export type LetterResult = "sin_evidencia" | "correcto" | "casi" | "se_parecio_a_otra" | "necesita_ajuste";
export interface LetterDecision { resultado: LetterResult; motivo: string; parecida?: number }
export const MOTIVO_MANO = "muestra la mano";
export const MOTIVO_QUIETA = "mantén la letra quieta";
export const LETTERS24 = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T",
  "U", "V", "W", "X", "Y"];

const isnan = (v: number) => v !== v;

export function windowStats(hands: number[][][], wrists: number[][] | null): [boolean, number, number] {
  if (hands.some((h) => isnan(h[9][0]))) return [false, Infinity, Infinity];
  let d = 0;
  if (hands.length > 1) {
    let s = 0, n = 0;
    for (let t = 1; t < hands.length; t++) for (let j = 0; j < 21; j++) {
      const a = hands[t][j], b = hands[t - 1][j];
      s += Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2); n++;
    }
    d = s / n;
  }
  let w = 0;
  if (wrists && !wrists.some((p) => isnan(p[0]) || isnan(p[1]))) {
    for (const p of wrists) w = Math.max(w, Math.hypot(p[0] - wrists[0][0], p[1] - wrists[0][1]));
  }
  return [true, d, w];
}

function meanProbs(probs: number[][]): number[] {
  const C = probs[0].length, p = new Array(C).fill(0);
  for (const r of probs) for (let c = 0; c < C; c++) p[c] += r[c];
  return p.map((v) => v / probs.length);
}

export function letterPracticeDecision(hands: number[][][], wrists: number[][] | null, probs: number[][], target: number,
  th: LetterTh = LETTER_TH_V4): LetterDecision {
  const [present, s, w] = windowStats(hands, wrists);
  if (!present) return { resultado: "sin_evidencia", motivo: MOTIVO_MANO };
  if (s > th.s_max || w > th.w_max) return { resultado: "sin_evidencia", motivo: MOTIVO_QUIETA };
  const p = meanProbs(probs);
  const pt = p[target];
  const rank = p.filter((v) => v > pt).length + 1;
  if (rank === 1 && pt >= th.tau_ok) return { resultado: "correcto", motivo: "" };
  if (rank <= 3 && pt >= th.tau_casi) return { resultado: "casi", motivo: "" };
  let wnr = 0;
  for (let i = 1; i < p.length; i++) if (p[i] > p[wnr]) wnr = i;
  if (wnr !== target && p[wnr] >= th.tau_other) return { resultado: "se_parecio_a_otra", motivo: "", parecida: wnr };
  return { resultado: "necesita_ajuste", motivo: "" };
}

export function speedDrillTime(hands: number[][][], wrists: number[][] | null, probs: number[][], target: number,
  th: LetterTh = LETTER_TH_V4, fps = 30): number | null {
  const N = th.n_frames;
  for (let e = N; e <= hands.length; e++) {
    const r = letterPracticeDecision(hands.slice(e - N, e), wrists ? wrists.slice(e - N, e) : null, probs.slice(e - N, e), target, th);
    if (r.resultado === "correcto") return e / fps;
  }
  return null;
}

const RANK: Record<LetterResult, number> = { sin_evidencia: 0, necesita_ajuste: 1, se_parecio_a_otra: 2, casi: 3, correcto: 4 };
export interface HeldLetter { letra: number; resultado: "aceptada" | LetterResult; parecida: number | null; inicio: number;
  fin: number; t_s: number }

export function heldLetterSequence(hands: number[][][], wrists: number[][] | null, probs: number[][], targets: number[],
  th: LetterTh = LETTER_TH_V4, maxFrames: number | null = null, fps = 30): HeldLetter[] {
  const N = th.n_frames, T = hands.length;
  const out: HeldLetter[] = [];
  let k = 0, start = 0, best: LetterDecision | null = null, e = start + N;
  while (k < targets.length && e <= T) {
    const r = letterPracticeDecision(hands.slice(e - N, e), wrists ? wrists.slice(e - N, e) : null, probs.slice(e - N, e), targets[k], th);
    if (r.resultado === "correcto") {
      out.push({ letra: targets[k], resultado: "aceptada", parecida: null, inicio: start, fin: e, t_s: (e - start) / fps });
      k++; start = e; best = null; e = start + N; continue;
    }
    if (best === null || RANK[r.resultado] > RANK[best.resultado]) best = r;
    if (maxFrames !== null && e - start >= maxFrames) {
      out.push({ letra: targets[k], resultado: best.resultado, parecida: best.parecida ?? null, inicio: start, fin: e, t_s: (e - start) / fps });
      k++; start = e; best = null; e = start + N; continue;
    }
    e++;
  }
  while (k < targets.length) {
    out.push({ letra: targets[k], resultado: best ? best.resultado : "sin_evidencia", parecida: best ? best.parecida ?? null : null,
      inicio: start, fin: T, t_s: (T - start) / fps });
    k++; start = T; best = null;
  }
  return out;
}

/** Seguimiento incremental de held_letter_sequence (la app recibe un frame a la vez; mismo resultado que la batch). */
export class HeldLetterTracker {
  hands: number[][][] = []; wrists: (number[] | null)[] = []; probs: number[][] = [];
  k = 0; start = 0; best: LetterDecision | null = null; out: HeldLetter[] = [];
  constructor(public targets: number[], public th: LetterTh = LETTER_TH_V4, public maxFrames: number | null = null, public fps = 30) {}
  get done() { return this.k >= this.targets.length; }
  /** Añade un frame; devuelve las letras cerradas en este paso. */
  push(hand: number[][], wrist: number[] | null, prob: number[]): HeldLetter[] {
    this.hands.push(hand); this.wrists.push(wrist); this.probs.push(prob);
    const N = this.th.n_frames, closed: HeldLetter[] = [];
    const e = this.hands.length;
    if (this.done || e < this.start + N) return closed;
    const ws = this.wrists.slice(e - N, e);
    const r = letterPracticeDecision(this.hands.slice(e - N, e), ws.some((w) => !w) ? null : (ws as number[][]),
      this.probs.slice(e - N, e), this.targets[this.k], this.th);
    if (r.resultado === "correcto") {
      closed.push({ letra: this.targets[this.k], resultado: "aceptada", parecida: null, inicio: this.start, fin: e, t_s: (e - this.start) / this.fps });
    } else {
      if (this.best === null || RANK[r.resultado] > RANK[this.best.resultado]) this.best = r;
      if (this.maxFrames !== null && e - this.start >= this.maxFrames) {
        closed.push({ letra: this.targets[this.k], resultado: this.best.resultado, parecida: this.best.parecida ?? null,
          inicio: this.start, fin: e, t_s: (e - this.start) / this.fps });
      }
    }
    if (closed.length) { this.out.push(...closed); this.k++; this.start = e; this.best = null; }
    return closed;
  }
  /** Último resultado provisional de la letra actual (para mostrar "casi" mientras se espera). */
  get pending(): LetterDecision | null { return this.best; }
}

/** Mano cruda [21][xyz] → coordenadas isótropas (entrada de M1: x·ancho/alto, y, z·ancho/alto). */
export function handIso(raw: number[][], width: number, height: number): number[][] {
  const a = width / height;
  return raw.map((p) => [f32(p[0] * a), p[1], f32(p[2] * a)]);
}

/** letter_filter_v4.local_of: (P − muñeca) / ‖p9 − p0‖ (xy). NaN si el tamaño ≤ 1e-6. */
export function localOf(H: number[][]): number[][] {
  const w = H[0];
  const dx = f32(H[9][0] - w[0]), dy = f32(H[9][1] - w[1]);
  const size = f32(Math.sqrt(f32(f32(dx * dx) + f32(dy * dy))));
  const ok = size > 1e-6;
  return H.map((p) => (ok ? [f32(f32(p[0] - w[0]) / size), f32(f32(p[1] - w[1]) / size), f32(f32(p[2] - w[2]) / size)] : [NaN, NaN, NaN]));
}

export function handSize(H: number[][]): number {
  return f32(Math.hypot(f32(H[9][0] - H[0][0]), f32(H[9][1] - H[0][1])));
}

/**
 * Muñecas (E7): muñeca isótropa / nanmedian(‖p9 − p0‖) sobre TODOS los frames del ítem (modo "item", el de Python).
 * Devuelve [T][2] (NaN donde no hay mano) y el tamaño mediano.
 */
export function wristsItem(Hs: (number[][] | null)[]): { wrists: number[][]; size: number } {
  const size = f32(nanmedian(Hs.map((H) => (H ? handSize(H) : NaN))));
  return { size, wrists: Hs.map((H) => (H ? [f32(H[0][0] / size), f32(H[0][1] / size)] : [NaN, NaN])) };
}

/** Variante causal para la app: mediana de los tamaños de mano del intento vistos hasta ahora. */
export class CausalWrists {
  sizes: number[] = [];
  push(H: number[][] | null): number[] | null {
    if (!H) return null;
    this.sizes.push(handSize(H));
    const s = nanmedian(this.sizes);
    return [H[0][0] / s, H[0][1] / s];
  }
}

/** derotate_by_shoulders (golden_v3): rota el frame [174][3] para dejar la línea de hombros horizontal. */
export function derotateByShoulders(frame: number[][]): [number[][], number] {
  const L = frame[42 + 11], R = frame[42 + 12];
  if ([L[0], L[1], R[0], R[1]].some(isnan)) return [frame, NaN];
  const ang = Math.atan2(f32(L[1] - R[1]), f32(L[0] - R[0]));
  const c = f32(Math.cos(-ang)), s = f32(Math.sin(-ang));
  const rot = (p: number[]) => [f32(f32(p[0] * c) + f32(p[1] * -s)), f32(f32(p[0] * s) + f32(p[1] * c)), p[2]];
  return [frame.map(rot), ang];
}

/** letter_filter_v4.resample: interpolación lineal a 30 fps (E14). x: [T][...][3] */
export function resampleTo30(x: number[][][], fpsSrc: number, fpsDst = 30): number[][][] {
  const T = x.length;
  if (T <= 1 || Math.abs(fpsSrc - fpsDst) < 1e-6) return x;
  const n = Math.floor((T - 1) * fpsDst / fpsSrc + 1e-9) + 1;
  const out: number[][][] = [];
  for (let j = 0; j < n; j++) {
    const pos = j * fpsSrc / fpsDst;
    const i0 = Math.min(Math.max(Math.floor(pos), 0), T - 1), i1 = Math.min(i0 + 1, T - 1), w = pos - i0;
    out.push(x[i0].map((p, k) => p.map((v, c) => (1 - w) * v + w * x[i1][k][c])));
  }
  return out;
}
