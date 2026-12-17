/**
 * Preprocesado `asl_preproc` (asl_preproc_SPEC.md §1–§7 y §10). Puerto exacto de scripts/asl_preproc/{steps,pipeline}.py
 * (tag modelos-v1.0). Las operaciones que numpy hace en float32 se redondean con Math.fround en los mismos puntos.
 * preproc_version: "asl_preproc online/1".
 */
import {
  FACE0, K, L_SHOULDER, LH, MIDDLE_MCP, MIRROR_PERM, PART_OF, POSE, R_SHOULDER, RH, WRIST,
} from "./layout";
import { clone, f32, median, Seq } from "./nd";

export const PREPROC_VERSION = "asl_preproc online/1";

export interface PreprocConfig {
  resample: boolean; fps_dst: number; default_fps: number;
  assumed_aspect: Record<string, number>;
  aspect_mode: "assumed";
  mode: "offline" | "online"; online_window_s: number;
  impute: boolean; max_gap_s: number;
  smooth: boolean; one_euro_min_cutoff: number; one_euro_beta: number; one_euro_d_cutoff: number;
  handedness: boolean; normalize_mode: "sequence" | "frame";
  image_global: boolean; jump_threshold: number; jump_threshold_image: number;
}

export const DEFAULT_CONFIG: PreprocConfig = {
  resample: true, fps_dst: 30, default_fps: 30,
  assumed_aspect: { asl_signs: 9 / 16, asl_fingerspelling: 9 / 16 }, aspect_mode: "assumed",
  mode: "offline", online_window_s: 2.0, impute: true, max_gap_s: 0.2,
  smooth: true, one_euro_min_cutoff: 4.0, one_euro_beta: 0.5, one_euro_d_cutoff: 1.0,
  handedness: true, normalize_mode: "sequence", image_global: false, jump_threshold: 1.0, jump_threshold_image: 0.25,
};
export const ONLINE_CONFIG: PreprocConfig = { ...DEFAULT_CONFIG, mode: "online" };

/** Acepta la configuración de los casos dorados (assumed_aspect como lista de pares). */
export function configFrom(c: Record<string, unknown> | undefined): PreprocConfig {
  const out: any = { ...DEFAULT_CONFIG };
  for (const [k, v] of Object.entries(c ?? {})) {
    if (k === "assumed_aspect" && Array.isArray(v)) out[k] = Object.fromEntries(v as [string, number][]);
    else out[k] = v;
  }
  return out as PreprocConfig;
}

export interface Meta { fps?: number | null; width?: number | null; height?: number | null; dataset?: string | null;
  dominant_hand?: "left" | "right" | null }

const isnan = (v: number) => v !== v;

// ------------------------------------------------------------------ imputación
export function impute(seq: Seq, maxGap: number): [Seq, boolean[][]] {
  const x = clone(seq);
  const T = x.length;
  const imputed = Array.from({ length: T }, () => [false, false, false, false]);
  if (T < 3 || maxGap < 1) return [x, imputed];
  for (let k = 0; k < K; k++) {
    const v: number[] = [];
    for (let t = 0; t < T; t++) if (!isnan(x[t][k][0])) v.push(t);
    if (v.length < 2 || v.length === T) continue;
    let j = 0;
    for (let p = v[0] + 1; p < v[v.length - 1]; p++) {
      if (!isnan(x[p][k][0])) continue;
      while (v[j] < p) j++;
      const a = v[j - 1], b = v[j];
      if (b - a - 1 > maxGap) continue;
      for (let c = 0; c < 4; c++) {
        const xa = x[a][k][c], xb = x[b][k][c];
        x[p][k][c] = f32(xa + (xb - xa) * ((p - a) / (b - a)));   // np.interp (float64) → float32
      }
      imputed[p][PART_OF[k]] = true;
    }
  }
  return [x, imputed];
}

export function imputeCausal(seq: Seq, maxGap: number): [Seq, boolean[][]] {
  const x = clone(seq);
  const T = x.length;
  const imputed = Array.from({ length: T }, () => [false, false, false, false]);
  if (T < 2 || maxGap < 1) return [x, imputed];
  const last: number[][] = Array.from({ length: K }, () => [NaN, NaN, NaN, NaN]);
  const age = new Array(K).fill(1e9);
  for (let t = 0; t < T; t++) {
    for (let k = 0; k < K; k++) {
      const valid = !isnan(x[t][k][0]);
      if (valid) { last[k] = x[t][k].slice(); age[k] = 0; continue; }
      const fill = age[k] < maxGap && !isnan(last[k][0]);
      age[k] += 1;
      if (fill) { x[t][k] = last[k].slice(); imputed[t][PART_OF[k]] = true; }
    }
  }
  return [x, imputed];
}

// ------------------------------------------------------------------ remuestreo
export function resampleTimes(T: number, fpsSrc: number, fpsDst: number): number[] {
  const n = Math.floor((T - 1) * fpsDst / fpsSrc + 1e-9) + 1;
  const r = fpsSrc / fpsDst;
  return Array.from({ length: n }, (_, j) => j * r);
}

export function resample(seq: Seq, fpsSrc: number, fpsDst = 30, mask?: boolean[][]): [Seq, boolean[][] | undefined] {
  const T = seq.length;
  if (T <= 1 || !fpsSrc || Math.abs(fpsSrc - fpsDst) < 1e-6) return [clone(seq), mask?.map((m) => m.slice())];
  const pos = resampleTimes(T, fpsSrc, fpsDst);
  const out: Seq = [];
  const mo: boolean[][] = [];
  for (const p of pos) {
    const i0 = Math.min(Math.max(Math.floor(p + 1e-9), 0), T - 1);
    let w = f32(p - i0);
    if (w < 1e-6) w = 0;
    const i1 = Math.min(i0 + 1, T - 1);
    const a = seq[i0], b = seq[i1];
    if (w === 0) out.push(a.map((q) => q.slice()));
    else {
      const w1 = f32(1 - w);
      out.push(a.map((q, k) => q.map((v, c) => f32(f32(v * w1) + f32(b[k][c] * w)))));
    }
    if (mask) mo.push(w === 0 ? mask[i0].slice() : mask[i0].map((m, i) => m || mask[i1][i]));
  }
  return [out, mask ? mo : undefined];
}

// ------------------------------------------------------------------ suavizado One Euro
const alpha64 = (cutoff: number, te: number) => 1.0 / (1.0 + (1.0 / (2 * Math.PI * cutoff)) / te);
/** _alpha con cutoff float32 (numpy: 2π · cutoff en float32) */
const alpha32 = (cutoff: number, te: number) => {
  const tau = f32(1.0 / f32((2 * Math.PI) * cutoff));
  return f32(1.0 / f32(1.0 + f32(tau / te)));
};

export class OneEuro {
  prev: Float64Array; dprev: Float64Array; te: number; ad: number;
  constructor(public n: number, fps = 30, public minCutoff = 4.0, public beta = 0.5, dCutoff = 1.0) {
    this.prev = new Float64Array(n).fill(NaN);
    this.dprev = new Float64Array(n);
    this.te = 1.0 / fps;
    this.ad = alpha64(dCutoff, this.te);
  }
  /** cur: valores (x,y,z de cada punto aplanados); devuelve los suavizados (float32) */
  step(cur: ArrayLike<number>): Float64Array {
    const out = new Float64Array(this.n);
    const { te, ad } = this;
    for (let i = 0; i < this.n; i++) {
      const c = cur[i], p = this.prev[i];
      const fresh = isnan(p) || isnan(c);
      let dhat = 0, xhat = c;
      if (!fresh) {
        const dx = f32(f32(c - p) / te);
        dhat = f32(f32(ad * dx) + f32((1 - ad) * this.dprev[i]));
        const a = alpha32(f32(this.minCutoff + f32(this.beta * Math.abs(dhat))), te);
        xhat = f32(f32(a * c) + f32(f32(1 - a) * p));
      }
      out[i] = xhat;
      this.prev[i] = xhat;
      this.dprev[i] = dhat;
    }
    return out;
  }
}

export function smooth(seq: Seq, fps = 30, minCutoff = 4.0, beta = 0.5, dCutoff = 1.0): Seq {
  const T = seq.length;
  const out = clone(seq);
  if (T <= 1) return out;
  const f = new OneEuro(K * 3, fps, minCutoff, beta, dCutoff);
  const cur = new Float64Array(K * 3);
  for (let t = 0; t < T; t++) {
    for (let k = 0; k < K; k++) for (let c = 0; c < 3; c++) cur[k * 3 + c] = seq[t][k][c];
    const r = f.step(cur);
    for (let k = 0; k < K; k++) for (let c = 0; c < 3; c++) out[t][k][c] = r[k * 3 + c];
  }
  return out;
}

// ------------------------------------------------------------------ lateralidad
export function mirrorFrame(fr: number[][]): number[][] {
  return MIRROR_PERM.map((src) => { const p = fr[src].slice(); p[0] = f32(1.0 - p[0]); return p; });
}
export function mirror(seq: Seq): Seq { return seq.map(mirrorFrame); }

export function handMotion(seq: Seq): [[number, number], [number, number]] {
  const mov: number[] = [], n: number[] = [];
  for (const h of [LH, RH]) {
    let m = 0, c = 0;
    for (let t = 0; t < seq.length; t++) {
      const w = seq[t][h + WRIST];
      if (isnan(w[0])) continue;
      c++;
      if (t > 0) {
        const q = seq[t - 1][h + WRIST];
        if (!isnan(q[0])) m += f32(Math.hypot(f32(w[0] - q[0]), f32(w[1] - q[1])));
      }
    }
    mov.push(m); n.push(c);
  }
  return [[mov[0], mov[1]], [n[0], n[1]]];
}

export interface HandInfo { dominant: "left" | "right" | "unknown"; mirrored: boolean; motion?: [number, number];
  frames?: [number, number]; source?: string; switches?: number; mirrored_frac?: number }

export function assignHandedness(seq: Seq): [Seq, HandInfo] {
  const [[ml, mr], [nl, nr]] = handMotion(seq);
  let dom: HandInfo["dominant"];
  if (nl === 0 && nr === 0) dom = "unknown";
  else if (seq.length === 1 || ml === mr) dom = nl > nr ? "left" : "right";
  else dom = ml > mr ? "left" : "right";
  return [dom === "left" ? mirror(seq) : clone(seq),
    { dominant: dom, mirrored: dom === "left", motion: [ml, mr], frames: [nl, nr] }];
}

/** Estado incremental de la estimación de lateralidad online (sin mano declarada). */
export class HandednessOnline {
  mov = [0, 0]; cnt = [0, 0]; prev: (number[] | null)[] = [null, null]; decisions: HandInfo["dominant"][] = [];
  step(fr: number[][]): HandInfo["dominant"] {
    [LH, RH].forEach((h, i) => {
      const w = fr[h + WRIST];
      if (!isnan(w[0])) {
        this.cnt[i] += 1;
        const p = this.prev[i];
        if (p) this.mov[i] += f32(Math.hypot(f32(w[0] - p[0]), f32(w[1] - p[1])));
        this.prev[i] = [w[0], w[1]];
      } else this.prev[i] = null;
    });
    let dom: HandInfo["dominant"];
    if (this.cnt[0] + this.cnt[1] === 0) dom = "unknown";
    else if (this.mov[0] === this.mov[1]) dom = this.cnt[0] > this.cnt[1] ? "left" : "right";
    else dom = this.mov[0] > this.mov[1] ? "left" : "right";
    this.decisions.push(dom);
    return dom;
  }
}

export function assignHandednessOnline(seq: Seq, dominant?: string | null): [Seq, HandInfo] {
  if (dominant === "left" || dominant === "right") {
    const [mv, fr] = handMotion(seq);
    return [dominant === "left" ? mirror(seq) : clone(seq),
      { dominant, mirrored: dominant === "left", motion: mv, frames: fr, source: "given" }];
  }
  const st = new HandednessOnline();
  const out = seq.map((fr) => (st.step(fr) === "left" ? mirrorFrame(fr) : fr.map((p) => p.slice())));
  const d = st.decisions;
  const fin = d.length ? d[d.length - 1] : "unknown";
  let sw = 0;
  for (let i = 1; i < d.length; i++) if (d[i] !== d[i - 1] && d[i] !== "unknown" && d[i - 1] !== "unknown") sw++;
  return [out, { dominant: fin, mirrored: fin === "left", motion: [st.mov[0], st.mov[1]], frames: [st.cnt[0], st.cnt[1]],
    source: "incremental", switches: sw, mirrored_frac: d.length ? d.filter((x) => x === "left").length / d.length : 0 }];
}

// ------------------------------------------------------------------ normalización
export function iso(fr: number[][], aspect: number): number[][] {
  return fr.map((p) => [f32(p[0] * aspect), p[1], f32(p[2] * aspect)]);
}

const medF32 = (a: number[]) => {
  // np.median sobre float32: los dos centrales se promedian en float32
  const n = a.length;
  const s = Float64Array.from(a).sort();
  const m = n >> 1;
  return n % 2 ? s[m] : f32(f32(s[m - 1] + s[m]) / 2);
};

export interface NormInfo { no_pose: boolean; aspect: number; mode: string; center?: number[]; scale?: number;
  image_global_dropped?: boolean }

/** Marco local de una mano [21][xyz isótropo] → [21][3] o null (tamaño ≤ 1e-6 o NaN). */
export function localOfHand(hand: number[][]): number[][] | null {
  const w = hand[WRIST], m = hand[MIDDLE_MCP];
  const size = f32(Math.hypot(f32(m[0] - w[0]), f32(m[1] - w[1])));
  if (!(size > 1e-6)) return null;
  return hand.map((p) => [f32(f32(p[0] - w[0]) / size), f32(f32(p[1] - w[1]) / size), f32(f32(p[2] - w[2]) / size)]);
}

export function normalize(seq: Seq, aspect = 1.0, mode: "sequence" | "frame" | "causal" = "sequence", window = 60):
  [Seq, Seq, NormInfo] {
  const x = seq.map((fr) => iso(fr, aspect));
  const T = x.length;
  const ok: boolean[] = [], width: number[] = [], cx: number[] = [], cy: number[] = [];
  for (let t = 0; t < T; t++) {
    const l = x[t][L_SHOULDER], r = x[t][R_SHOULDER];
    const w = f32(Math.hypot(f32(l[0] - r[0]), f32(l[1] - r[1])));
    width.push(w);
    cx.push(f32(f32(l[0] + r[0]) / 2)); cy.push(f32(f32(l[1] + r[1]) / 2));
    ok.push(!isnan(l[0]) && !isnan(r[0]) && w > 1e-6);
  }
  const info: NormInfo = { no_pose: !ok.some(Boolean), aspect, mode };
  let g: Seq = x.map((fr) => fr.map(() => [NaN, NaN, NaN]));
  if (ok.some(Boolean)) {
    const C: [number, number][] = [], S: number[] = [];
    if (mode === "frame" || mode === "causal") {
      for (let t = 0; t < T; t++) {
        if (mode === "frame") { C.push(ok[t] ? [cx[t], cy[t]] : [NaN, NaN]); S.push(ok[t] ? width[t] : NaN); continue; }
        const lo = Math.max(0, t - window + 1);
        const ix: number[] = [];
        for (let u = lo; u <= t; u++) if (ok[u]) ix.push(u);
        if (ix.length) {
          C.push([medF32(ix.map((u) => cx[u])), medF32(ix.map((u) => cy[u]))]);
          S.push(medF32(ix.map((u) => width[u])));
        } else { C.push([NaN, NaN]); S.push(NaN); }
      }
    } else {
      const ix = ok.map((o, t) => (o ? t : -1)).filter((t) => t >= 0);
      const c: [number, number] = [medF32(ix.map((u) => cx[u])), medF32(ix.map((u) => cy[u]))];
      const s = medF32(ix.map((u) => width[u]));
      for (let t = 0; t < T; t++) { C.push(c); S.push(s); }
      info.center = c; info.scale = s;
    }
    g = x.map((fr, t) => fr.map((p) => [f32(f32(p[0] - C[t][0]) / S[t]), f32(f32(p[1] - C[t][1]) / S[t]), f32(p[2] / S[t])]));
  }
  const loc: Seq = x.map((fr) => {
    const out: number[][] = [];
    for (const h of [LH, RH]) {
      const l = localOfHand(fr.slice(h, h + 21));
      for (let j = 0; j < 21; j++) out.push(l ? l[j] : [NaN, NaN, NaN]);
    }
    return out;
  });
  return [g, loc, info];
}

// ------------------------------------------------------------------ calidad
export const HAND_BONES: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9],
  [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]];
const BONE_RATIO_LO = [0.297, 0.278, 0.212, 0.155, 0.94, 0.186, 0.109, 0.072, 0.078, 0.166, 0.127, 0.043, 0.084,
  0.184, 0.117, 0.058, 0.09, 0.707, 0.108, 0.091, 0.052].map(f32);
const BONE_RATIO_HI = [0.697, 0.641, 0.56, 0.499, 1.212, 0.914, 0.514, 0.379, 0.495, 0.941, 0.52, 0.393, 0.46,
  0.888, 0.473, 0.364, 0.423, 1.227, 0.683, 0.366, 0.302].map(f32);
const IMAGE_RES_FULL_PX = 64.0;

/** round(x, 4) de Python (mitades al par; las mitades exactas en binario son raras). */
export const round4 = (v: number) => {
  const s = v * 1e4, r = Math.round(s);
  return (Math.abs(s - Math.trunc(s)) === 0.5 && r % 2 !== 0 ? r - 1 : r) / 1e4;
};
const round1 = (v: number) => Math.round(v * 10) / 10;

function norm3(a: number[], b: number[]) {
  const dx = f32(a[0] - b[0]), dy = f32(a[1] - b[1]), dz = f32(a[2] - b[2]);
  return f32(Math.sqrt(f32(f32(f32(dx * dx) + f32(dy * dy)) + f32(dz * dz))));
}

export function handPlausibility(hand: number[][], aspect = 1.0): number {
  const p = hand.map((q) => [f32(q[0] * aspect), q[1], f32(q[2] * aspect)]);
  const palm = norm3(p[MIDDLE_MCP], p[WRIST]);
  if (!Number.isFinite(palm) || palm < 1e-6) return 0;
  let n = 0;
  HAND_BONES.forEach(([a, b], i) => {
    const r = f32(norm3(p[b], p[a]) / palm);
    if (r >= BONE_RATIO_LO[i] && r <= BONE_RATIO_HI[i]) n++;
  });
  return n / HAND_BONES.length;
}

export function imageQuality(raw: Seq, height?: number | null, width?: number | null, weights = [0.5, 0.25, 0.25]) {
  const a = raw[0];
  const aspect = width && height ? width / height : 1.0;
  const hands = [a.slice(LH, LH + 21), a.slice(RH, RH + 21)].filter((h) => !h.every((p) => isnan(p[0])));
  if (!hands.length) return { plausibility: 0.0, inside: 0.0, resolution: null as number | null, partial: 0.0 };
  let hand = hands[0];
  for (const h of hands.slice(1)) if (h.filter((p) => !isnan(p[0])).length > hand.filter((p) => !isnan(p[0])).length) hand = h;
  const plaus = handPlausibility(hand, aspect);
  const inside = hand.filter((p) => p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1).length / 21;
  let res: number | null = null;
  if (width && height) {
    const xs = hand.map((p) => p[0]).filter((v) => !isnan(v)), ys = hand.map((p) => p[1]).filter((v) => !isnan(v));
    const ex = f32(Math.max(...xs) - Math.min(...xs)) * width, ey = f32(Math.max(...ys) - Math.min(...ys)) * height;
    res = Math.min(1.0, Math.max(ex, ey) / IMAGE_RES_FULL_PX);
  }
  const comp: [number, number][] = [[weights[0], plaus], [weights[1], inside], ...(res !== null ? [[weights[2], res] as [number, number]] : [])];
  const partial = comp.reduce((s, [w, v]) => s + w * v, 0) / comp.reduce((s, [w]) => s + w, 0);
  return { plausibility: round4(plaus), inside: round4(inside), resolution: res === null ? null : round4(res), partial: round4(partial) };
}

export interface Quality { score: number; modality: "image" | "sequence"; image: ReturnType<typeof imageQuality> | null;
  hand_det: number; both_hands: number; pose_det: number; jump_frac: number; imputed_frac: number; hand_px: number | null }

export function qualityScore(raw: Seq, glob: Seq, imputed: boolean[][], fps = 30, jumpThreshold = 1.0,
  jumpThresholdImage = 0.25, height?: number | null, width?: number | null): Quality {
  const T0 = raw.length;
  const hasL = raw.map((f) => !f.slice(LH, LH + 21).every((p) => isnan(p[0])));
  const hasR = raw.map((f) => !f.slice(RH, RH + 21).every((p) => isnan(p[0])));
  const pose = raw.map((f) => !f.slice(POSE, POSE + 25).every((p) => isnan(p[0])));
  const frac = (a: boolean[]) => (a.length ? a.filter(Boolean).length / a.length : 0);
  const handDet = T0 ? frac(hasL.map((v, i) => v || hasR[i])) : 0;
  const poseDet = T0 ? frac(pose) : 0;
  const T = glob.length;
  let jumpFrac = 0;
  if (T > 1) {
    const useGlob = !glob.every((f) => f.every((p) => isnan(p[0])));
    const pts = useGlob ? glob : raw;
    const thr = useGlob ? jumpThreshold * (30.0 / fps) : jumpThresholdImage;
    let jumps = 0, pairs = 0;
    for (const h of [LH, RH]) {
      for (let t = 1; t < pts.length; t++) {
        const a = pts[t][h + WRIST], b = pts[t - 1][h + WRIST];
        if (isnan(a[0]) || isnan(b[0])) continue;
        pairs++;
        if (f32(Math.hypot(f32(a[0] - b[0]), f32(a[1] - b[1]))) > thr) jumps++;
      }
    }
    jumpFrac = pairs ? jumps / pairs : 0;
  }
  const handImp = imputed.map((m) => m[0] || m[1]);
  const imputedFrac = handImp.length ? frac(handImp) : 0;
  const poseFactor = T0 <= 1 || poseDet >= 0.9 ? 1.0 : 0.5;
  let handPx: number | null = null;
  if (height) {
    const sizes: number[] = [];
    for (const h of [LH, RH]) {
      for (const f of raw) {
        if (isnan(f[h][0])) continue;
        const xs = f.slice(h, h + 21).map((p) => p[0]).filter((v) => !isnan(v));
        const ys = f.slice(h, h + 21).map((p) => p[1]).filter((v) => !isnan(v));
        sizes.push(Math.max(f32(Math.max(...xs) - Math.min(...xs)), f32(Math.max(...ys) - Math.min(...ys))));
      }
    }
    if (sizes.length) handPx = round1(median(sizes) * height);
  }
  let img = null, score: number;
  if (T0 === 1) { img = imageQuality(raw, height, width); score = handDet * img.partial; }
  else score = handDet * poseFactor * (1 - jumpFrac) * (1 - 0.5 * imputedFrac);
  return { score: round4(score), modality: T0 === 1 ? "image" : "sequence", image: img, hand_det: round4(handDet),
    both_hands: round4(T0 ? frac(hasL.map((v, i) => v && hasR[i])) : 0), pose_det: round4(poseDet),
    jump_frac: round4(jumpFrac), imputed_frac: round4(imputedFrac), hand_px: handPx };
}

// ------------------------------------------------------------------ pipeline
export interface PreprocResult {
  features: Seq;            // [T', 174, 3]
  mask: boolean[][];        // [T', 174]
  info: { T_in: number; T_out: number; fps_src: number; fps_out: number; fps_assumed: boolean; aspect: number;
    aspect_source: string; mode: string; imputed: boolean[][]; handedness: HandInfo; normalize: NormInfo; quality: Quality;
    steps?: Record<string, any> };
}

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : v == null ? NaN : Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** preprocess(seq, meta, config) → features [T', 174, 3], mask, info (pipeline.preprocess). */
export function preprocess(seq: Seq, meta: Meta = {}, config: PreprocConfig = ONLINE_CONFIG, keepSteps = false): PreprocResult {
  let x = seq.map((f) => f.map((p) => p.map(f32)));
  const raw = x;
  const T = x.length;
  const fps = num(meta.fps);
  const fpsAssumed = fps === null && T > 1;
  const fpsSrc = fps ?? config.default_fps;
  const w = num(meta.width), h = num(meta.height);
  const known = !!(w && h);
  const aspect = known ? w! / h! : (config.assumed_aspect[meta.dataset ?? ""] ?? 1.0);
  const online = config.mode === "online";
  const steps: Record<string, any> = {};
  let imputed = Array.from({ length: T }, () => [false, false, false, false]);
  if (T > 1 && config.impute) [x, imputed] = (online ? imputeCausal : impute)(x, Math.round(config.max_gap_s * fpsSrc));
  steps.impute = { seq: x, imputed };
  let fpsOut = fpsSrc;
  if (T > 1 && config.resample) {
    const [r, m] = resample(x, fpsSrc, config.fps_dst, imputed);
    x = r; imputed = m!; fpsOut = config.fps_dst;
  }
  steps.resample = { seq: x, imputed };
  if (T > 1 && config.smooth) x = smooth(x, fpsOut, config.one_euro_min_cutoff, config.one_euro_beta, config.one_euro_d_cutoff);
  steps.smooth = { seq: x };
  let hinfo: HandInfo;
  if (config.handedness && online) [x, hinfo] = assignHandednessOnline(x, meta.dominant_hand);
  else if (config.handedness) [x, hinfo] = assignHandedness(x);
  else hinfo = { dominant: "unknown", mirrored: false };
  steps.handedness = { seq: x, info: hinfo };
  let [g, loc, ninfo] = normalize(x, aspect, online ? "causal" : config.normalize_mode,
    Math.max(1, Math.round(config.online_window_s * fpsOut)));
  if (T === 1 && !config.image_global) { g = g.map((f) => f.map(() => [NaN, NaN, NaN])); ninfo = { ...ninfo, image_global_dropped: true }; }
  steps.normalize = { global: g, local: loc, info: ninfo };
  const features = g.map((f, t) => [...f, ...loc[t]]);
  const mask = features.map((f) => f.map((p) => !isnan(p[0])));
  const q = qualityScore(raw, g, imputed, fpsOut, config.jump_threshold, config.jump_threshold_image, h, w);
  const info: PreprocResult["info"] = { T_in: T, T_out: features.length, fps_src: fpsSrc, fps_out: fpsOut,
    fps_assumed: fpsAssumed, aspect, aspect_source: known ? "meta" : "assumed", mode: config.mode, imputed,
    handedness: hinfo, normalize: ninfo, quality: q };
  if (keepSteps) { steps.quality = q; info.steps = steps; }
  return { features, mask, info };
}

/** Python: mirror_features (asl_preproc/augment.py): espejo de rasgos ya normalizados. */
export function mirrorFeatures(f: Seq): Seq {
  return f.map((fr) => {
    const g = MIRROR_PERM.map((src) => fr[src]);
    const l = [...fr.slice(K + 21, K + 42), ...fr.slice(K, K + 21)];
    return [...g, ...l].map((p) => [-p[0], p[1], p[2]]);
  });
}

export { FACE0 };
