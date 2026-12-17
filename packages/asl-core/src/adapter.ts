/**
 * Adaptador MediaPipe tasks-vision → formato común [132 × 4] (puerto de release/.../paridad/web/adapter.mjs,
 * que a su vez es el puerto exacto de pose_extractor._assign_hands / _fill / _result_to_frame).
 */
import { FACE, FACE_SLOTS, K } from "./layout";

export interface Lm { x: number; y: number; z: number; visibility?: number }
export interface HolisticLike { leftHandLandmarks?: Lm[][]; rightHandLandmarks?: Lm[][]; poseLandmarks?: Lm[][]; faceLandmarks?: Lm[][] }
export interface HandLike { landmarks?: Lm[][] }

export const MAX_SIDE = 960;
export const DUPLICATE_HAND_DIST = 0.5;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const PARTS: [string, number[], number][] = [["left_hand", range(21), 0], ["right_hand", range(21), 21],
  ["pose", range(25), 42], ["face", FACE, 67]];

function fill(out: Float32Array, part: string, lms: Lm[] | null | undefined, visibility = false) {
  if (!lms || !lms.length) return;
  const [, idx, o] = PARTS.find(([p]) => p === part)!;
  idx.forEach((j, k) => {
    const l = lms[j];
    const b = (o + k) * 4;
    out[b] = l.x; out[b + 1] = l.y; out[b + 2] = l.z;
    out[b + 3] = visibility && l.visibility != null ? l.visibility : 1.0;
  });
}

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function assignHands(res: HolisticLike): [Lm[] | null, Lm[] | null] {
  let hands = [res.leftHandLandmarks?.[0], res.rightHandLandmarks?.[0]].filter((h): h is Lm[] => !!h && h.length > 0);
  const pose = res.poseLandmarks?.[0];
  if (!hands.length || !pose || !pose.length) return [res.leftHandLandmarks?.[0] ?? null, res.rightHandLandmarks?.[0] ?? null];
  const wl = [pose[15].x, pose[15].y], wr = [pose[16].x, pose[16].y];
  let d = hands.map((h) => [dist([h[0].x, h[0].y], wl), dist([h[0].x, h[0].y], wr)]);
  if (hands.length === 2) {
    const [a, b] = hands;
    const size = dist([a[9].x, a[9].y], [a[0].x, a[0].y]) + 1e-6;
    let m = 0;
    for (let i = 0; i < a.length; i++) m += dist([a[i].x, a[i].y], [b[i].x, b[i].y]);
    if (m / a.length / size < DUPLICATE_HAND_DIST) { hands = hands.slice(0, 1); d = d.slice(0, 1); }
  }
  if (hands.length === 1) return d[0][0] <= d[0][1] ? [hands[0], null] : [null, hands[0]];
  const keep = d[0][0] + d[1][1] <= d[0][1] + d[1][0];
  return keep ? [hands[0], hands[1]] : [hands[1], hands[0]];
}

/** Holistic → Float32Array(132·4) con NaN */
export function holisticToFrame(res: HolisticLike): Float32Array {
  const out = new Float32Array(K * 4).fill(NaN);
  const [left, right] = assignHands(res);
  fill(out, "left_hand", left);
  fill(out, "right_hand", right);
  fill(out, "pose", res.poseLandmarks?.[0], true);
  fill(out, "face", res.faceLandmarks?.[0]);
  return out;
}

/** HandLandmarker (numHands 1) → Float32Array(21·3) con NaN (entrada de M1: mano dominante) */
export function handToFrame(res: HandLike): Float32Array {
  const out = new Float32Array(21 * 3).fill(NaN);
  const h = res.landmarks?.[0];
  if (h) h.forEach((l, i) => { out[i * 3] = l.x; out[i * 3 + 1] = l.y; out[i * 3 + 2] = l.z; });
  return out;
}

/** T3, extractor "hand": la mano va en el lugar de la dominante declarada (derecha → 21–41; izquierda → 0–20). */
export function handFrameToCommon(hand21: Float32Array, dominant: "left" | "right"): Float32Array {
  const out = new Float32Array(K * 4).fill(NaN);
  const o = dominant === "right" ? 21 : 0;
  if (hand21[0] !== hand21[0]) return out;
  for (let j = 0; j < 21; j++) {
    out[(o + j) * 4] = hand21[j * 3]; out[(o + j) * 4 + 1] = hand21[j * 3 + 1]; out[(o + j) * 4 + 2] = hand21[j * 3 + 2];
    out[(o + j) * 4 + 3] = 1.0;
  }
  return out;
}

/** Sin consentimiento de cara: cara (67–131) y cabeza de la pose (42–52) a NaN EN EL NAVEGADOR, antes de guardar. */
export function dropFace(frame: Float32Array): Float32Array {
  for (const k of FACE_SLOTS) for (let c = 0; c < 4; c++) frame[k * 4 + c] = NaN;
  return frame;
}

export function frameHasFace(frame: Float32Array): boolean {
  for (let k = 67; k < 132; k++) if (frame[k * 4] === frame[k * 4]) return true;
  return false;
}

/** Float32Array(132·4) → [132][4] */
export function frameToNested(f: Float32Array): number[][] {
  return Array.from({ length: K }, (_, k) => [f[k * 4], f[k * 4 + 1], f[k * 4 + 2], f[k * 4 + 3]]);
}

/** Tamaño de procesamiento: lado mayor ≤ 960 px (pose_extractor._resize; INTER_AREA en Python). */
export function detectSize(w: number, h: number, maxSide = MAX_SIDE): [number, number] {
  const s = Math.max(w, h);
  if (s <= maxSide) return [w, h];
  const r = maxSide / s;
  return [Math.round(w * r), Math.round(h * r)];
}
