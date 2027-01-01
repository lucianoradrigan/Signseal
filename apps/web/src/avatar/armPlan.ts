/**
 * Plan de brazos de una seña entera (rutina R3, D-I8-77). Solo con los GLB que llevan `signseal_brazos`.
 *
 * Hasta los `_r2`, el codo se decidía cuadro a cuadro y nadie miraba un brazo contra el otro: se atravesaban, y el codo saltaba de una solución a otra. Aquí se mira la seña completa antes de tocarla:
 *   1. el codo sigue al de siempre, pero sin saltos: cuanto más recto está el brazo, menos se distingue hacia dónde mira y más manda la continuidad;
 *   2. en cada cruce hay un solo brazo delante, de principio a fin (`front`, o el que hoy va más adelante);
 *   3. para que no se atraviesen, primero gira el codo alrededor de la recta hombro–muñeca y, si no basta, la mano de delante se acerca a la cámara lo que falte. Nunca se mueve de lado ni cambia
 *      de orientación o de forma, y dos manos que se tocan no se separan.
 */
import * as THREE from "three";

export type Side = "left" | "right";
export interface ArmFrame {
  /** hombro, codo y muñeca */ S: THREE.Vector3; E: THREE.Vector3; W: THREE.Vector3;
  /** los 21 puntos de la mano */ H: THREE.Vector3[];
  /** lo que ya avanzaba la muñeca para quedar delante de la ropa (m) */ dz0: number;
  /** 0 a 1: la mano está levantada */ up: number; /** 0 a 1: toca la cara */ skin: number;
}
export interface PlanFrame { left: ArmFrame; right: ArmFrame; /** 0 a 1: las manos se tocan */ hands: number; /** del video: + izquierda delante, − derecha; 0, no se sabe */ front?: number }
export interface ArmPlan { /** hacia dónde se aparta el codo de la recta hombro–muñeca */ v: THREE.Vector3[]; /** metros que avanza la muñeca, en total */ dz: number[] }
export interface Body { /** metros que le faltan a un punto para quedar delante de la ropa, en el cuadro `i` */ cover: ((i: number, p: THREE.Vector3) => number) | null; /** grosor del antebrazo */ radius: Record<Side, number> }
export interface Crossing { a: number; b: number; /** + izquierda delante */ front: number; known: boolean }

const DEG = Math.PI / 180, SIDES: Side[] = ["left", "right"], other = (s: Side): Side => (s === "left" ? "right" : "left"), clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** `smooth`: cuánto pesa la continuidad del codo (m² por rad²); `turn`: giro entre cuadros a partir del cual pesa más; `swing` y `step`: cuánto puede apartarse del de siempre en un cruce; `most`: lo más que se acerca una mano */
export const PLAN = { smooth: 0.02, turn: 11 * DEG, swing: 70 * DEG, step: 10 * DEG, most: 0.16, ramp: 5, back: 0.35, air: 0.004 };
type Seg = [THREE.Vector3, THREE.Vector3, number, number, number, number, number];   // a, b, radio en a, radio en b, cuánto acompaña a la muñeca en a y en b, parte (0 brazo, 1 antebrazo, 2 palma, 3 dedos)
const PALM: [number, number][] = [[0, 5], [0, 9], [0, 17]], FINGERS: [number, number][] = [[5, 6], [6, 8], [9, 10], [10, 12], [13, 14], [14, 16], [17, 18], [18, 20], [2, 4]];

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

export function planArms(F: PlanFrame[], body: Body): { plan: Record<Side, ArmPlan>; crossings: Crossing[] } {
  const n = F.length, W: Record<Side, THREE.Vector3[]> = { left: F.map((f) => f.left.W.clone()), right: F.map((f) => f.right.W.clone()) }, extra: Record<Side, number[]> = { left: new Array(n).fill(0), right: new Array(n).fill(0) };
  const base = {} as Record<Side, { e: THREE.Vector3[]; th: number[]; a: number; b: number }>, psi: Record<Side, number[]> = { left: new Array(n).fill(0), right: new Array(n).fill(0) };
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
    base[s] = { e, th: calm(be, w, PLAN.smooth, PLAN.turn), a, b };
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
  /** lo que falta (m) para que `A`, que va delante, pase sin tocar a `B`, y cuánto cede por cada metro de muñeca; visto desde la cámara */
  const clash = (A: Seg[], B: Seg[], joined: boolean) => {
    let worst = 0, lev = 1, over = 0, side = 0;
    for (const x of A) for (const y of B) {
      if (x[6] === 0 && y[6] === 0) continue; const hh = x[6] > 1 && y[6] > 1; if (hh && (joined || x[6] + y[6] > 4)) continue;   // manos que se tocan y dedos entrelazados: se dejan
      const [a, b, r0, r1, l0, l1] = x, [c, d, s0, s1] = y, rr = Math.max(r0, r1) + Math.max(s0, s1);
      if (Math.min(a.x, b.x) - rr > Math.max(c.x, d.x) || Math.min(c.x, d.x) - rr > Math.max(a.x, b.x) || Math.min(a.y, b.y) - rr > Math.max(c.y, d.y) || Math.min(c.y, d.y) - rr > Math.max(a.y, b.y)) continue;
      const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - c.x, vy = d.y - c.y, wx = a.x - c.x, wy = a.y - c.y, uu = ux * ux + uy * uy || 1e-9, vv = vx * vx + vy * vy || 1e-9, det = ux * vy - uy * vx;
      const on = (s: number, t: number) => {
        const dx = a.x + ux * s - c.x - vx * t, dy = a.y + uy * s - c.y - vy * t, R = (r0 + (r1 - r0) * s + s0 + (s1 - s0) * t) * (hh ? 0.8 : 1) + PLAN.air, f = dx * dx + dy * dy; if (f > R * R) return;
        const dz = a.z + (b.z - a.z) * s - c.z - (d.z - c.z) * t, miss = Math.sqrt(R * R - f) - dz; over++; side += dz; if (miss > worst) { worst = miss; lev = Math.max(0.3, l0 + (l1 - l0) * s); }
      };
      if (Math.abs(det) > 1e-9) { const s = (vx * wy - vy * wx) / det, t = (ux * wy - uy * wx) / det; if (s >= 0 && s <= 1 && t >= 0 && t <= 1) on(s, t); }
      for (const s of [0, 0.5, 1]) on(s, clamp(((wx + ux * s) * vx + (wy + uy * s) * vy) / vv, 0, 1)); for (const t of [0, 0.5, 1]) on(clamp(((c.x + vx * t - a.x) * ux + (c.y + vy * t - a.y) * uy) / uu, 0, 1), t);
    }
    return { worst, lev, over, side };
  };
  // 2. los cruces: tramos en que un brazo pasa por delante del otro, y quién va delante
  const crossings: Crossing[] = [], E: Record<Side, THREE.Vector3[]> = { left: F.map((_, i) => elbow("left", i, 0)), right: F.map((_, i) => elbow("right", i, 0)) }; let open: (Crossing & { z: number; vid: number }) | null = null, gap = 0;
  for (let i = 0; i < n; i++) {
    const c = Math.min(F[i].left.up, F[i].right.up) > 0.2 ? clash(segs("left", i, E.left[i]), segs("right", i, E.right[i]), F[i].hands > 0.5) : { over: 0, side: 0 };
    if (c.over) { if (!open || gap > 6) { open = { a: i, b: i, front: 0, known: false, z: 0, vid: 0 }; crossings.push(open); } open.b = i; open.z += c.side / c.over; open.vid += F[i].front ?? 0; gap = 0; } else gap++;
  }
  const sign = new Int8Array(n); for (const c of crossings as (Crossing & { z: number; vid: number })[]) { c.known = Math.abs(c.vid) > 0.5; c.front = (c.known ? c.vid : c.z) >= 0 ? 1 : -1; for (let i = c.a; i <= c.b; i++) sign[i] = c.front; }
  const ST = Math.round(PLAN.swing / PLAN.step), NS = 2 * ST + 1, p = new THREE.Vector3();
  const trunk = (s: Side, i: number, el: THREE.Vector3) => { if (!body.cover || F[i][s].up < 0.05) return 0; let m = 0; for (let t = 0; t <= 0.8; t += 0.2) m = Math.max(m, body.cover(i, p.lerpVectors(el, W[s][i], t)) + 0.3 * body.radius[s]); return m * F[i][s].up; };
  // 3. en los cruces, el codo que deja pasar al otro brazo con el menor cambio; dos vueltas, porque cada uno depende del otro
  for (let round = 0; round < 3 && crossings.length; round++) {
    for (const s of SIDES) {
      const o = other(s), U: Float64Array[] = []; let any = false;
      for (let i = 0; i < n; i++) {
        const c = new Float64Array(NS), r2 = base[s].a * base[s].a * 0.5, B = sign[i] ? segs(o, i, E[o][i]) : null, t0 = sign[i] ? trunk(s, i, elbow(s, i, 0)) : 0;
        for (let j = 0; j < NS; j++) {
          const ps = (j - ST) * PLAN.step; c[j] = r2 * ps * ps * 0.25; if (!B) { c[j] += r2 * ps * ps * 0.5; continue; }
          const el = elbow(s, i, ps), A = segs(s, i, el), k = sign[i] > 0 === (s === "left") ? clash(A, B, F[i].hands > 0.5) : clash(B, A, F[i].hands > 0.5), tr = Math.max(0, trunk(s, i, el) - t0); c[j] += 3 * k.worst * k.worst + 6 * tr * tr; if (k.worst > 0.002) any = true;
        }
        U.push(c);
      }
      if (!any && psi[s].every((x) => x === 0)) continue;
      const ks = 0.06 * PLAN.step * PLAN.step * 10, back: Int8Array[] = []; let cost = U[0];
      for (let i = 1; i < n; i++) { const nx = new Float64Array(NS), bk = new Int8Array(NS); for (let j = 0; j < NS; j++) { let b = Infinity; for (let l = Math.max(0, j - 2); l <= Math.min(NS - 1, j + 2); l++) { const x = cost[l] + ks * (j - l) * (j - l); if (x < b) { b = x; bk[j] = l; } } nx[j] = b + U[i][j]; } back.push(bk); cost = nx; }
      let j = cost.indexOf(Math.min(...cost)); const path = new Array(n); for (let i = n - 1; i >= 0; i--) { path[i] = j; if (i) j = back[i - 1][j]; }
      // fuera de la rejilla: la parábola entre vecinos, y después suave
      const raw = path.map((x, i) => { if (x <= 0 || x >= NS - 1) return (x - ST) * PLAN.step; const [l, m, r] = [U[i][x - 1], U[i][x], U[i][x + 1]], d = l - 2 * m + r; return (x - ST + (x === ST && !sign[i] ? 0 : d > 1e-9 ? clamp((l - r) / (2 * d), -0.5, 0.5) : 0)) * PLAN.step; });
      psi[s] = raw.some((x) => Math.abs(x) > 1e-3) ? calm(raw, raw.map(() => 1), 3, 6 * DEG) : raw.map(() => 0);
      for (let i = 0; i < n; i++) E[s][i] = elbow(s, i, psi[s][i]);
    }
    // 4. lo que falte, en profundidad: la de delante se acerca; la que toca la cara no, y entonces retrocede la otra lo que la ropa permita
    const need: Record<Side, number[]> = { left: new Array(n).fill(0), right: new Array(n).fill(0) }; let miss = 0;
    for (let i = 0; i < n; i++) {
      if (!sign[i]) continue; const f: Side = sign[i] > 0 ? "left" : "right", k = clash(segs(f, i, E[f][i]), segs(other(f), i, E[other(f)][i]), F[i].hands > 0.5); if (k.worst < 0.001) continue;
      const g = (k.worst / k.lev) * (1 - F[i].hands); need[f][i] = Math.min(g, PLAN.most) * (1 - F[i][f].skin); miss = Math.max(miss, need[f][i]);
    }
    if (miss < 0.001) break;
    for (const s of SIDES) {
      const add = cushion(need[s], PLAN.ramp); if (!add.some((x) => x > 0)) continue;
      for (let i = 0; i < n; i++) {
        const S = F[i][s].S, w = W[s][i], full = (base[s].a + base[s].b) * 0.995, flat = Math.hypot(w.x - S.x, w.y - S.y), far = S.z + Math.sqrt(Math.max(0, full * full - flat * flat)), z = Math.min(w.z + add[i], F[i][s].W.z + PLAN.most, Math.max(far, w.z));
        extra[s][i] += z - w.z; w.z = z; E[s][i] = elbow(s, i, psi[s][i]);
      }
    }
  }
  const out = (s: Side): ArmPlan => ({ v: F.map((f, i) => { u.copy(W[s][i]).sub(f[s].S).normalize(); return dir(s, i, u, base[s].th[i] + psi[s][i], new THREE.Vector3()); }), dz: F.map((f, i) => f[s].dz0 + extra[s][i]) });
  return { plan: { left: out("left"), right: out("right") }, crossings: crossings.map(({ a, b, front, known }) => ({ a, b, front, known })) };
}
