/**
 * Clips limpios (I4, F2/F3): poses del contrato construidas desde la biblioteca de configuraciones de mano
 * (tools/avatars/handshapes.json) en lugar de landmarks. Formato de distribución (apps/web/public/avatars/clips.json):
 * `{ version, fps, nb, clips: { <nombre>: { n, q: number[] (n × NB × 4, 4 decimales), face?: Record<key, number[]> } } }`.
 * Nombres: `idle`, `letter_<X>`, `sign_<id>`.
 */
import { BONE_INDEX as BI, NB, type Side } from "./skeleton";
import { clonePose, fk, restPose, type RigPose } from "./fk";
import { add, type Q, type V3 } from "./math";
import { applyHandshape, type Handshape, type HandOrient, setHandOrient } from "./handshape";
import { slerpPose, solveArm, solveLetter } from "./solve";

export interface HandLib {
  letters: Record<string, { shape: Handshape; orient: HandOrient }>;
  shapes: Record<string, { shape: Handshape; desc?: string }>;
}
export interface ClipData { n: number; q: number[]; face?: Record<string, number[]> }
export interface ClipFile { version: number; fps: number; nb: number; clips: Record<string, ClipData> }

/** mano relajada (dedos algo flexionados, pulgar al lado) */
export const RELAXED: Handshape = {
  fingers: { Index: [12, 0, 18, 8], Middle: [16, 0, 22, 10], Ring: [20, 0, 26, 12], Little: [24, 0, 28, 14] },
  thumb: [8, 10, 10, 10, 8],
};
const sx = (side: Side) => (side === "left" ? 1 : -1);

/** reposo: brazos abajo, codos apenas doblados, manos relajadas a los lados de la cadera */
export function idlePose(): RigPose {
  const p = restPose();
  for (const side of ["left", "right"] as Side[]) {
    const S = fk(p).pos[BI[`${side}UpperArm`]];
    solveArm(p, side, add(S, [0.09 * sx(side), -0.52, 0.06]), [0.3 * sx(side), 0, -1]);
    setHandOrient(p, side, { fingers: [0.08 * sx(side), -1, 0.1], palm: [-sx(side), 0, 0.15] });
    applyHandshape(p, side, RELAXED);
  }
  return p;
}

/** pose de deletreo: brazo canónico (mano a la altura del hombro dominante, palma a la cámara) + biblioteca */
export function letterPose(lib: HandLib, L: string, side: Side = "right", offset: V3 = [0, 0, 0], orient?: HandOrient, shape?: Handshape): RigPose {
  const base = solveLetter(null, 1, side);
  const other: Side = side === "right" ? "left" : "right";
  const idle = idlePose();
  for (const n of Object.keys(BI)) if (n.startsWith(other)) base.rot[BI[n]] = idle.rot[BI[n]];
  if (offset[0] || offset[1] || offset[2]) {
    const S = fk(base).pos[BI[`${side}UpperArm`]];
    solveArm(base, side, add(add(S, [0.07 * -sx(side), -0.2, 0.3]), offset), [0.6 * sx(side), -0.7, -0.4]);
  }
  const src = lib.letters[L] ?? { shape: lib.shapes[L === "J" ? "I" : "1"]?.shape, orient: lib.letters[L === "J" ? "I" : "D"].orient };
  setHandOrient(base, side, orient ?? src.orient);
  applyHandshape(base, side, shape ?? src.shape);
  return base;
}

const rotAbout = (v: V3, axis: V3, ang: number): V3 => {
  const [x, y, z] = axis, c = Math.cos(ang), s = Math.sin(ang), d = v[0] * x + v[1] * y + v[2] * z;
  return [v[0] * c + (y * v[2] - z * v[1]) * s + x * d * (1 - c), v[1] * c + (z * v[0] - x * v[2]) * s + y * d * (1 - c), v[2] * c + (x * v[1] - y * v[0]) * s + z * d * (1 - c)];
};
const ease = (t: number) => t * t * (3 - 2 * t);

/** clip de una letra (30 fps). Estáticas: sostener 0,5 s. J y Z: trayectoria (≈ 0,9 s) */
export function letterClip(lib: HandLib, L: string, side: Side = "right"): RigPose[] {
  if (L === "J") {
    // meñique traza la J: baja, gira la muñeca (palma hacia el cuerpo) y engancha hacia el centro
    const o0 = lib.letters.I.orient, sh = lib.letters.I.shape, out: RigPose[] = [];
    for (let i = 0; i < 27; i++) {
      const t = ease(Math.min(1, i / 22));
      const off: V3 = [-sx(side) * 0.0 + sx(side) * 0.045 * Math.max(0, (t - 0.55) / 0.45), -0.07 * Math.min(1, t / 0.6), 0.02 * t];
      const ang = sx(side) * -1.4 * Math.max(0, (t - 0.3) / 0.7);
      const o: HandOrient = { fingers: rotAbout(o0.fingers, [0, 1, 0], ang), palm: rotAbout(o0.palm, [0, 1, 0], ang) };
      out.push(letterPose(lib, "J", side, off, o, sh));
    }
    return out;
  }
  if (L === "Z") {
    // índice traza la Z vista por el espectador: arriba izq→der, diagonal abajo-izq, abajo izq→der
    const pts: V3[] = [[-0.045, 0.035, 0], [0.045, 0.035, 0], [-0.045, -0.035, 0.01], [0.045, -0.035, 0.01]];
    const o = { fingers: [0.0, 0.55, 0.85] as V3, palm: [0, -0.85, 0.5] as V3 };
    const sh = lib.shapes["1"].shape, out: RigPose[] = [];
    const per = 8;
    for (let k = 0; k < pts.length - 1; k++) for (let i = 0; i < per; i++) {
      const t = ease(i / per), a = pts[k], b = pts[k + 1];
      out.push(letterPose(lib, "Z", side, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], o, sh));
    }
    for (let i = 0; i < 4; i++) out.push(letterPose(lib, "Z", side, pts[3], o, sh));
    return out;
  }
  const p = letterPose(lib, L, side);
  return Array.from({ length: 15 }, () => p);
}

/** remuestrea una secuencia de poses a `n` frames (slerp) */
export function resamplePoses(ps: RigPose[], n: number): RigPose[] {
  if (!ps.length) return [];
  if (ps.length === n) return ps;
  return Array.from({ length: n }, (_, i) => {
    const x = n === 1 ? 0 : (i * (ps.length - 1)) / (n - 1), a = Math.floor(x), b = Math.min(ps.length - 1, a + 1);
    return x - a < 1e-6 ? ps[a] : slerpPose(ps[a], ps[b], x - a);
  });
}

export function encodeClip(ps: RigPose[], withFace = false): ClipData {
  const q: number[] = [];
  for (const p of ps) for (let b = 0; b < NB; b++) for (let k = 0; k < 4; k++) q.push(Math.round(p.rot[b][k] * 1e4) / 1e4);
  const out: ClipData = { n: ps.length, q };
  if (withFace) {
    const keys = new Set(ps.flatMap((p) => Object.keys(p.face)));
    out.face = Object.fromEntries([...keys].map((k) => [k, ps.map((p) => Math.round((p.face[k] ?? 0) * 100) / 100)]));
  }
  return out;
}

export function decodeClip(c: ClipData, root?: V3): RigPose[] {
  const base = restPose(), out: RigPose[] = [];
  for (let f = 0; f < c.n; f++) {
    const p = clonePose(base);
    if (root) p.root = [...root] as V3;
    for (let b = 0; b < NB; b++) { const o = (f * NB + b) * 4; p.rot[b] = [c.q[o], c.q[o + 1], c.q[o + 2], c.q[o + 3]] as Q; }
    if (c.face) for (const k in c.face) p.face[k] = c.face[k][f] ?? 0;
    out.push(p);
  }
  return out;
}
