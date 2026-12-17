/**
 * Recorte por actividad (asl_preproc_SPEC §11; scripts/asl_preproc/segment.py). Versión "segment_activity v1".
 * ActivitySegmenter.step es la implementación en streaming; segmentsActivity / segmentActivity la envuelven.
 */
export const SEGMENTER_VERSION = "segment_activity v1";

export interface SegmentConfig {
  y_zone: number; y_zone_pose: number; pose_fallback: boolean; start_at_zero: boolean; v_on: number; v_off: number;
  ema: number; n_on: number; n_out: number; n_still: number; pre: number; post: number; merge_gap: number;
  min_len: number; ok_len: number; version?: string;
}
export const SEGMENT_DEFAULT: SegmentConfig = {
  y_zone: 1.0, y_zone_pose: 1.0, pose_fallback: true, start_at_zero: true, v_on: 0.3, v_off: 0.1, ema: 0.5,
  n_on: 3, n_out: 4, n_still: 90, pre: 3, post: 3, merge_gap: 9, min_len: 8, ok_len: 15, version: SEGMENTER_VERSION,
};
export type Segment = [number, number, number];
const POSE_WRISTS = [57, 58];
const isnan = (v: number) => v !== v;
const inf = (v: number) => (isnan(v) ? Infinity : v);

/** round(x, 4) */
const r4 = (v: number) => Math.round(v * 1e4) / 1e4;

export class ActivitySegmenter {
  t = 0; e = 0; prev: number[][][] | null = null;
  active = false; start: number | null = null;
  runZone = 0; runHasOn = false; runStart: number | null = null;
  runOut = 0; runStill = 0; restStart: number | null = null;
  segments: [number, number][] = []; zoneFlags: boolean[] = [];
  constructor(public fps = 30, public cfg: SegmentConfig = SEGMENT_DEFAULT) {}

  /** frame [174][3] (se usan 0–41 y 57–58). Devuelve si está ACTIVO. */
  step(frame: number[][]): boolean {
    const c = this.cfg;
    const hands = [frame.slice(0, 21), frame.slice(21, 42)];
    const pres = hands.map((h) => !isnan(h[0][0]));
    const zone = hands.some((h, i) => pres[i] && inf(h[0][1]) < c.y_zone);
    let hold = zone;
    if (c.pose_fallback && !zone && frame.length > Math.max(...POSE_WRISTS)) {
      hold = POSE_WRISTS.some((k, i) => !pres[i] && inf(frame[k][1]) < c.y_zone_pose);
    }
    let v = 0;
    if (this.prev) {
      for (let h = 0; h < 2; h++) {
        let s = 0, n = 0;
        for (let j = 0; j < 21; j++) {
          const a = hands[h][j], b = this.prev[h][j];
          if (isnan(a[0]) || isnan(b[0])) continue;
          s += Math.hypot(a[0] - b[0], a[1] - b[1]); n++;
        }
        if (n) v = Math.max(v, (s / n) * this.fps);
      }
    }
    this.prev = hands;
    this.e = c.ema * v + (1 - c.ema) * this.e;
    const t = this.t;
    this.zoneFlags.push(hold);
    if (!this.active) {
      if (zone) {
        if (this.runZone === 0) { this.runStart = t; this.runHasOn = false; }
        this.runZone += 1;
        this.runHasOn = this.runHasOn || this.e >= c.v_on || (c.start_at_zero && this.runStart === 0);
        if (this.runZone >= c.n_on && this.runHasOn) {
          this.active = true; this.start = Math.max(0, this.runStart! - c.pre);
          this.runOut = 0; this.runStill = 0;
        }
      } else this.runZone = 0;
    } else {
      if (!hold) {
        this.runOut = this.runOut ? this.runOut + 1 : 1; this.runStill = 0;
        if (this.runOut === 1) this.restStart = t;
      } else if (this.e < c.v_off) {
        this.runStill = this.runStill ? this.runStill + 1 : 1; this.runOut = 0;
        if (this.runStill === 1) this.restStart = t;
      } else { this.runOut = 0; this.runStill = 0; }
      if (this.runOut >= c.n_out || this.runStill >= c.n_still) {
        this.segments.push([this.start!, this.restStart! + c.post]);
        this.active = false; this.runZone = 0; this.runOut = 0; this.runStill = 0;
      }
    }
    this.t += 1;
    return this.active;
  }

  /** Último segmento cerrado (para la app: "fin de seña"). */
  get lastClosed(): [number, number] | null { return this.segments.length ? this.segments[this.segments.length - 1] : null; }

  finish(): Segment[] {
    const c = this.cfg, T = this.t;
    let segs: [number, number][] = [...this.segments, ...(this.active ? [[this.start!, T] as [number, number]] : [])];
    segs = segs.map(([a, b]) => [a, Math.min(b, T)]);
    const merged: [number, number][] = [];
    for (const [a, b] of segs) {
      const last = merged[merged.length - 1];
      if (last && a - last[1] <= c.merge_gap) merged[merged.length - 1] = [last[0], Math.max(b, last[1])];
      else merged.push([a, b]);
    }
    const out: Segment[] = [];
    for (const [a, b] of merged) {
      if (b - a < c.min_len) continue;
      let conf = 0;
      if (b > a) {
        let z = 0;
        for (let i = a; i < b; i++) z += this.zoneFlags[i] ? 1 : 0;
        conf = (z / (b - a)) * Math.min(1, (b - a) / c.ok_len);
      }
      out.push([a, b, r4(conf)]);
    }
    return out;
  }
}

export function segmentsActivity(features: number[][][], fps = 30, cfg: SegmentConfig = SEGMENT_DEFAULT): Segment[] {
  const s = new ActivitySegmenter(fps, cfg);
  for (const f of features) s.step(f);
  return s.finish();
}

/** Segmento principal (el más largo; empate → mayor confianza); [0, 0, 0] si no hay actividad. */
export function segmentActivity(features: number[][][], fps = 30, cfg: SegmentConfig = SEGMENT_DEFAULT): Segment {
  const segs = segmentsActivity(features, fps, cfg);
  if (!segs.length) return [0, 0, 0];
  let best = segs[0];
  for (const s of segs.slice(1)) {
    const a = s[1] - s[0], b = best[1] - best[0];
    if (a > b || (a === b && s[2] > best[2])) best = s;
  }
  return best;
}
