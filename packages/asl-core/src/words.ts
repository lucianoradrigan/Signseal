/**
 * Palabras (SPEC §6, orden de E6): muestreo a 96, practice_decision(_v4), compuerta de cara (D1) y la cadena completa
 * preprocess(online) → segment_activity → recorte → muestreo.
 */
import { preprocess, Meta, ONLINE_CONFIG, PreprocResult } from "./preproc";
import { segmentActivity, Segment } from "./segment";
import { Seq } from "./nd";

export const L_MAX = 96;

/** Muestreo uniforme a L = min(len, 96): pos_i = round(i·(len−1)/(L−1)). Devuelve features [96·174·3] y valid [96]. */
export function sample96(seg: Seq): { features: Float32Array; valid: Uint8Array; positions: number[]; L: number } {
  const n = seg.length, L = Math.min(n, L_MAX);
  const r = (n - 1) / Math.max(1, L - 1);
  const positions = Array.from({ length: L }, (_, i) => Math.round(i * r));
  const features = new Float32Array(L_MAX * 174 * 3).fill(NaN);
  positions.forEach((p, i) => {
    const fr = seg[p];
    for (let k = 0; k < 174; k++) for (let c = 0; c < 3; c++) features[(i * 174 + k) * 3 + c] = fr[k][c];
  });
  const valid = new Uint8Array(L_MAX);
  for (let i = 0; i < L; i++) valid[i] = 1;
  return { features, valid, positions, L };
}

export interface WordAttempt { pre: PreprocResult; segment: Segment; crop: [number, number];
  sample: ReturnType<typeof sample96>; faceRate: number }

/** Cadena de E6 sobre los landmarks crudos [T,132,4] de un intento (desde el primer frame capturado). */
export function wordAttemptFeatures(raw: Seq, meta: Meta): WordAttempt {
  const pre = preprocess(raw, meta, ONLINE_CONFIG);
  const seg = segmentActivity(pre.features, pre.info.fps_out);
  let [a, b] = seg;
  if (b <= a) { a = 0; b = pre.features.length; }
  const crop = pre.features.slice(a, b);
  return { pre, segment: seg, crop: [a, b], sample: sample96(crop), faceRate: faceRate(raw) };
}

/** Fracción de frames con la cara detectada (algún punto 67–131 presente). */
export function faceRate(raw: Seq, from = 0, to = raw.length): number {
  let n = 0, f = 0;
  for (let t = from; t < to; t++) {
    n++;
    const fr = raw[t];
    for (let k = 67; k < 132; k++) if (fr[k][0] === fr[k][0]) { f++; break; }
  }
  return n ? f / n : 0;
}

/** Compuerta de cara (D1): < 70 % de frames con cara → sin_evidencia "Keep your face in view". */
export const FACE_GATE_MIN = 0.7;
export function faceGate(rate: number, min = FACE_GATE_MIN): { ok: boolean; motivo?: string } {
  return rate >= min ? { ok: true } : { ok: false, motivo: "Keep your face in view" };
}

export interface PracticeTh { q_min: number; tau_nada: number; c_ood: number; r_ok: number; tau_ok: number; c_ok: number;
  r_casi: number; tau_casi: number; c_casi: number; tau_other: number; m_other: number }
export const GANA_EL_OBJETIVO: PracticeTh = { q_min: 0, tau_nada: 0.3, c_ood: -1, r_ok: 1, tau_ok: 0, c_ok: -1, r_casi: 5,
  tau_casi: 0.1, c_casi: 2, tau_other: 0.4, m_other: 0.2 };
export type WordResult = "sin_evidencia" | "correcto" | "casi" | "se_parecio_a_otra" | "necesita_ajuste";
export interface WordDecision { resultado: WordResult; parecida: number | null; motivo: string; lectura?: "normal" | "especial" }

export function practiceDecision(quality: number, probs: ArrayLike<number>, target: number, noneIdx: number,
  cosTarget: number, cosMax: number, th: PracticeTh): WordDecision {
  const p = Array.from(probs);
  let w = 0;
  for (let i = 1; i < p.length; i++) if (p[i] > p[w]) w = i;
  const pt = p[target];
  const rank = p.filter((v) => v > pt).length + 1;
  if (quality < th.q_min) return { resultado: "sin_evidencia", parecida: null, motivo: "calidad baja" };
  if (w === noneIdx && p[w] >= th.tau_nada) return { resultado: "sin_evidencia", parecida: null, motivo: "no se detectó una seña" };
  if (cosMax < th.c_ood) return { resultado: "sin_evidencia", parecida: null, motivo: "no se parece a ninguna seña conocida" };
  if (rank <= th.r_ok && pt >= th.tau_ok && cosTarget >= th.c_ok) return { resultado: "correcto", parecida: null, motivo: "" };
  if (rank <= th.r_casi && (pt >= th.tau_casi || cosTarget >= th.c_casi)) return { resultado: "casi", parecida: null, motivo: "" };
  if (w !== target && w !== noneIdx && p[w] >= th.tau_other && p[w] - pt >= th.m_other) return { resultado: "se_parecio_a_otra", parecida: w, motivo: "" };
  return { resultado: "necesita_ajuste", parecida: null, motivo: "" };
}

export interface Reading { alpha: number; targets: number[] }
export function practiceDecisionV4(quality: number, probsNormal: ArrayLike<number>, target: number, noneIdx: number,
  cosTarget: number, cosMax: number, th: PracticeTh = GANA_EL_OBJETIVO, reading: Reading | null = null,
  probsAlt: ArrayLike<number> | null = null): WordDecision {
  let p = Array.from(probsNormal);
  const special = reading !== null && reading.targets.includes(target);
  if (special) {
    if (!probsAlt) throw new Error("la seña objetivo usa lectura especial: falta probs_alt");
    const a = reading!.alpha;
    p = p.map((v, i) => a * v + (1 - a) * probsAlt[i]);
  }
  return { ...practiceDecision(quality, p, target, noneIdx, cosTarget, cosMax, th), lectura: special ? "especial" : "normal" };
}
