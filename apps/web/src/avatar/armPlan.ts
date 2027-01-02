/**
 * Plan de brazos de una seña entera (rutina R3, D-I8-77). Solo con los GLB que llevan `signseal_brazos`.
 *
 * Hasta los `_r2`, el codo se decidía cuadro a cuadro y nadie miraba un brazo contra el otro: se atravesaban, y el codo saltaba de una solución a otra. Aquí se mira la seña completa antes de tocarla:
 *   1. el codo sigue al de siempre, pero sin saltos: cuanto más recto está el brazo, menos se distingue hacia dónde mira y más manda la continuidad;
 *   2. en cada cruce el orden es uno, de principio a fin (`front`, o el que hoy lleva). Con los brazos plegados hay dos zonas, la mano izquierda con el brazo derecho y la derecha con el izquierdo, y cada
 *      una tiene el suyo: en TABLE cada mano pasa por delante del codo contrario;
 *   3. para que no se atraviesen, primero gira el codo alrededor de la recta hombro–muñeca y, si no basta, la mano de delante se acerca a la cámara lo que falte. Nunca se mueve de lado ni cambia
 *      de orientación o de forma, y dos manos que se tocan no se separan.
 */
import type { ArmSeen } from "@signseal/asl-core";
import * as THREE from "three";

export type Side = "left" | "right";
export interface ArmFrame {
  /** hombro, codo y muñeca */ S: THREE.Vector3; E: THREE.Vector3; W: THREE.Vector3;
  /** los 21 puntos de la mano */ H: THREE.Vector3[];
  /** lo que ya se apartaba la muñeca para quedar delante de la ropa (m) */ off: THREE.Vector3;
  /** 0 a 1: la mano está levantada */ up: number; /** 0 a 1: toca la cara */ skin: number; /** hueco entre la yema más cercana y la piel de la cara (m) */ face?: number; /** el brazo en la imagen del video */ seen?: ArmSeen;
}
export interface PlanFrame { left: ArmFrame; right: ArmFrame; /** 0 a 1: las manos se tocan */ hands: number; /** del video, en la zona de la mano izquierda y en la de la derecha: + el brazo izquierdo delante, − el derecho; 0, no se sabe */ front?: [number, number] }
export interface ArmPlan { /** hacia dónde se aparta el codo de la recta hombro–muñeca */ v: THREE.Vector3[]; /** lo que se aparta la muñeca por la ropa, igual que siempre */ off: THREE.Vector3[]; /** y lo que además se acerca a la cámara en los cruces (m) */ dz: number[] }
export interface Body { /** metros que le faltan a un punto para quedar delante de la ropa, en el cuadro `i` */ cover: ((i: number, p: THREE.Vector3) => number) | null; /** grosor del antebrazo */ radius: Record<Side, number>; /** dónde está la cámara: la mano se acerca por su línea de mirada, así que en la pantalla no se mueve */ eye?: THREE.Vector3; /** la tela de las mangas cede (D-I8-86): hay un último repaso de lo que no puede ceder. 2: los `_r4b`, que además no cambian el orden ni añaden tirones (D-I8-87) */ soft?: number }
export interface Crossing { a: number; b: number; /** por zona: + el brazo izquierdo delante */ front: [number, number]; /** lo dice el video */ known: [boolean, boolean] }

const DEG = Math.PI / 180, SIDES: Side[] = ["left", "right"], other = (s: Side): Side => (s === "left" ? "right" : "left"), clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** `smooth`: cuánto pesa la continuidad del codo (m² por rad²); `turn`: giro entre cuadros a partir del cual pesa más; `swing` y `step`: cuánto puede apartarse del de siempre en un cruce; `keep` y `video`: cuánto pesan el codo de siempre y el que se ve en el video (`videoX`, dentro de un cruce); `hide`: taparle la mano al otro brazo; `most`: lo más que se acerca una mano; `speed`: y cuánto como mucho entre dos cuadros (m); `far`: si el orden del video pide de media más que esto, no habla de este cruce (m); `move`: cuánto cuesta acercar una mano frente a dejar que se atraviesen; `cover`: tapar las manos; `lap`: hasta qué altura (0 a 1) una mano descansa en el regazo; `touch`: por debajo de este hueco (m) hoy hay contacto, y el plan no lo deja pasar de `loose`; en la cara, el doble, porque ahí solo se mide en profundidad; `still`: cuadros que una mano pasa en el regazo para decir que descansa; `leap`: lo que puede viajar el codo en un cuadro si hoy viaja menos (m); `astray`: lo que un arreglo puede alejar el codo del video (m²); `tug`: giro del codo entre dos cuadros que un arreglo no puede pasar si antes no se pasaba */
export const PLAN = { smooth: 0.02, turn: 11 * DEG, keep: 0.25, video: 1, videoX: 30, hide: 0.1, swing: 70 * DEG, step: 10 * DEG, most: 0.12, ramp: 5, speed: 0.022, air: 0.004, far: 0.2, move: 0.06, cover: 0.05, lap: 0.15, touch: 0.03, loose: 0.018, still: 12, leap: 0.14, astray: 0.006, tug: 10 * DEG };
type Seg = [THREE.Vector3, THREE.Vector3, number, number, number, number, number];   // a, b, radio en a, radio en b, cuánto acompaña a la muñeca en a y en b, parte (0 brazo, 1 antebrazo, 2 palma, 3 dedos)
const PALM: [number, number][] = [[0, 5], [0, 9], [0, 17]], FINGERS: [number, number][] = [[5, 6], [6, 8], [9, 10], [10, 12], [13, 14], [14, 16], [17, 18], [18, 20], [2, 4]];

/** distancia entre dos segmentos y cuánto de ella va en profundidad (0 a 1) */
const apart = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, wx = d.x - c.x, wy = d.y - c.y, wz = d.z - c.z, rx = a.x - c.x, ry = a.y - c.y, rz = a.z - c.z, A = ux * ux + uy * uy + uz * uz, E = wx * wx + wy * wy + wz * wz, F = wx * rx + wy * ry + wz * rz, C = ux * rx + uy * ry + uz * rz, H = ux * wx + uy * wy + uz * wz, den = A * E - H * H;
  let s = den > 1e-12 ? clamp((H * F - C * E) / den, 0, 1) : 0, t = (H * s + F) / Math.max(E, 1e-12); if (t < 0) { t = 0; s = clamp(-C / Math.max(A, 1e-12), 0, 1); } else if (t > 1) { t = 1; s = clamp((H - C) / Math.max(A, 1e-12), 0, 1); }
  const z = rz + uz * s - wz * t, m = Math.hypot(rx + ux * s - wx * t, ry + uy * s - wy * t, z); return { m, deep: m > 1e-4 ? Math.abs(z) / m : 1, s, t };
};
/** menor recorrido entre dos ángulos */
const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
/** suaviza sin retrasar: mínimo de Σ w(x−y)² + Σ k(Δx)², con más peso donde aún salta */
export function calm(y: number[], w: number[], k0: number, turn: number): number[] {
  const n = y.length; let x = [...y]; if (n < 3) return x; const k = new Array(n - 1).fill(k0);
  for (let it = 0; it < 12; it++) {
    const c = new Array(n), d = new Array(n);
    for (let i = 0; i < n; i++) { const l = i ? k[i - 1] : 0, r = i < n - 1 ? k[i] : 0, b = w[i] + l + r, m = b + (i ? l * c[i - 1] : 0); c[i] = -r / m; d[i] = (w[i] * y[i] + (i ? l * d[i - 1] : 0)) / m; }
    x = new Array(n); for (let i = n - 1; i >= 0; i--) x[i] = d[i] - (i < n - 1 ? c[i] * x[i + 1] : 0);
    let worst = 0; for (let i = 0; i < n - 1; i++) { const j = Math.abs(x[i + 1] - x[i]) / turn; worst = Math.max(worst, j); if (j > 1) k[i] *= j * j; } if (worst <= 1.05) break;
  }
  return x;
}
/** la envolvente que cubre `x` y entra y sale en `r` cuadros, sin escalones */
export function cushion(x: number[], r: number): number[] {
  if (!x.some((v) => v > 0)) return x.map(() => 0);
  const n = x.length, m = x.map((_, i) => { let v = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) v = Math.max(v, x[j]); return v; });
  const g = Array.from({ length: 2 * r + 1 }, (_, j) => 1 + Math.cos((Math.PI * (j - r)) / (r + 1))), t = g.reduce((a, b) => a + b, 0);
  return m.map((_, i) => g.reduce((a, w, j) => a + w * m[clamp(i + j - r, 0, n - 1)], 0) / t);
}

export function planArms(F: PlanFrame[], body: Body): Planned { const g = planSteps(F, body); for (;;) { const r = g.next(); if (r.done) return r.value; } }
export interface Planned { plan: Record<Side, ArmPlan>; crossings: Crossing[] }
/** la misma cuenta en pasos cortos: quien la pide puede dejar respirar a la página entre uno y otro (D-I8-88) */
export function* planSteps(F: PlanFrame[], body: Body): Generator<void, Planned, void> {
  const n = F.length, W: Record<Side, THREE.Vector3[]> = { left: F.map((f) => f.left.W.clone()), right: F.map((f) => f.right.W.clone()) }, extra: Record<Side, number[]> = { left: new Array(n).fill(0), right: new Array(n).fill(0) };
  const base = {} as Record<Side, { e: THREE.Vector3[]; th: number[]; a: number; b: number; wt: number[] }>, psi: Record<Side, number[]> = { left: new Array(n).fill(0), right: new Array(n).fill(0) };
  /** la muñeca acercada `dz` a la cámara por la línea de mirada, lo mismo que hace `followPlan` */
  const put = (s: Side, i: number, dz: number) => { const w = F[i][s].W, e = body.eye, g = e && dz ? dz / Math.max(0.5, e.z - w.z) : 0; W[s][i].set(w.x + (e ? (e.x - w.x) * g : 0), w.y + (e ? (e.y - w.y) * g : 0), w.z + dz); };
  const u = new THREE.Vector3(), q = new THREE.Quaternion(), t1 = new THREE.Vector3();
  // 1. el codo de siempre, como ángulo alrededor de la recta hombro–muñeca, medido desde una referencia que viaja con ella
  for (const s of SIDES) {
    const e: THREE.Vector3[] = [], be: number[] = [], w: number[] = [], A = F[0][s], a = A.E.distanceTo(A.S), b = A.W.distanceTo(A.E); let pu: THREE.Vector3 | null = null, last = 0;
    for (let i = 0; i < n; i++) {
      const f = F[i][s], d = f.W.clone().sub(f.S).normalize(), r = pu ? e[i - 1].clone().applyQuaternion(q.setFromUnitVectors(pu, d)) : new THREE.Vector3(0, -0.8, -0.6); r.addScaledVector(d, -r.dot(d)); if (r.lengthSq() < 1e-6) r.set(s === "left" ? 1 : -1, 0, 0).addScaledVector(d, -d.x * (s === "left" ? 1 : -1)); r.normalize(); e.push(r); pu = d;
      const v = f.E.clone().sub(f.S); v.addScaledVector(d, -v.dot(d)); const rad = v.length(), g = d.clone().cross(r), pole = t1.set(s === "left" ? 0.25 : -0.25, -0.8, -0.55), po = Math.atan2(pole.dot(g), pole.dot(r));
      // casi recto, el codo del video no se distingue: poco a poco manda uno que mira abajo y atrás
      const x = v.dot(r), y = v.dot(g), k = 0.0015, mix = Math.atan2(rad * rad * (y / Math.max(rad, 1e-6)) + k * Math.sin(po), rad * rad * (x / Math.max(rad, 1e-6)) + k * Math.cos(po)); last += wrap(mix - last); be.push(last); w.push(rad * rad + 4e-4);
    }
    base[s] = { e, th: calm(be, w, PLAN.smooth, PLAN.turn), a, b, wt: w };
  }
  const dir = (s: Side, i: number, d: THREE.Vector3, th: number, out: THREE.Vector3) => { const r = base[s].e[i]; out.copy(r).multiplyScalar(Math.cos(th)).addScaledVector(t1.crossVectors(d, r), Math.sin(th)); return out.addScaledVector(d, -out.dot(d)).normalize(); };
  const elbow = (s: Side, i: number, ps: number, out = new THREE.Vector3()) => {
    const S = F[i][s].S, { a, b, th } = base[s]; u.copy(W[s][i]).sub(S); const d = clamp(u.length(), Math.abs(a - b) + 1e-4, a + b - 1e-4); u.normalize(); const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), v = dir(s, i, u, th[i] + ps, new THREE.Vector3());
    return out.copy(S).addScaledVector(u, a * ca).addScaledVector(v, a * Math.sqrt(1 - ca * ca));
  };
  const segs = (s: Side, i: number, E: THREE.Vector3): Seg[] => {
    const f = F[i][s], R = body.radius[s], up = W[s][i], sh = t1.copy(up).sub(f.W).clone(), H = f.H.map((p) => p.clone().add(sh)), palm = Math.max(0.05, H[0].distanceTo(H[9]));
    return [[f.S, E, 1.15 * R, 1.1 * R, 0, 0.3, 0], [E, up, 1.1 * R, 0.75 * R, 0.3, 1, 1], ...PALM.map(([x, y]): Seg => [H[x], H[y], 0.16 * palm, 0.14 * palm, 1, 1, 2]), ...FINGERS.map(([x, y]): Seg => [H[x], H[y], 0.1 * palm, 0.08 * palm, 1, 1, 3])];
  };
  /** lo mismo con la mano donde está hoy */
  const segs0 = (s: Side, i: number): Seg[] => { put(s, i, 0); const r = segs(s, i, F[i][s].E); put(s, i, extra[s][i]); return r; };
  /** a lo largo del brazo: −1 hombro, 0 codo, 1 muñeca, 2 yemas */
  const ALONG: [number, number][] = [[-1, 0], [0, 1], [1, 1.5], [1.5, 2]];
  /**
   * Visto desde la cámara: lo que a cada brazo le falta (m) para pasar por delante del otro sin tocarlo donde le toca ir delante (`order`: zona de la mano izquierda, de la derecha y entre las dos manos), cuánto
   * cede ahí por metro de muñeca, y cuántos puntos se cruzan en cada zona y a qué lado están
   */
  const clash = (L: Seg[], R_: Seg[], joined: boolean, order: readonly Order[]) => {
    const o = { side: 0, l: 0, r: 0, ll: 1, lr: 1, n: [0, 0, 0], z: [0, 0, 0] };
    for (const x of L) for (const y of R_) {
      if (x[6] === 0 && y[6] === 0) continue; const hh = x[6] > 1 && y[6] > 1; if (hh && (joined || x[6] + y[6] > 4)) continue;   // manos que se tocan y dedos entrelazados: se dejan
      const [a, b, r0, r1, l0, l1] = x, [c, d, s0, s1, m0, m1] = y, rr = Math.max(r0, r1) + Math.max(s0, s1);
      if (Math.min(a.x, b.x) - rr > Math.max(c.x, d.x) || Math.min(c.x, d.x) - rr > Math.max(a.x, b.x) || Math.min(a.y, b.y) - rr > Math.max(c.y, d.y) || Math.min(c.y, d.y) - rr > Math.max(a.y, b.y)) continue;
      const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - c.x, vy = d.y - c.y, wx = a.x - c.x, wy = a.y - c.y, uu = ux * ux + uy * uy || 1e-9, vv = vx * vx + vy * vy || 1e-9, det = ux * vy - uy * vx, px = ALONG[x[6]], py = ALONG[y[6]];
      const on = (s: number, t: number) => {
        const dx = a.x + ux * s - c.x - vx * t, dy = a.y + uy * s - c.y - vy * t, R = (r0 + (r1 - r0) * s + s0 + (s1 - s0) * t) * (hh ? 0.8 : 1) + PLAN.air, f = dx * dx + dy * dy; if (f > R * R) return;
        const dz = a.z + (b.z - a.z) * s - c.z - (d.z - c.z) * t, zone = hh ? 2 : px[0] + (px[1] - px[0]) * s >= py[0] + (py[1] - py[0]) * t ? 0 : 1, upper = x[6] === 0 || y[6] === 0, front = upper ? (x[6] === 0 ? -1 : 1) : order[zone].front, known = !upper && order[zone].known, g = Math.sqrt(R * R - f), at = front < 0 ? -dz : dz; let miss = g - at; o.n[zone]++; o.z[zone] += clamp(dz, -0.1, 0.1);
        // si el video no dice el orden solo se corrige lo que de verdad se atraviesa, y lo justo: una mano que apoya en la otra no se despega. Si se tocan de lado, acercarse a la cámara no las separa: ahí solo puede ceder el codo
        if (!known) { const q = apart(a, b, c, d), in3 = R - q.m; if (in3 <= 0) return; miss = Math.min(miss, in3 / Math.max(0.5, q.deep)); if (q.deep < 0.5) { o.side = Math.max(o.side, in3); return; } }
        if (front > 0 && miss > o.l) { o.l = miss; o.ll = Math.max(0.6, l0 + (l1 - l0) * s); } else if (front < 0 && miss > o.r) { o.r = miss; o.lr = Math.max(0.6, m0 + (m1 - m0) * t); }
      };
      if (Math.abs(det) > 1e-9) { const s = (vx * wy - vy * wx) / det, t = (ux * wy - uy * wx) / det; if (s >= 0 && s <= 1 && t >= 0 && t <= 1) on(s, t); }
      for (const s of [0, 0.5, 1]) on(s, clamp(((wx + ux * s) * vx + (wy + uy * s) * vy) / vv, 0, 1)); for (const t of [0, 0.5, 1]) on(clamp(((c.x + vx * t - a.x) * ux + (c.y + vy * t - a.y) * uy) / uu, 0, 1), t);
    }
    return o;
  };
  interface Order { front: number; known: boolean }
  /** qué parte de cada mano tapa el otro brazo visto desde la cámara, al cuadrado: una mano escondida del todo es peor que dos a medias */
  const covered = (i: number, L: Seg[], R_: Seg[]) => {
    let sum = 0; for (const s of SIDES) { let c = 0; const dx = W[s][i].x - F[i][s].W.x, dy = W[s][i].y - F[i][s].W.y, dz = W[s][i].z - F[i][s].W.z, O = s === "left" ? R_ : L; for (const h of F[i][s].H) { const x = h.x + dx, y = h.y + dy, z = h.z + dz; for (const [a, b, r0, r1, , , part] of O) { if (!part) continue; const ux = b.x - a.x, uy = b.y - a.y, t = clamp(((x - a.x) * ux + (y - a.y) * uy) / (ux * ux + uy * uy || 1e-9), 0, 1); if (Math.hypot(a.x + ux * t - x, a.y + uy * t - y) < r0 + (r1 - r0) * t && a.z + (b.z - a.z) * t > z + 0.005) { c++; break; } } } sum += (c / 21) ** 2; }
    return sum;
  };
  /** lo que un brazo entra en el otro en tres dimensiones, sin contar mano con mano (m) */
  const sunk = (L: Seg[], R_: Seg[]) => { let m = 0; for (const x of L) for (const y of R_) { if (x[6] > 1 && y[6] > 1) continue; m = Math.max(m, 0.85 * (Math.min(x[2], x[3]) + Math.min(y[2], y[3])) - apart(x[0], x[1], y[0], y[1]).m); } return m; };
  /** una mano que adelanta entera a la otra no la toca, pero la tapa: cuánto pasa de largo (m²) */
  const swap = (k: ReturnType<typeof clash>, o: readonly Order[]) => { if (k.n[2] < 5) return 0; const z = (-o[2].front * k.z[2]) / k.n[2]; return z > 0 ? 2 * (z + 0.03) ** 2 : 0; };
  /** ¿los dos antebrazos se cruzan en equis? */
  const cross = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => { const k = (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); return k(a, b, c) * k(a, b, d) < 0 && k(c, d, a) * k(c, d, b) < 0; };
  /** qué tan lejos queda el codo de donde se ve en el video (m²): la dirección del brazo y la del antebrazo en la imagen */
  const unlike = (s: Side, i: number, el: THREE.Vector3) => { const v = F[i][s].seen; if (!v) return 0; const { a, b } = base[s], S = F[i][s].S, w = W[s][i]; return v[4] * F[i][s].up * 0.5 * (a * a * (((el.x - S.x) / a - v[0]) ** 2 + ((el.y - S.y) / a - v[1]) ** 2) + b * b * (((w.x - el.x) / b - v[2]) ** 2 + ((w.y - el.y) / b - v[3]) ** 2)); };
  const ST = Math.round(PLAN.swing / PLAN.step), NS = 2 * ST + 1, p = new THREE.Vector3();
  const trunk = (s: Side, i: number, el: THREE.Vector3) => { if (!body.cover || F[i][s].up < 0.05) return 0; let m = 0; for (let t = 0; t <= 0.8; t += 0.2) m = Math.max(m, body.cover(i, p.lerpVectors(el, W[s][i], t)) + 0.3 * body.radius[s]); return m * F[i][s].up; };
  /** el camino más barato por la rejilla de giros del codo, cuadro a cuadro, sin dar saltos; después, entre los puntos de la rejilla */
  const cheapest = (U: Float64Array[], ks: number): number[] => {
    const back: Int8Array[] = []; let cost = U[0];
    for (let i = 1; i < n; i++) { const nx = new Float64Array(NS), bk = new Int8Array(NS); for (let j = 0; j < NS; j++) { let b = Infinity; for (let l = Math.max(0, j - 2); l <= Math.min(NS - 1, j + 2); l++) { const x = cost[l] + ks * (j - l) * (j - l); if (x < b) { b = x; bk[j] = l; } } nx[j] = b + U[i][j]; } back.push(bk); cost = nx; }
    let j = cost.indexOf(Math.min(...cost)); const path = new Array<number>(n); for (let i = n - 1; i >= 0; i--) { path[i] = j; if (i) j = back[i - 1][j]; }
    return path.map((x, i) => { if (x <= 0 || x >= NS - 1) return (x - ST) * PLAN.step; const [l, m, r] = [U[i][x - 1], U[i][x], U[i][x + 1]], d = l - 2 * m + r; return (x - ST + (d > 1e-9 ? clamp((l - r) / (2 * d), -0.5, 0.5) : 0)) * PLAN.step; });
  };
  // el codo, donde lo muestra el video: los landmarks no traen profundidad, así que entre las dos soluciones manda la más cercana a la de siempre
  for (const s of SIDES) {
    if (!F.some((f) => f[s].seen)) continue;
    const U: Float64Array[] = []; for (let i = 0; i < n; i++) { const c = new Float64Array(NS), r2 = base[s].wt[i], t0 = trunk(s, i, elbow(s, i, 0)); for (let j = 0; j < NS; j++) { const ps = (j - ST) * PLAN.step, el = elbow(s, i, ps), tr = Math.max(0, trunk(s, i, el) - t0); c[j] = PLAN.keep * r2 * ps * ps + PLAN.video * unlike(s, i, el) + 6 * tr * tr; } U.push(c); yield; }
    const add = cheapest(U, 0.06 * PLAN.step * PLAN.step * 2); base[s].th = calm(base[s].th.map((x, i) => x + add[i]), base[s].wt, PLAN.smooth, PLAN.turn);
  }
  /** cuánto de la otra mano tapa un antebrazo que va delante, de 0 a 1 */
  const hides = (s: Side, i: number, el: THREE.Vector3) => { const o = other(s), H = F[i][o].H, w = W[s][i], R = body.radius[s], dx = w.x - el.x, dy = w.y - el.y, L = dx * dx + dy * dy || 1e-9; let c = 0; for (const j of [0, 5, 9, 17, 8, 12, 16, 20]) { const t = clamp(((H[j].x - el.x) * dx + (H[j].y - el.y) * dy) / L, 0, 1); c += clamp(1.5 - Math.hypot(H[j].x - el.x - dx * t, H[j].y - el.y - dy * t) / R, 0, 1); } return c / 8; };
  // 2. los cruces: tramos en que un brazo pasa por delante del otro, y quién va delante
  const E: Record<Side, THREE.Vector3[]> = { left: F.map((_, i) => elbow("left", i, 0)), right: F.map((_, i) => elbow("right", i, 0)) }, ord: (Order[] | null)[] = new Array(n).fill(null), ANY: Order[] = [0, 1, 2].map(() => ({ front: 1, known: true }));
  interface Open { a: number; b: number; z: number[]; vid: [number, number]; now: number[]; x: number; m: number } const found: Open[] = []; let open: Open | null = null, gap = 0;
  for (let i = 0; i < n; i++) {
    yield; const on = Math.max(F[i].left.up, F[i].right.up) > 0.2, near = on ? clash(segs("left", i, E.left[i]), segs("right", i, E.right[i]), F[i].hands > 0.5, ANY) : null;
    if (!near || !(near.n[0] + near.n[1] + near.n[2])) { gap++; continue; }
    if (!open || gap > 6) found.push((open = { a: i, b: i, z: [0, 0, 0], vid: [0, 0], now: [0, 0, 0], x: 0, m: 0 })); open.b = i; gap = 0; open.m++; if (cross(E.left[i], W.left[i], E.right[i], W.right[i])) open.x++;
    // el orden de hoy se lee en los brazos de hoy, antes de mover los codos
    const old = clash(segs("left", i, F[i].left.E), segs("right", i, F[i].right.E), F[i].hands > 0.5, ANY); for (const k of [0, 1, 2]) { if (old.n[k]) open.now[k] += old.z[k] / old.n[k]; if (near.n[k]) open.z[k] += near.z[k] / near.n[k]; if (k < 2) open.vid[k] += F[i].front?.[k] ?? 0; }
  }
  /** lo que faltaría con ese orden, de media en el cruce (m²) */
  const price = (c: Open, o: Order[]) => { let x = 0, m = 0; const step = Math.max(1, Math.floor((c.b - c.a) / 10)); for (let i = c.a; i <= c.b; i += step) { const k = clash(segs("left", i, E.left[i]), segs("right", i, E.right[i]), F[i].hands > 0.5, o); x += k.l * k.l + k.r * k.r + swap(k, o); m++; } return x / m; };
  const crossings: Crossing[] = found.map((c) => {
    if (c.x > 0.5 * c.m) { for (const v of [c.vid, c.now, c.z]) v[0] = v[1] = v[0] + v[1]; }
    const known = c.vid.map((v) => Math.abs(v) > 0.5) as [boolean, boolean], front = [0, 1].map((k) => (known[k] ? c.vid[k] : c.now[k] || c.z[k] || (k ? -1 : 1)) >= 0 ? 1 : -1) as [number, number];
    const x = c.x > 0.5 * c.m, today = [0, 1].map((k) => ((c.now[k] || c.z[k] || (k ? -1 : 1)) >= 0 ? 1 : -1)), todayH = (c.now[2] || c.z[2]) >= 0 ? 1 : -1;
    const build = (f: number[], kn: boolean[], h: number): Order[] => [{ front: f[0], known: kn[0] }, { front: f[1], known: kn[1] }, { front: x && kn[0] ? f[0] : h, known: false }];   // en equis, las manos van como sus brazos; si no, el video no dice nada de ellas y quedan como hoy
    let o = build(front, known, todayH), cost = price(c, o);
    // el orden del video es uno por clip: si aquí pide más de lo que una mano puede acercarse, no habla de este cruce y vale el de hoy
    if ((known[0] || known[1]) && cost > PLAN.far * PLAN.far) { const t = build(today, [false, false], todayH), k = price(c, t); if (k < 0.5 * cost) { o = t; cost = k; known[0] = known[1] = false; } }
    // lo que el video no dice queda como hoy, salvo que así se atraviesen y del otro modo no
    if (cost > 4e-4) { let best = o, low = 0.4 * cost; for (let m = 1; m < 4; m++) { if ((m & 1 && known[0]) || (m & 2 && known[1]) || (x && (m & 1) !== ((m >> 1) & 1))) continue; const t = o.map((v, k) => (m & (1 << k) ? { ...v, front: -v.front } : v)), k = price(c, t); if (k < low) { low = k; best = t; } } o = best; }
    front[0] = o[0].front; front[1] = o[1].front;
     for (let i = c.a; i <= c.b; i++) ord[i] = o; return { a: c.a, b: c.b, front, known };
  });
  const both = (i: number, l: THREE.Vector3, r: THREE.Vector3) => clash(segs("left", i, l), segs("right", i, r), F[i].hands > 0.5, ord[i]!);
  // 3. en los cruces, el codo que deja pasar al otro brazo con el menor cambio; dos vueltas, porque cada uno depende del otro
  for (let round = 0; round < 3 && crossings.length; round++) {
    for (const s of SIDES) {
      const o = other(s), U: Float64Array[] = []; let any = false;
      for (let i = 0; i < n; i++) {
        const c = new Float64Array(NS), r2 = base[s].a * base[s].a * 0.5, B = ord[i] && F[i][s].up > 0.2 ? E[o][i] : null,   // el brazo que cuelga no se mueve: se aparta el otro
           t0 = B ? trunk(s, i, elbow(s, i, 0)) : 0;
        for (let j = 0; j < NS; j++) {
          const ps = (j - ST) * PLAN.step; c[j] = r2 * ps * ps * 0.25; if (!B) { c[j] += r2 * ps * ps * 0.5; continue; }
          const el = elbow(s, i, ps), k = s === "left" ? both(i, el, B) : both(i, B, el), tr = Math.max(0, trunk(s, i, el) - t0); c[j] += 8 * (k.l * k.l + k.r * k.r + k.side * k.side) + 200 * tr * tr + PLAN.videoX * unlike(s, i, el) + ((s === "left" ? ord[i]![1].front > 0 : ord[i]![0].front < 0) ? PLAN.hide * hides(s, i, el) : 0); if (Math.max(k.l, k.r, k.side) > 0.002) any = true;
        }
        U.push(c); yield;
      }
      if (!any && psi[s].every((x) => x === 0)) continue;
      const raw = cheapest(U, 0.06 * PLAN.step * PLAN.step * 10).map((x, i) => (Math.abs(x) < 1e-9 || (!ord[i] && Math.abs(x) < 0.5 * PLAN.step) ? 0 : x));
      psi[s] = raw.some((x) => Math.abs(x) > 1e-3) ? calm(raw, raw.map(() => 1), 3, 6 * DEG) : raw.map(() => 0);
      for (let i = 0; i < n; i++) E[s][i] = elbow(s, i, psi[s][i]);
    }
    // 4. lo que falte, en profundidad: la de delante se acerca; la que toca la cara no, y entonces retrocede la otra lo que la ropa permita
    const need: Record<Side, number[]> = { left: new Array(n).fill(0), right: new Array(n).fill(0) }; let miss = 0;
    for (let i = 0; i < n; i++) {
      if (!ord[i]) continue; const k = both(i, E.left[i], E.right[i]);
      for (const [f, g] of [["left", k.l / k.ll], ["right", k.r / k.lr]] as const) { if (g < 0.001) continue; need[f][i] = Math.min(g, PLAN.most) * clamp((F[i][f].up - 0.1) / 0.2, 0, 1) * (1 - F[i].hands) * (1 - F[i][f].skin); miss = Math.max(miss, need[f][i]); }
    }
    if (miss < 0.001) break;
    for (const s of SIDES) {
      const add = cushion(need[s], PLAN.ramp); if (!add.some((x) => x > 0)) continue;
      const to = F.map((f, i) => {
        const S = f[s].S, w = W[s][i], full = (base[s].a + base[s].b) * 0.995, flat = Math.hypot(w.x - S.x, w.y - S.y), far = S.z + Math.sqrt(Math.max(0, full * full - flat * flat)); return Math.min(extra[s][i] + add[i], PLAN.most, Math.max(far - f[s].W.z, extra[s][i]));
      });
      // el tope del brazo estirado no puede cortar el avance en seco
      for (let i = 1; i < n; i++) to[i] = Math.min(to[i], to[i - 1] + PLAN.speed); for (let i = n - 2; i >= 0; i--) to[i] = Math.min(to[i], to[i + 1] + PLAN.speed);
      for (let i = 0; i < n; i++) { extra[s][i] = to[i]; put(s, i, to[i]); E[s][i] = elbow(s, i, psi[s][i]); }
    }
  }
  // 5. acercar las dos manos lo mismo no separa nada: en cada cruce queda lo menos que dé casi el mismo resultado
  if (crossings.length && SIDES.some((s) => extra[s].some((x) => x > 0))) {
    const keep: Record<Side, number[]> = { left: new Array(n).fill(1), right: new Array(n).fill(1) }, at = (s: Side, i: number, g: number) => { put(s, i, extra[s][i] * g); return elbow(s, i, psi[s][i]); };
    for (const c of crossings) {
      const step = Math.max(1, Math.floor((c.b - c.a) / 24)); let best = Infinity, bl = 1, br = 1;
      for (const gl of [1, 0.66, 0.33, 0]) for (const gr of [1, 0.66, 0.33, 0]) {
        let x = 0, m = 0, worst = 0, hid = 0; for (let i = c.a; i <= c.b; i += step) { const l = at("left", i, gl), r = at("right", i, gr), k = both(i, l, r), d = sunk(segs("left", i, l), segs("right", i, r)); worst = Math.max(worst, d); hid += covered(i, segs("left", i, l), segs("right", i, r)); x += k.l * k.l + k.r * k.r + k.side * k.side + swap(k, ord[i]!) + PLAN.move * ((extra.left[i] * gl) ** 2 + (extra.right[i] * gr) ** 2); m++; }
        yield; x = x / m + worst * worst + PLAN.cover * (hid / m); if (x < best - 1e-7) { best = x; bl = gl; br = gr; }
      }
      for (let i = c.a; i <= c.b; i++) { keep.left[i] = bl; keep.right[i] = br; }
    }
    for (const s of SIDES) {
      const to = extra[s].map((x, i) => x * keep[s][i]), was = [...to]; for (const c of crossings) { for (let i = c.a - 1, g = keep[s][c.a]; i >= 0 && !ord[i]; i--) to[i] = Math.min(to[i], extra[s][i] * g); for (let i = c.b + 1, g = keep[s][c.b]; i < n && !ord[i]; i++) to[i] = Math.min(was[i], extra[s][i] * g); }
      for (let i = 1; i < n; i++) to[i] = Math.min(to[i], to[i - 1] + PLAN.speed); for (let i = n - 2; i >= 0; i--) to[i] = Math.min(to[i], to[i + 1] + PLAN.speed);
      extra[s] = to; for (let i = 0; i < n; i++) E[s][i] = at(s, i, 1);
    }
  }
  // 5b. lo que hoy se toca se sigue tocando: la yema no se despega de la cara ni una mano de la otra, aunque el clip no lo anote
  if (SIDES.some((s) => extra[s].some((x) => x > 0))) {
const open = new THREE.Vector3(), open2 = new THREE.Vector3(), hand = (S: Seg[]) => S.filter((x) => x[6] > 1);
    /** hueco entre las dos manos con la izquierda `d` metros más cerca de la cámara que hoy respecto de la otra */
    const gapAt = (L: Seg[], R_: Seg[], d: number) => { let m = Infinity; for (const [a, b, r0] of L) { open.copy(a).setZ(a.z + d); open2.copy(b).setZ(b.z + d); for (const [c, e, q0] of R_) m = Math.min(m, apart(open, open2, c, e).m - r0 - q0); } return m; };
    /** lo que una mano puede adelantarse a la otra sin que dejen de tocarse: [la izquierda, la derecha] */
    const reach = (i: number): [number, number] => {
      if (!ord[i] || Math.abs(extra.left[i] - extra.right[i]) < 1e-3) return [Infinity, Infinity]; const L = hand(segs0("left", i)), R_ = hand(segs0("right", i)); if (gapAt(L, R_, 0) >= PLAN.touch) return [Infinity, Infinity];
      const most = (k: number) => { let d = 0; while (d < PLAN.most && gapAt(L, R_, k * (d + 0.006)) < PLAN.loose) d += 0.006; return d; }; return [most(1), most(-1)];
    }, lead: [number, number][] = []; for (let i = 0; i < n; i++) { lead.push(reach(i)); yield; }
    const room = (g: number, t = PLAN.touch) => (g < t ? Math.max(0, PLAN.loose - g) : Infinity);
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < n; i++) { for (const s of SIDES) extra[s][i] = Math.min(extra[s][i], room(F[i][s].face ?? Infinity, 2 * PLAN.touch)); const [kl, kr] = lead[i], l = extra.left[i], r = extra.right[i]; extra.left[i] = Math.min(l, r + kl); extra.right[i] = Math.min(r, l + kr); }
      for (const s of SIDES) { const to = extra[s]; for (let i = 1; i < n; i++) to[i] = Math.min(to[i], to[i - 1] + PLAN.speed); for (let i = n - 2; i >= 0; i--) to[i] = Math.min(to[i], to[i + 1] + PLAN.speed); }
    }
    for (const s of SIDES) for (let i = 0; i < n; i++) { put(s, i, extra[s][i]); E[s][i] = elbow(s, i, psi[s][i]); }
  }
  /** el giro que deja el codo donde está hoy */
  const asNow = (s: Side, i: number) => { const v = F[i][s].E.clone().sub(F[i][s].S), d = F[i][s].W.clone().sub(F[i][s].S).normalize(), e = base[s].e[i]; v.addScaledVector(d, -v.dot(d)); return v.lengthSq() < 1e-5 ? 0 : wrap(Math.atan2(v.dot(t1.crossVectors(d, e)), v.dot(e)) - base[s].th[i]); };
  // 6. salvaguarda: si con los brazos de hoy no se atraviesan y con el plan sí, ese cruce queda como hoy
  const back: Crossing[] = []; for (const c of crossings) if (yield* worse(c)) back.push(c);
  function* worse(c: Crossing): Generator<void, boolean, void> {
    const now: number[] = [], then: number[] = []; let h0 = 0, h1 = 0;
    for (let i = c.a; i <= c.b; i++) { yield; const l = segs("left", i, E.left[i]), r = segs("right", i, E.right[i]); then.push(sunk(l, r)); h1 += covered(i, l, r); for (const s of SIDES) put(s, i, 0); const l0 = segs("left", i, F[i].left.E), r0 = segs("right", i, F[i].right.E); now.push(sunk(l0, r0)); h0 += covered(i, l0, r0); for (const s of SIDES) put(s, i, extra[s][i]); }
    const top = (v: number[]) => v.sort((a, b) => b - a)[Math.min(2, v.length - 1)], a = top(now), b = top(then); if (a < 0.02 && (h1 - h0) / now.length > 0.05) return true; return b > a + 0.008 && (a < 0.012 || b > 1.3 * a);   // el tercero: los choques breves también se ven
  }
  if (back.length) for (const s of SIDES) {
    const g = new Array<number>(n).fill(0); for (const c of back) for (let i = Math.max(0, c.a - 8); i <= Math.min(n - 1, c.b + 8); i++) { const d = Math.max(c.a - i, i - c.b, 0); if (!d || !ord[i]) g[i] = Math.max(g[i], 1 - d / 9); }
    const mine = psi[s].map((x, i) => (g[i] ? x + wrap(asNow(s, i) - x) * g[i] : x));
    psi[s] = calm(mine, mine.map(() => 1), 0.5, PLAN.turn); const to = extra[s].map((x, i) => x * (1 - g[i])); for (let i = 1; i < n; i++) to[i] = Math.min(to[i], to[i - 1] + PLAN.speed); for (let i = n - 2; i >= 0; i--) to[i] = Math.min(to[i], to[i + 1] + PLAN.speed); extra[s] = to; for (let i = 0; i < n; i++) put(s, i, to[i]);
  }
  // 6b. en un cambio muy rápido el codo no viaja más que hoy: ahí el plan cede
  for (const s of SIDES) for (let it = 0; it < 10; it++) {
    for (let i = 0; i < n; i++) E[s][i] = elbow(s, i, psi[s][i]); const hit = F.map((_, i) => (i && E[s][i].distanceTo(E[s][i - 1]) > Math.max(PLAN.leap, F[i][s].E.distanceTo(F[i - 1][s].E)) ? 1 : 0)); if (!hit.some((x) => x > 0)) break;
    const g = cushion(hit, 8); psi[s] = psi[s].map((x, i) => (g[i] ? x + wrap(asNow(s, i) - x) * 0.3 * g[i] : x));
  }
  // 6c. con mangas que ceden, lo que queda es lo que no puede ceder: una mano dentro de la otra muñeca, o dos ejes demasiado juntos. En cada cruce, un giro del codo, algo más de profundidad o parte de los brazos de siempre, lo que menos deje. Nunca si tapa más las manos, mete el brazo en la ropa o separa lo que se toca
  if (body.soft && crossings.length) {
    /** lo que entra contando solo lo duro (m), y lo que entra contando la tela */
    const hard = (L: Seg[], R_: Seg[]) => {
      let h = 0, c = 0; const thick = (x: Seg, s: number, cloth: boolean) => x[6] === 0 ? (cloth ? 1.15 : 0.35) * body.radius.left : x[6] === 1 ? (cloth ? (1.1 - 0.15 * s) * body.radius.left : s > 0.75 ? 0.014 + (0.016 * (s - 0.75)) / 0.25 : 0.014) : x[6] === 2 ? 0.026 - 0.012 * s : 0.009;
      for (const x of L) for (const y of R_) { if (x[6] > 1 && y[6] > 1) continue; const q = apart(x[0], x[1], y[0], y[1]); h = Math.max(h, thick(x, q.s, false) + thick(y, q.t, false) - q.m); c = Math.max(c, thick(x, q.s, true) + thick(y, q.t, true) - q.m); } return [h, c];
    };
    /** los `_r4b` (D-I8-87): un arreglo no aleja el codo de donde lo muestra el video, no deshace el cruce, no invierte qué mano va delante ni añade cambios, y no mete tirones */
    const strict = body.soft === 2;
    const was = { psi: { left: [...psi.left], right: [...psi.right] }, extra: { left: [...extra.left], right: [...extra.right] } }; type Try = Record<Side, { now: number; turn: number; dz: number }>;
    /** por cuadro, si la muñeca se puede acercar: no si toca la cara o la otra mano, ni si cuelga */
    const free = F.map((f, i) => { if (!ord[i] || f.hands > 0.2) return 0; const L = segs0("left", i).filter((x) => x[6] > 1), R_ = segs0("right", i).filter((x) => x[6] > 1); let g = Infinity; for (const x of L) for (const y of R_) g = Math.min(g, apart(x[0], x[1], y[0], y[1]).m - x[2] - y[2]); return g < PLAN.touch ? 0 : 1; });
    const can = (s: Side, i: number) => (free[i] && (F[i][s].face ?? Infinity) > 2 * PLAN.touch ? clamp((F[i][s].up - 0.1) / 0.2, 0, 1) * (1 - F[i][s].skin) : 0);
    const reach = (s: Side, i: number, dz: number) => { const S = F[i][s].S, w = F[i][s].W, full = (base[s].a + base[s].b) * 0.995, flat = Math.hypot(w.x - S.x, w.y - S.y); return Math.max(was.extra[s][i], Math.min(dz, S.z + Math.sqrt(Math.max(0, full * full - flat * flat)) - w.z)); };
    const psiAt = (s: Side, i: number, t: Try[Side], w: number) => was.psi[s][i] + (t.now ? wrap(asNow(s, i) - was.psi[s][i]) * t.now * w : 0) + t.turn * w, dzAt = (s: Side, i: number, t: Try[Side], w: number) => { const x = was.extra[s][i]; return t.dz > 0 ? reach(s, i, x + t.dz * w * can(s, i)) : Math.max(0, x + t.dz * w); };
    const picks: { c: Crossing; t: Try }[] = [];
    for (const c of crossings) {
      const step = Math.max(1, Math.floor((c.b - c.a) / 24)), none = (): Try => ({ left: { now: 0, turn: 0, dz: 0 }, right: { now: 0, turn: 0, dz: 0 } });
      const score = function* (t: Try): Generator<void, { z: number[]; turns: number; met: number; h: number; c: number; hid: number; away: number; cloth: number; move: number }, void> {
        const H: number[] = [], C: number[] = [], Z3 = [0, 0, 0], last = [0, 0, 0]; let hid = 0, away = 0, cloth = 0, m = 0, flips = 0, met = 0; for (let i = c.a; i <= c.b; i += step) { yield; const el = SIDES.map((s) => { put(s, i, dzAt(s, i, t[s], 1)); return elbow(s, i, psiAt(s, i, t[s], 1)); }), a = segs("left", i, el[0]), b = segs("right", i, el[1]), [h, k] = hard(a, b); if (strict) { const o = clash(a, b, F[i].hands > 0.5, ANY); if (o.n[0] + o.n[1] + o.n[2]) met++; for (const z of [0, 1, 2]) if (o.n[z]) { const d = o.z[z] / o.n[z]; Z3[z] += d; const g = d > 0.004 ? 1 : d < -0.004 ? -1 : 0; if (g && last[z] && g !== last[z]) flips++; if (g) last[z] = g; } } H.push(h); C.push(k); hid += covered(i, a, b); SIDES.forEach((s, k2) => { away += unlike(s, i, el[k2]); cloth = Math.max(cloth, trunk(s, i, el[k2])); }); m++; }
        const top = (v: number[]) => Math.max(0, v.sort((x, y) => y - x)[Math.min(1, v.length - 1)]); return { z: Z3, turns: flips, met, h: top(H), c: top(C), hid: hid / m, away: away / m, cloth, move: SIDES.reduce((x, s) => x + 0.004 * t[s].now + 0.01 * Math.abs(t[s].turn) + 0.06 * Math.abs(t[s].dz), 0) };
      };
      const first = yield* score(none()); if (first.h < 0.003) continue; let best = first, t = none(); const cost = (x: typeof first) => x.h + 0.15 * x.c + x.move + 0.5 * Math.max(0, x.away - first.away);
      for (let round = 0; round < 2; round++) for (const s of SIDES) for (const [k, V] of [["dz", [-0.03, 0, 0.02, 0.04, 0.06]], ["turn", [-0.7, -0.35, 0, 0.35, 0.7]], ["now", [0, 0.5, 1]]] as const) for (const v of V) {
        if (t[s][k] === v) continue; const u2: Try = { left: { ...t.left }, right: { ...t.right } }; u2[s][k] = v; const x = yield* score(u2); if (x.hid > first.hid + 0.01 || x.cloth > first.cloth + 0.006) continue;
        if (strict && (x.away > first.away + PLAN.astray || x.met < 0.8 * first.met || x.turns > first.turns + 1)) continue; if (cost(x) < cost(best) - 0.001) { best = x; t = u2; }
      }
      if (cost(best) < cost(first) - 0.003) picks.push({ c, t });
    }
    for (const s of SIDES) {
      let P2 = [...was.psi[s]], Z = [...was.extra[s]], moved = false; const th = base[s].th, tug = (P: number[]) => { const C = calm(P, P.map(() => 1), 0.5, PLAN.turn); let m = 0; for (let i = 1; i < n; i++) { const a = Math.abs(th[i] + C[i] - th[i - 1] - C[i - 1]), b = Math.abs(th[i] + was.psi[s][i] - th[i - 1] - was.psi[s][i - 1]); m = Math.max(m, a - Math.max(b, PLAN.tug)); } return m; };
      // lo mismo con el brazo ya puesto: acercar la mano también mueve el codo
      const bend = function* (P: number[], X: number[]): Generator<void, number[], void> { const A: number[] = [0], u = new THREE.Vector3(), v = new THREE.Vector3(), pu = new THREE.Vector3(), pv = new THREE.Vector3(); for (let i = 0; i < n; i++) { if (i % 16 === 15) yield; put(s, i, X[i]); const el = elbow(s, i, P[i]); u.copy(el).sub(F[i][s].S); v.copy(F[i][s].W).setZ(F[i][s].W.z + X[i]).sub(el); if (i) A.push(Math.max(u.angleTo(pu), v.angleTo(pv))); pu.copy(u); pv.copy(v); } return A; }, had = strict && picks.length ? yield* bend(was.psi[s], was.extra[s]) : [];
      const ease = (X: number[]) => { const Y = [...X]; for (let i = 1; i < n; i++) Y[i] = Math.min(Y[i], Y[i - 1] + PLAN.speed); for (let i = n - 2; i >= 0; i--) Y[i] = Math.min(Y[i], Y[i + 1] + PLAN.speed); return Y; };
      const jerk = function* (P: number[], X: number[]): Generator<void, number, void> { return (yield* bend(calm(P, P.map(() => 1), 0.5, PLAN.turn), ease(X))).reduce((m, a, i) => Math.max(m, a - Math.max(had[i - 1] ?? 0, had[i], had[i + 1] ?? 0, 1.6 * PLAN.tug)), 0); };
      for (const { c, t } of picks) {
        const q2 = t[s]; if (!q2.now && !q2.turn && !q2.dz) continue;
        for (const [R, k] of strict ? [[8, 1], [14, 1], [14, 0.6], [14, 0.3]] : [[8, 1]]) {
          yield; const P3 = [...P2], Z3 = [...Z]; for (let i = Math.max(0, c.a - R); i <= Math.min(n - 1, c.b + R); i++) { const d = Math.max(c.a - i, i - c.b, 0); if (d && ord[i]) continue; const w = (1 - d / (R + 1)) * k; P3[i] = psiAt(s, i, q2, w); Z3[i] = dzAt(s, i, q2, w); }
          if (strict && (tug(P3) > 0.5 * DEG || (yield* jerk(P3, Z3)) > 0.5 * DEG)) continue; P2 = P3; Z = Z3; moved = true; break;
        }
      }
      if (moved) { psi[s] = calm(P2, P2.map(() => 1), 0.5, PLAN.turn); extra[s] = ease(Z); }
      for (let i = 0; i < n; i++) { put(s, i, extra[s][i]); E[s][i] = elbow(s, i, psi[s][i]); }
    }
  }
  // 7. la mano que descansa en el regazo no queda metida en la ropa: se acerca por la línea de mirada, así que en la pantalla no se mueve
  if (body.cover) for (const s of SIDES) {
    const t = new THREE.Vector3(), lap = F.map((f, i) => {
      const a = f[s], mid = (f.left.S.x + f.right.S.x) / 2, rest = 1 - clamp((a.up - PLAN.lap) / PLAN.lap, 0, 1), over = clamp((0.8 - Math.abs(a.W.x - mid) / Math.max(0.05, Math.abs(a.S.x - mid))) / 0.2, 0, 1); if (!rest || !over) return 0;
      let m = 0; for (let k = 0.4; k <= 1; k += 0.2) m = Math.max(m, body.cover!(i, t.lerpVectors(E[s][i], W[s][i], k)) + 0.5 * body.radius[s]); return m > 0.5 * body.radius[s] + 1e-6 ? Math.min(m, PLAN.most) * rest * over : 0;
    });
    // solo si de verdad descansa: una mano que pasa por ahí al subir o bajar no se toca
    for (let i = 0, a = 0; i <= n; i++) if (i === n || !lap[i]) { if (i - a < PLAN.still) lap.fill(0, a, i); a = i + 1; }
    if (!lap.some((x) => x > 0)) continue; const to = cushion(lap, PLAN.ramp).map((x, i) => { const { S, W: w } = F[i][s], full = (base[s].a + base[s].b) * 0.995, flat = Math.hypot(w.x - S.x, w.y - S.y), far = S.z + Math.sqrt(Math.max(0, full * full - flat * flat)); return Math.max(extra[s][i], Math.min(x, Math.max(0, far - w.z))); });
    for (let i = 1; i < n; i++) to[i] = Math.min(to[i], to[i - 1] + PLAN.speed); for (let i = n - 2; i >= 0; i--) to[i] = Math.min(to[i], to[i + 1] + PLAN.speed);
    for (let i = 0; i < n; i++) if (to[i] > extra[s][i]) { extra[s][i] = to[i]; put(s, i, to[i]); E[s][i] = elbow(s, i, psi[s][i]); }
  }
  const out = (s: Side): ArmPlan => ({ v: F.map((f, i) => { u.copy(W[s][i]).sub(f[s].S).normalize(); return dir(s, i, u, base[s].th[i] + psi[s][i], new THREE.Vector3()); }), off: F.map((f) => f[s].off), dz: extra[s] });
  return { plan: { left: out("left"), right: out("right") }, crossings };
}
