/**
 * "Qué mirar" (I3, panel del paso a paso): descripción breve de una seña a partir de sus landmarks. Mano activa,
 * orientación de la palma a mitad de la seña, movimiento de la muñeca y si cambia la configuración. Textos en inglés
 * (interfaz del producto). Heurísticas, no un análisis lingüístico: la UI lo presenta como guía.
 */
import { K } from "../layout";
import { keyframes } from "../sequence";
import { cross, len, norm, sub, type V3 } from "./math";
import { lmToAvatar, TEMPLATE_ASPECT } from "./solve";

const FR = K * 4;
export interface WatchHints { hand: "right" | "left" | "both"; palm: string; movement: string; handshape: string }

const ok = (f: Float32Array, k: number) => f[k * 4] === f[k * 4];
function palmWord(pts: V3[], isLeft: boolean): string {
  let n = norm(cross(sub(pts[9], pts[0]), sub(pts[5], pts[17])));
  if (!isLeft) n = [-n[0], -n[1], -n[2]];
  const a = n.map(Math.abs), i = a.indexOf(Math.max(...a));
  if (i === 2) return n[2] > 0 ? "Palm faces you" : "Palm faces away from you";
  if (i === 1) return n[1] > 0 ? "Palm faces up" : "Palm faces down";
  return "Palm faces to the side";
}
function curl(pts: V3[]) {
  const s = len(sub(pts[9], pts[0])) || 1;
  return [8, 12, 16, 20].reduce((acc, j) => acc + len(sub(pts[j], pts[0])) / s, 0) / 4;
}

/** `mirrored`: describe la vista espejada (izquierda y derecha de quien mira se invierten) */
export function describeSign(frames: Float32Array, aspect = TEMPLATE_ASPECT, mirrored = false): WatchHints | null {
  const T = frames.length / FR;
  if (T < 1) return null;
  const F = (t: number) => frames.subarray(t * FR, (t + 1) * FR);
  const stats = [0, 21].map((h0) => {
    let n = 0, path = 0, prev: V3 | null = null;
    for (let t = 0; t < T; t++) {
      if (!ok(F(t), h0)) { prev = null; continue; }
      n++; const p = lmToAvatar(F(t), h0, aspect);
      if (prev) path += len(sub(p, prev)); prev = p;
    }
    return { n, path };
  });
  const [L, R] = stats;
  if (!L.n && !R.n) return null;
  const both = L.n > T * 0.5 && R.n > T * 0.5 && Math.min(L.path, R.path) > 0.4 * Math.max(L.path, R.path);
  const isLeft = !both && (L.n > R.n || (L.n === R.n && L.path > R.path));
  const h0 = isLeft ? 0 : 21;
  // la persona de la plantilla mira a la cámara: su mano derecha aparece a la izquierda de quien mira
  const hand: WatchHints["hand"] = both ? "both" : (isLeft !== mirrored ? "left" : "right");
  const [k0, k1, k2] = keyframes(frames);
  const pick = (t: number) => { for (let d = 0; d < T; d++) for (const u of [t + d, t - d]) if (u >= 0 && u < T && ok(F(u), h0)) return u; return -1; };
  const t0 = pick(k0), t1 = pick(k1), t2 = pick(k2);
  const pts = (t: number) => Array.from({ length: 21 }, (_, j) => lmToAvatar(F(t), h0 + j, aspect));
  const palm = t1 >= 0 ? palmWord(pts(t1), isLeft) : "Palm orientation not visible";
  let movement = "Holds mostly still";
  let sw = 0.3;
  const f1 = F(Math.max(0, t1));
  if (ok(f1, 42 + 11) && ok(f1, 42 + 12)) { const a = lmToAvatar(f1, 53, aspect), b = lmToAvatar(f1, 54, aspect); sw = Math.hypot(a[0] - b[0], a[1] - b[1]) || sw; }
  const path = stats[isLeft ? 0 : 1].path / sw;
  if (t0 >= 0 && t2 >= 0 && path > 0.25) {
    const d = sub(lmToAvatar(F(t2), h0, aspect), lmToAvatar(F(t0), h0, aspect));
    const net = Math.hypot(d[0], d[1]) / sw;
    if (path > 2.5 * Math.max(net, 0.1)) movement = "Repeated or circular movement";
    else {
      const ax = Math.abs(d[0]) > Math.abs(d[1]) ? "x" : "y";
      const x = mirrored ? -d[0] : d[0];
      movement = ax === "y" ? (d[1] > 0 ? "Moves up" : "Moves down") : (x > 0 ? "Moves to your right" : "Moves to your left");
    }
  }
  let handshape = "Same handshape throughout";
  if (t0 >= 0 && t2 >= 0 && Math.abs(curl(pts(t0)) - curl(pts(t2))) > 0.35) handshape = "Handshape changes during the sign";
  return { hand, palm, movement, handshape };
}
