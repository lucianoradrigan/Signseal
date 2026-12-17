/**
 * Preprocesado online en streaming: mismo resultado, frame a frame, que preprocess(seq, meta, ONLINE_CONFIG)
 * (los pasos online son causales: imputación causal, remuestreo lineal, One Euro, lateralidad declarada o incremental,
 * normalización causal con ventana de 2 s). La calidad (quality_score) se calcula al final con qualityScore.
 */
import { K, L_SHOULDER, LH, PART_OF as PART, R_SHOULDER, RH } from "./layout";
import { f32 } from "./nd";
import { HandednessOnline, localOfHand, mirrorFrame, OneEuro, ONLINE_CONFIG, PreprocConfig } from "./preproc";

const isnan = (v: number) => v !== v;
const medF32 = (a: number[]) => {
  const n = a.length, s = Float64Array.from(a).sort(), m = n >> 1;
  return n % 2 ? s[m] : f32(f32(s[m - 1] + s[m]) / 2);
};

export interface OnlineFrame { t: number; features: number[][]; imputed: boolean[] }

export class OnlinePreprocessor {
  readonly fpsSrc: number; readonly fpsOut: number; readonly aspect: number;
  private maxGap: number; private last: number[][]; private age: number[]; private nIn = 0;
  private prevIn: { x: number[][]; imp: boolean[] } | null = null; private nOut = 0;
  private euro: OneEuro; private hand: HandednessOnline | null; private dominant?: "left" | "right";
  private win: number; private hist: { ok: boolean; cx: number; cy: number; w: number }[] = [];
  readonly out: OnlineFrame[] = [];

  constructor(opts: { fps?: number | null; width?: number | null; height?: number | null; dataset?: string | null;
    dominant_hand?: "left" | "right" | null }, private cfg: PreprocConfig = ONLINE_CONFIG) {
    if (cfg.mode !== "online") throw new Error("OnlinePreprocessor exige mode online");
    const fps = opts.fps && opts.fps > 0 ? opts.fps : null;
    this.fpsSrc = fps ?? cfg.default_fps;
    this.fpsOut = cfg.resample ? cfg.fps_dst : this.fpsSrc;
    this.aspect = opts.width && opts.height ? opts.width / opts.height : (cfg.assumed_aspect[opts.dataset ?? ""] ?? 1.0);
    this.maxGap = Math.round(cfg.max_gap_s * this.fpsSrc);
    this.last = Array.from({ length: K }, () => [NaN, NaN, NaN, NaN]);
    this.age = new Array(K).fill(1e9);
    this.euro = new OneEuro(K * 3, this.fpsOut, cfg.one_euro_min_cutoff, cfg.one_euro_beta, cfg.one_euro_d_cutoff);
    this.dominant = opts.dominant_hand === "left" || opts.dominant_hand === "right" ? opts.dominant_hand : undefined;
    this.hand = this.dominant ? null : new HandednessOnline();
    this.win = Math.max(1, Math.round(cfg.online_window_s * this.fpsOut));
  }

  /** raw: [132][4] en float32. Devuelve los frames de salida que se completan con este frame (0, 1 o más). */
  push(raw: ArrayLike<number>[] ): OnlineFrame[] {
    const x = raw.map((p) => Array.from(p, f32));
    const imp = [false, false, false, false];
    // 1. imputación causal (impute_causal); con T = 1 no se imputa, pero un flujo nunca es T = 1 de antemano
    if (this.cfg.impute && this.maxGap >= 1) {
      for (let k = 0; k < K; k++) {
        if (!isnan(x[k][0])) { this.last[k] = x[k].slice(); this.age[k] = 0; continue; }
        const fill = this.age[k] < this.maxGap && !isnan(this.last[k][0]);
        this.age[k] += 1;
        if (fill) { x[k] = this.last[k].slice(); imp[PART[k]] = true; }
      }
    }
    const i = this.nIn++;
    const emitted: OnlineFrame[] = [];
    // 2. remuestreo (lineal; necesita el frame siguiente salvo que caiga justo en un frame)
    if (!this.cfg.resample || Math.abs(this.fpsSrc - this.fpsOut) < 1e-6) {
      emitted.push(this.stage({ x, imp }));
    } else {
      const r = this.fpsSrc / this.fpsOut;
      for (;;) {
        const pos = this.nOut * r;
        const i0 = Math.max(Math.floor(pos + 1e-9), 0);
        let w = f32(pos - i0);
        if (w < 1e-6) w = 0;
        if (i0 > i || (w > 0 && i0 + 1 > i)) break;
        const a = i0 === i ? { x, imp } : this.prevIn!;
        let fr: { x: number[][]; imp: boolean[] };
        if (w === 0) fr = { x: a.x.map((p) => p.slice()), imp: a.imp.slice() };
        else {
          const b = { x, imp }, w1 = f32(1 - w);
          fr = { x: a.x.map((q, k) => q.map((v, c) => f32(f32(v * w1) + f32(b.x[k][c] * w)))), imp: a.imp.map((m, j) => m || b.imp[j]) };
        }
        this.nOut++;
        emitted.push(this.stage(fr));
      }
    }
    this.prevIn = { x, imp };
    this.out.push(...emitted);
    return emitted;
  }

  private stage(fr: { x: number[][]; imp: boolean[] }): OnlineFrame {
    const t = this.out.length + 0;
    // 3. One Euro (en cuanto hay ≥ 2 frames de salida; con uno solo smooth() no actúa y el primer paso deja el valor igual)
    const cur = new Float64Array(K * 3);
    for (let k = 0; k < K; k++) for (let c = 0; c < 3; c++) cur[k * 3 + c] = fr.x[k][c];
    const s = this.cfg.smooth ? this.euro.step(cur) : cur;
    let x = fr.x.map((p, k) => [s[k * 3], s[k * 3 + 1], s[k * 3 + 2], p[3]]);
    // 4. lateralidad
    if (this.cfg.handedness) {
      if (this.dominant === "left") x = mirrorFrame(x);
      else if (!this.dominant && this.hand!.step(x) === "left") x = mirrorFrame(x);
    }
    // 5. normalización causal
    const a = this.aspect;
    const iso = x.map((p) => [f32(p[0] * a), p[1], f32(p[2] * a)]);
    const l = iso[L_SHOULDER], r = iso[R_SHOULDER];
    const w = f32(Math.hypot(f32(l[0] - r[0]), f32(l[1] - r[1])));
    this.hist.push({ ok: !isnan(l[0]) && !isnan(r[0]) && w > 1e-6, cx: f32(f32(l[0] + r[0]) / 2), cy: f32(f32(l[1] + r[1]) / 2), w });
    if (this.hist.length > this.win) this.hist.shift();
    const ok = this.hist.filter((h) => h.ok);
    let g: number[][];
    if (ok.length) {
      const C = [medF32(ok.map((h) => h.cx)), medF32(ok.map((h) => h.cy))], S = medF32(ok.map((h) => h.w));
      g = iso.map((p) => [f32(f32(p[0] - C[0]) / S), f32(f32(p[1] - C[1]) / S), f32(p[2] / S)]);
    } else g = iso.map(() => [NaN, NaN, NaN]);
    const loc: number[][] = [];
    for (const h of [LH, RH]) {
      const lh = localOfHand(iso.slice(h, h + 21));
      for (let j = 0; j < 21; j++) loc.push(lh ? lh[j] : [NaN, NaN, NaN]);
    }
    return { t, features: [...g, ...loc], imputed: fr.imp };
  }

  get features(): number[][][] { return this.out.map((o) => o.features); }
  get length() { return this.out.length; }
}

