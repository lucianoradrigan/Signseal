/**
 * Ajusta la mano de un clip a lo que se ve en el video (T11, D-I8-28). La profundidad de los landmarks no es fiable y la mano de los avatares
 * tiene otras proporciones que la del contrato, así que copiar direcciones deja las yemas lejos de donde están en la imagen. Aquí se buscan, cuadro a
 * cuadro, la orientación de la muñeca y los ángulos de los dedos con que la mano DEL AVATAR cae sobre los puntos del video, dentro de los límites
 * anatómicos. La profundidad medida solo desempata. Devuelve los mismos landmarks con otra mano: ni el tiempo ni el lugar de la muñeca cambian,
 * y el solver de la app reconstruye la pose sin saber que hubo un ajuste.
 */
import { avatarHandPoints, BONE_INDEX as BI, BONES, fk, FINGER_LM, FINGERS, handRest, handWorldQ, restPose, type RigPose, rigMath, solveHand, type Side } from "@signseal/asl-core";
import { cuantil, dist, type P3 } from "./geom";

const { add, clamp, cross, DEG, dot, len, norm, qangle, qaxis, qinv, qmul, qrot, scale, sub } = rigMath;
type V3 = P3; type Q = [number, number, number, number];
const K = 132, HAND0: Record<Side, number> = { left: 0, right: 21 };

/** mano del avatar en reposo, en largos de palma y en los ejes del hueso de la mano: bases de los dedos y largo de cada falange */
export interface ManoAvatar { base: V3[]; largo: number[][] }
export function manoAvatar(H: P3[]): ManoAvatar {
  const L = dist(H[0], H[9]);
  return { base: FINGERS.map((f) => scale(sub(H[FINGER_LM[f]], H[0]), 1 / L) as V3), largo: FINGERS.map((f) => [0, 1, 2].map((k) => dist(H[FINGER_LM[f] + k], H[FINGER_LM[f] + k + 1]) / L)) };
}

/** pesos del ajuste; elegidos con las 60 palabras de desarrollo (D-I8-28, punto 3) */
export const PESOS = { yema: 1.6, z: 0.12, giro: 0.12, angulo: 0.05, distal: 0.12, abre: 0.12, tiempo: 0.25, huber: 0.15, pulgar: 0.12 };
/** grados: [mínimo, máximo] de cada parámetro. Dedos: nudillo, apertura, falange media, distal. Pulgar: flexión, apertura, dos bisagras y giro del eje */
const LIM_D = [[-20, 90], [-22, 22], [-3, 100], [-3, 80]], LIM_P = [[-40, 70], [-55, 55], [-15, 70], [-25, 85], [-70, 70]];
const LIMS = [...LIM_P, ...LIM_D, ...LIM_D, ...LIM_D, ...LIM_D].map(([a, b]) => [a * DEG, b * DEG]), NP = 3 + LIMS.length;

// ejes de cada hueso en reposo, los mismos de `solveFinger`
interface Eje { r: V3; n: V3; sd: V3; rk: V3[]; ax: V3[] }
const EJES: Record<Side, Eje[]> = Object.fromEntries((["left", "right"] as Side[]).map((s) => [s, FINGERS.map((f) => {
  const segs = f === "Thumb" ? ["Metacarpal", "Proximal", "Distal"] : ["Proximal", "Intermediate", "Distal"], sx = s === "left" ? 1 : -1;
  const r = norm(BONES[BI[`${s}${f}${segs[0]}`] + 1].offset); let n: V3 = f === "Thumb" ? norm([-0.35 * sx, -1, -0.6]) : [0, -1, 0]; const sd = norm(cross(r, n)); n = cross(sd, r);
  const rk = [1, 2].map((k) => norm(BONES[BI[`${s}${f}${segs[k]}`] + 1].offset));
  return { r, n, sd, rk, ax: rk.map((x) => norm(cross(x, n))) };
})])) as Record<Side, Eje[]>;

/** direcciones de las tres falanges de los cinco dedos (ejes del avatar) con la mano girada `R` y los ángulos `a` */
function direcciones(side: Side, R: Q, a: ArrayLike<number>): V3[][] {
  return EJES[side].map((e, f) => {
    const o = f ? 5 + (f - 1) * 4 : 0, [fl, ab, h1, h2] = f ? [a[o], a[o + 1], a[o + 2], a[o + 3]] : [a[0], a[1], a[2], a[3]];
    let W = qmul(R, qmul(qaxis(e.n, -ab), qaxis(e.sd, fl))) as Q; const d = [qrot(W, e.r) as V3], ax = f ? e.ax : e.ax.map((x) => qrot(qaxis(e.r, a[4]), x) as V3);
    for (const [k, h] of [h1, h2].entries()) { W = qmul(W, qaxis(ax[k], h)) as Q; d.push(qrot(W, e.rk[k]) as V3); }
    return d;
  });
}
const giro = (v: ArrayLike<number>): Q => { const l = Math.hypot(v[0], v[1], v[2]); return l < 1e-12 ? [0, 0, 0, 1] : qaxis([v[0], v[1], v[2]], l) as Q; };
/** vector de rotación de `q` (por el camino corto) */
const vec = (q: Q): V3 => { const s = q[3] < 0 ? -1 : 1, l = Math.hypot(q[0], q[1], q[2]), g = 2 * Math.atan2(l, Math.abs(q[3])); return l < 1e-9 ? [0, 0, 0] : [q[0] * s * g / l, q[1] * s * g / l, q[2] * s * g / l]; };

/** ángulos de los dedos de una pose del contrato (la mano, en sus propios ejes) */
function angulosDe(p: RigPose, side: Side): number[] {
  const F = fk(p), W0 = F.wq[BI[`${side}Hand`]], H = avatarHandPoints(p, side) as V3[], out: number[] = [];
  FINGERS.forEach((f, i) => {
    const e = EJES[side][i], b = FINGER_LM[f], d = [0, 1, 2].map((k) => norm(sub(H[b + k + 1], H[b + k])) as V3), t = qrot(qinv(W0), d[0]) as V3;
    const fl = Math.atan2(dot(t, e.n), Math.hypot(dot(t, e.r), dot(t, e.sd))), ab = Math.atan2(dot(t, e.sd), Math.abs(dot(t, e.r)));
    let W = qmul(W0, qmul(qaxis(e.n, -ab), qaxis(e.sd, fl))) as Q; const h: number[] = [];
    for (const k of [0, 1]) { const ax = qrot(W, e.ax[k]) as V3, pv = qrot(W, e.rk[k]) as V3, dp = sub(d[k + 1], scale(ax, dot(d[k + 1], ax))) as V3, g = Math.atan2(dot(cross(pv, dp) as V3, ax), dot(pv, dp)); h.push(g); W = qmul(W, qaxis(e.ax[k], g)) as Q; }
    out.push(fl, ab, ...h, ...(i ? [] : [0]));
  });
  return out.map((x, i) => clamp(x, LIMS[i][0], LIMS[i][1]));
}

interface Estado { R: Q; a: number[] }
/** una mano en un cuadro: puntos del video respecto a la muñeca, en palmas de quien seña */
interface Dato { q: V3[]; ini: Estado }

/** los 21 puntos de la mano y, de cada dedo, dónde empiezan sus residuos; `solo`: recalcula únicamente ese dedo */
function residuos(m: ManoAvatar, side: Side, x: Estado, D: Dato, cerca: Estado[], o: Float64Array, solo = -2): void {
  const P = PESOS, E = EJES[side], a = x.a;
  for (let f = 0; f < 5; f++) {
    if (solo >= -1 && f !== solo) continue;
    const e = E[f], i0 = f ? 5 + (f - 1) * 4 : 0, ax = f ? e.ax : e.ax.map((v) => qrot(qaxis(e.r, a[4]), v) as V3);
    let W = qmul(x.R, qmul(qaxis(e.n, -a[i0 + 1]), qaxis(e.sd, a[i0]))) as Q, q = qrot(x.R, m.base[f]) as V3, d = qrot(W, e.r) as V3;
    for (let k = 0; k < 4; k++) {
      if (k) { if (k > 1) { W = qmul(W, qaxis(ax[k - 2], a[i0 + k])) as Q; d = qrot(W, e.rk[k - 2]) as V3; } const l = m.largo[f][k - 1]; q = [q[0] + d[0] * l, q[1] + d[1] * l, q[2] + d[2] * l]; }
      const v = D.q[1 + f * 4 + k], w = k === 3 ? P.yema : 1, dx = q[0] - v[0], dy = q[1] - v[1], r = Math.hypot(dx, dy), h = w * (r > P.huber ? Math.sqrt(P.huber / r) : 1), n = (f * 4 + k) * 3;
      o[n] = h * dx; o[n + 1] = h * dy; o[n + 2] = P.z * (q[2] - v[2]);
    }
  }
  let n = 60;
  const g = vec(qmul(x.R, qinv(D.ini.R)) as Q); for (const c of g) o[n++] = P.giro * c;
  for (let i = 0; i < 21; i++) o[n++] = P.angulo * (a[i] - D.ini.a[i]);
  for (let f = 0; f < 4; f++) { const k = 5 + f * 4; o[n++] = P.distal * (a[k + 3] - 0.6 * a[k + 2]); o[n++] = P.abre * a[k + 1]; }
  o[n++] = P.pulgar * a[4];
  for (const v of cerca) { for (const c of vec(qmul(x.R, qinv(v.R)) as Q)) o[n++] = P.tiempo * c; for (let i = 0; i < 21; i++) o[n++] = P.tiempo * (a[i] - v.a[i]); }
}
const cuantos = (cerca: Estado[]) => 60 + 3 + 21 + 8 + 1 + cerca.length * 24, suma2 = (o: Float64Array) => { let s = 0; for (const r of o) s += r * r; return s; };
/** dedo al que pertenece cada parámetro; −1: la muñeca, que los mueve a todos */
const DEDO = Array.from({ length: NP }, (_, k) => (k < 3 ? -2 : k < 8 ? 0 : 1 + ((k - 8) >> 2)));
function resolver(A: Float64Array, b: Float64Array, n: number): Float64Array {
  const L = A.slice(), y = b.slice();
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = L[i * n + j]; for (let k = 0; k < j; k++) s -= L[i * n + k] * L[j * n + k]; L[i * n + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j * n + j]; }
  for (let i = 0; i < n; i++) { let s = y[i]; for (let k = 0; k < i; k++) s -= L[i * n + k] * y[k]; y[i] = s / L[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k * n + i] * y[k]; y[i] = s / L[i * n + i]; }
  return y;
}
/** Levenberg–Marquardt con derivadas numéricas y ángulos dentro de sus límites */
function ajustar(m: ManoAvatar, side: Side, x0: Estado, D: Dato, cerca: Estado[], vueltas = 12): { x: Estado; c: number } {
  const N = cuantos(cerca), H = 1e-4; let x = x0, r = new Float64Array(N), rh = new Float64Array(N), mu = 1e-3; residuos(m, side, x, D, cerca, r); let c = suma2(r);
  const mover = (y: Estado, d: ArrayLike<number>): Estado => ({ R: rigMath.qnorm(qmul(giro([d[0], d[1], d[2]]), y.R)) as Q, a: y.a.map((v, i) => clamp(v + d[i + 3], LIMS[i][0], LIMS[i][1])) });
  const J = Array.from({ length: NP }, () => new Float64Array(N)), d = new Float64Array(NP), A = new Float64Array(NP * NP), b = new Float64Array(NP);
  for (let it = 0; it < vueltas; it++) {
    for (let k = 0; k < NP; k++) {
      const s = k >= 3 && x.a[k - 3] + H > LIMS[k - 3][1] ? -H : H; rh.set(r);
      if (k < 3) { d.fill(0); d[k] = s; residuos(m, side, mover(x, d), D, cerca, rh); } else { const a = x.a.slice(); a[k - 3] += s; residuos(m, side, { R: x.R, a }, D, cerca, rh, DEDO[k]); }
      const j = J[k]; for (let q = 0; q < N; q++) j[q] = (rh[q] - r[q]) / s;
    }
    for (let i = 0; i < NP; i++) { const Ji = J[i]; for (let j = 0; j <= i; j++) { const Jj = J[j]; let s = 0; for (let q = 0; q < N; q++) s += Ji[q] * Jj[q]; A[i * NP + j] = A[j * NP + i] = s; } let s = 0; for (let q = 0; q < N; q++) s += Ji[q] * r[q]; b[i] = -s; }
    let mejora = false;
    for (let k = 0; k < 6 && !mejora; k++) {
      const M = A.slice(); for (let i = 0; i < NP; i++) M[i * NP + i] += mu * (1 + A[i * NP + i]);
      const y = mover(x, resolver(M, b, NP)); residuos(m, side, y, D, cerca, rh); const cy = suma2(rh);
      if (cy < c) { mejora = true; const poco = c - cy < 1e-4 * c; x = y; c = cy; [r, rh] = [rh, r]; mu = Math.max(1e-6, mu / 4); if (poco) return { x, c }; } else mu *= 6;
    }
    if (!mejora) break;
  }
  return { x, c };
}

/** los 21 puntos de la mano del avatar, en palmas y respecto a la muñeca */
function puntos(m: ManoAvatar, side: Side, x: Estado): V3[] {
  const d = direcciones(side, x.R, x.a), p: V3[] = [[0, 0, 0]];
  m.base.forEach((b, f) => { let q = qrot(x.R, b) as V3; p.push(q); for (let k = 0; k < 3; k++) { q = add(q, scale(d[f][k], m.largo[f][k])) as V3; p.push(q); } });
  return p;
}
/** cuándo se da por cierto un contacto pulgar–yema, en palmas: juntas en la imagen y cerca también en la mano ajustada, 3 cuadros seguidos o más */
export const TOCA = { imagen: 0.22, mano: 0.45, cuadros: 3 };
function contacto(D: (number[] | null)[]): string {
  const s = D.map((d) => (!d || Math.min(...d) > TOCA.mano ? "-" : d[0] <= d[1] ? "i" : "m"));
  for (let a = 0; a < s.length; ) { let b = a; while (b < s.length && (s[b] !== "-") === (s[a] !== "-")) b++; if (s[a] !== "-" && b - a < TOCA.cuadros) s.fill("-", a, b); a = b; }
  return s.join("");
}

export interface Ajustado { frames: Float32Array; /** contacto pulgar–dedo por cuadro (letras de `ClipData`) */ touch: { left: string; right: string }; /** cuadros ajustados de cada mano */ cuadros: Record<Side, number>; escala: number }
/** `hombros` y `palma`: ancho de hombros y largo de palma de quien seña, en altos de imagen (los del banco, D-I8-10) */
export function ajustarManos(frames: Float32Array, aspect: number, palma: number, manos: Record<Side, ManoAvatar>, escala?: number): Ajustado {
  const T = frames.length / (K * 4), out = new Float32Array(frames), pt = (t: number, k: number): V3 | null => { const i = (t * K + k) * 4; return frames[i] === frames[i] ? [(frames[i] - 0.5) * aspect, -(frames[i + 1] - 0.5), -frames[i + 2] * aspect] : null; };
  const mano = (t: number, side: Side): V3[] | null => { const p = Array.from({ length: 21 }, (_, j) => pt(t, HAND0[side] + j)); return p.every(Boolean) ? (p as V3[]) : null; };
  // largo de palma de la persona: el que se ve cuando la mano está de frente a la cámara, sin alejarse más de un 15 % del de su canal
  if (escala === undefined) { const l: number[] = []; for (const s of ["left", "right"] as Side[]) for (let t = 0; t < T; t++) { const p = mano(t, s); if (p) l.push(Math.hypot(p[9][0] - p[0][0], p[9][1] - p[0][1])); } escala = clamp(cuantil(l, 0.9) / palma, 0.85, 1.15); }
  const P = palma * escala, cuadros = { left: 0, right: 0 }, touch = { left: "", right: "" };
  for (const side of ["left", "right"] as Side[]) {
    const m = manos[side], D: (Dato | null)[] = Array.from({ length: T }, (_, t) => {
      const p = mano(t, side); if (!p) return null;
      const pose = restPose(), R = handWorldQ(side, p) as Q; solveHand(pose, side, p, R);          // la pose de hoy, sin brazo: solo interesa la mano
      return { q: p.map((x) => scale(sub(x, p[0]), 1 / P) as V3), ini: { R, a: angulosDe(pose, side) } };
    });
    const X: (Estado | null)[] = D.map(() => null);
    for (let t = 0; t < T; t++) {
      const d = D[t]; if (!d) continue; const antes = X[t - 1], v = antes ? [antes] : [], c = [ajustar(m, side, d.ini, d, v)]; if (antes) c.push(ajustar(m, side, antes, d, v));
      X[t] = c.reduce((a, b) => (b.c < a.c ? b : a)).x;
    }
    for (let k = 0; k < 2; k++) for (let i = 0; i < T; i++) { const t = k ? i : T - 1 - i, d = D[t]; if (d) X[t] = ajustar(m, side, X[t]!, d, [X[t - 1], X[t + 1]].filter((x): x is Estado => !!x), 6).x; }
    touch[side] = contacto(X.map((x, t) => { if (!x) return null; const h = puntos(m, side, x), q = D[t]!.q; return [8, 12].map((j) => (Math.hypot(q[4][0] - q[j][0], q[4][1] - q[j][1]) <= TOCA.imagen ? dist(h[4], h[j]) : Infinity)); }));
    for (let t = 0; t < T; t++) {
      const x = X[t]; if (!x) continue; cuadros[side]++;
      const p = salida(side, x), w = mano(t, side)![0];
      p.forEach((q, j) => { if (!j) return; const i = (t * K + HAND0[side] + j) * 4; out[i] = (w[0] + q[0] * P) / aspect + 0.5; out[i + 1] = -(w[1] + q[1] * P) + 0.5; out[i + 2] = -(w[2] + q[2] * P) / aspect; });
    }
  }
  return { frames: out, touch, cuadros, escala };
}

/** la mano en las proporciones del contrato, que es lo que lee el solver. El eje del pulgar lo mezcla con el suyo: se corrige hasta que devuelva las direcciones pedidas */
function salida(side: Side, x: Estado): V3[] {
  const rest = handRest(side) as V3[], L = len(rest[9]), quiero = direcciones(side, x.R, x.a), pido = quiero.map((d) => d.map((v) => [...v] as V3));
  const armar = () => { const p: V3[] = [[0, 0, 0]]; FINGERS.forEach((f, i) => { const b = FINGER_LM[f]; let q = scale(qrot(x.R, rest[b]), 1 / L) as V3; p.push(q); for (let k = 0; k < 3; k++) { q = add(q, scale(pido[i][k], dist(rest[b + k], rest[b + k + 1]) / L)) as V3; p.push(q); } }); return p; };
  for (let it = 0; it < 6; it++) {
    const pose = restPose(); solveHand(pose, side, armar(), x.R); const H = avatarHandPoints(pose, side) as V3[];
    for (let k = 0; k < 3; k++) { const hay = norm(qrot(x.R, sub(H[k + 2], H[k + 1]))) as V3; pido[0][k] = norm(add(pido[0][k], sub(quiero[0][k], hay))) as V3; }
  }
  return armar();
}
/** ángulo (grados) entre la palma que pide el ajuste y la de hoy: para las pruebas */
export const entrePalmas = (side: Side, a: V3[], b: V3[]) => qangle(qmul(handWorldQ(side, a), qinv(handWorldQ(side, b))) as Q) / DEG;
