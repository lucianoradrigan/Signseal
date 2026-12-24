/**
 * Ajusta la mano de un clip a lo que se ve en el video (T11, D-I8-28). La profundidad de los landmarks no es fiable y la mano de los avatares
 * tiene otras proporciones que la del contrato, así que copiar direcciones deja las yemas lejos de donde están en la imagen. Aquí se buscan, cuadro a
 * cuadro, la orientación de la muñeca y los ángulos de los dedos con que la mano DEL AVATAR cae sobre los puntos del video, dentro de los límites
 * anatómicos. La profundidad medida solo desempata. Devuelve los mismos landmarks con otra mano: ni el tiempo ni el lugar de la muñeca cambian,
 * y el solver de la app reconstruye la pose sin saber que hubo un ajuste.
 */
import { avatarHandPoints, BONE_INDEX as BI, BONES, fk, FINGER_LM, FINGERS, handRest, handWorldQ, restPose, type RigPose, rigMath, type SkinTracks, solveHand, type Side } from "@signseal/asl-core";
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

/**
 * pesos del ajuste; elegidos con las 60 palabras de desarrollo (D-I8-28, punto 3). `doblez`: cuánto se cierra cada dedo en total respecto a hoy, porque de
 * frente un puño y una mano abierta que apunta a la cámara se parecen; `choca`: dedos que se meten en otro o en la palma; `quieto`: cuánto más pesa
 * el cuadro vecino si la imagen casi no cambió, para que la mano no tiemble en una pausa; `toca`: yema del
 * pulgar contra la del dedo donde el video las muestra juntas (D-I8-30). `holgura`: cuánto pueden meterse dos pieles, en palmas;
 * `firme`: cuánto conserva sus ángulos de hoy un dedo que hoy está cerrado (de 0 con 130° de doblez total a todo con 180°). `cara`: donde una yema toca la cara, la
 * muñeca queda al menos `delante` palmas más cerca de la cámara que esa yema, como en una mano que apunta a la cara (T12)
 */
export const PESOS = { yema: 1.6, z: 0.12, giro: 0.12, angulo: 0.05, distal: 0.12, abre: 0.12, tiempo: 0.25, huber: 0.15, pulgar: 0.12, doblez: 0.2, choca: 3, quieto: 3, toca: 1, holgura: 0.02, firme: 0, cara: 0, delante: 0.75 };
/** segunda vuelta (D-I8-34), solo para las palabras rechazadas porque los dedos se atraviesan: chocar pesa más y las pieles quedan separadas en vez de tocarse */
export const AJUSTE_2 = { choca: 8, holgura: -0.02 };
/** tercera vuelta (D-I8-35), solo para las rechazadas a la vista porque un puño o un dedo cerrado se abría: los dedos que hoy están cerrados conservan sus ángulos */
export const AJUSTE_3 = { firme: 1 };
/** quinta vuelta (D-I8-37), para las que tocan la cara: la mano apunta a ella en vez de quedar plana a su lado */
export const AJUSTE_5 = { cara: 0.8, delante: 0.75 };
/** landmarks de las manos corridos en el plano de la imagen, cuadro por cuadro: `d[lado][t]`, en altos de imagen con Y hacia arriba. Los demás puntos no cambian */
export function correrManos(frames: Float32Array, aspect: number, d: Record<Side, (readonly [number, number] | null)[]>): Float32Array {
  const out = new Float32Array(frames), T = frames.length / (K * 4);
  for (const side of ["left", "right"] as Side[]) for (let t = 0; t < T; t++) { const v = d[side][t]; if (v) for (let j = 0; j < 21; j++) { const i = (t * K + HAND0[side] + j) * 4; out[i] += v[0] / aspect; out[i + 1] -= v[1]; } }
  return out;
}
/**
 * grados: [mínimo, máximo] de cada parámetro. Dedos: nudillo, apertura, falange media, distal. Pulgar: flexión, apertura, dos bisagras y giro del eje. El
 * nudillo no pasa de 78°: cerca de 90° el solver no puede leer la apertura del dedo y el redondeo del archivo lo hacía saltar 30° de un cuadro a otro
 */
const LIM_D = [[-20, 78], [-22, 22], [-3, 100], [-3, 80]], LIM_P = [[-40, 70], [-55, 55], [-15, 70], [-25, 85], [-70, 70]];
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

/** cuánto cuenta como cerrado, hoy, un dedo largo (0–1); −1: el pulgar, que se queda quieto si lo están los demás */
const cerrado = (a: number[], f: number): number => (f < 0 ? (cerrado(a, 0) + cerrado(a, 1) + cerrado(a, 2) + cerrado(a, 3)) / 4 : clamp((a[5 + f * 4] + a[7 + f * 4] + a[8 + f * 4] - 130 * DEG) / (50 * DEG), 0, 1));
interface Estado { R: Q; a: number[] }
/** la mano de un cuadro vecino y cuánto debe parecerse a ella */
type Vecino = Estado & { w: number };
/** una mano en un cuadro: puntos del video respecto a la muñeca, en palmas de quien seña */
interface Dato { q: V3[]; ini: Estado; /** dedo que toca la yema del pulgar en este cuadro: 1 índice, 2 medio */ toca?: number; /** yemas que tocan la cara (0 pulgar … 4 meñique) y cuánto (0–1) */ cara?: { dedos: number[]; w: number } }

/** radio de la piel de cada falange de los avatares, en palmas (medido en las dos mallas), y parejas de dedos que pueden chocar */
const RADIO = [[0.135, 0.107, 0.084], [0.111, 0.084, 0.075], [0.113, 0.092, 0.081], [0.11, 0.083, 0.073], [0.096, 0.073, 0.061]], PAREJAS = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [2, 3], [3, 4]], PALMA_HONDA = 0.2, YEMAS_JUNTAS = 0.12;
/** distancia entre los segmentos a→b y c→d (índices de tres números en P y Q) */
function entre(P: Float64Array, a: number, Q: Float64Array, c: number): number {
  const ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = Q[c + 3] - Q[c], vy = Q[c + 4] - Q[c + 1], vz = Q[c + 5] - Q[c + 2], wx = P[a] - Q[c], wy = P[a + 1] - Q[c + 1], wz = P[a + 2] - Q[c + 2];
  const A = ux * ux + uy * uy + uz * uz, B = ux * vx + uy * vy + uz * vz, C = vx * vx + vy * vy + vz * vz, D = ux * wx + uy * wy + uz * wz, E = vx * wx + vy * wy + vz * wz, den = A * C - B * B;
  let s = den > 1e-9 ? clamp((B * E - C * D) / den, 0, 1) : 0, t = C > 1e-12 ? (B * s + E) / C : 0; if (t < 0) { t = 0; s = clamp(-D / A, 0, 1); } else if (t > 1) { t = 1; s = clamp((B - D) / A, 0, 1); }
  return Math.hypot(wx + s * ux - t * vx, wy + s * uy - t * vy, wz + s * uz - t * vz);
}
/** articulaciones de un dedo en los ejes de la mano: base, dos nudillos y yema */
function dedoLocal(m: ManoAvatar, side: Side, a: ArrayLike<number>, f: number, o: Float64Array) {
  const e = EJES[side][f], i0 = f ? 5 + (f - 1) * 4 : 0, n0 = f * 12, ax = f ? e.ax : e.ax.map((v) => qrot(qaxis(e.r, a[4]), v) as V3);
  let W = qmul(qaxis(e.n, -a[i0 + 1]), qaxis(e.sd, a[i0])) as Q, q = m.base[f], d = qrot(W, e.r) as V3;
  for (let k = 0; k < 4; k++) { if (k) { if (k > 1) { W = qmul(W, qaxis(ax[k - 2], a[i0 + k])) as Q; d = qrot(W, e.rk[k - 2]) as V3; } const l = m.largo[f][k - 1]; q = [q[0] + d[0] * l, q[1] + d[1] * l, q[2] + d[2] * l]; } o[n0 + k * 3] = q[0]; o[n0 + k * 3 + 1] = q[1]; o[n0 + k * 3 + 2] = q[2]; }
}
const LOC = new Float64Array(60), UNO = new Float64Array(60);
/** residuos del ajuste. `solo`: −2, todos; −1, cambió solo la muñeca; 0–4, solo ese dedo. Los dos últimos usan la mano del último cálculo completo */
function residuos(m: ManoAvatar, side: Side, x: Estado, D: Dato, cerca: Vecino[], o: Float64Array, solo = -2): void {
  const P = PESOS, a = x.a, [qx, qy, qz, qw] = x.R, L = solo >= 0 ? UNO : LOC;
  if (solo === -2) for (let f = 0; f < 5; f++) dedoLocal(m, side, a, f, LOC); else if (solo >= 0) dedoLocal(m, side, a, solo, UNO);
  for (let f = solo >= 0 ? solo : 0; f < (solo >= 0 ? solo + 1 : 5); f++) for (let k = 0; k < 4; k++) {
    const i = f * 12 + k * 3, u = L[i], v = L[i + 1], z = L[i + 2], tx = 2 * (qy * z - qz * v), ty = 2 * (qz * u - qx * z), tz = 2 * (qx * v - qy * u), q = D.q[1 + f * 4 + k];
    const dx = u + qw * tx + qy * tz - qz * ty - q[0], dy = v + qw * ty + qz * tx - qx * tz - q[1], dz = z + qw * tz + qx * ty - qy * tx - q[2], w = k === 3 ? P.yema : 1, r = Math.hypot(dx, dy), h = w * (r > P.huber ? Math.sqrt(P.huber / r) : 1);
    o[i] = h * dx; o[i + 1] = h * dy; o[i + 2] = P.z * dz;
  }
  let n = 60;
  if (solo < 0) { const g = vec(qmul(x.R, qinv(D.ini.R)) as Q); for (const c of g) o[n++] = P.giro * c; } else n += 3;
  for (let i = 0; i < 21; i++) o[n++] = (P.angulo + P.firme * cerrado(D.ini.a, i < 5 ? -1 : (i - 5) >> 2)) * (a[i] - D.ini.a[i]);
  for (let f = 0; f < 4; f++) { const k = 5 + f * 4, b = D.ini.a; o[n++] = P.distal * (a[k + 3] - 0.6 * a[k + 2]); o[n++] = P.abre * a[k + 1]; o[n++] = P.doblez * (a[k] + a[k + 2] + a[k + 3] - b[k] - b[k + 2] - b[k + 3]); }
  o[n++] = P.pulgar * a[4];
  if (P.choca && solo !== -1) {
    for (const [f, g] of PAREJAS) {
      if (solo < 0 || f === solo || g === solo) {
        const A = f === solo ? UNO : LOC, B = g === solo ? UNO : LOC; let peor = 0;
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { if ((!i && !j) || (!f && !i && g === 1 && j <= 1)) continue; const s = RADIO[f][i] + RADIO[g][j] - P.holgura, d = entre(A, f * 12 + i * 3, B, g * 12 + j * 3); if (s - d > peor) peor = s - d; }
        o[n] = P.choca * peor;
      }
      n++;
    }
    // la yema, por delante de la palma cuando cae sobre ella (en los ejes de la mano: −Y sale de la palma y X va hacia los dedos)
    for (let f = 0; f < 5; f++, n++) if (solo < 0 || f === solo) { const i = f * 12 + 9, s = Math.abs(L[i]), z = Math.abs(L[i + 2]), dentro = clamp((1.1 - s) / 0.15, 0, 1) * clamp((s - 0.1) / 0.15, 0, 1) * clamp((0.55 - z) / 0.1, 0, 1); o[n] = P.choca * dentro * Math.max(0, PALMA_HONDA + L[i + 1]); }
  } else n += PAREJAS.length + 5;
  if (D.toca) { if (solo === -2 || solo === 0 || solo === D.toca) { const A = solo === 0 ? UNO : LOC, B = solo === D.toca ? UNO : LOC, i = 9, j = D.toca * 12 + 9; o[n] = P.toca * Math.max(0, Math.hypot(A[i] - B[j], A[i + 1] - B[j + 1], A[i + 2] - B[j + 2]) - YEMAS_JUNTAS); } } else o[n] = 0;
  n++;
  if (P.cara && D.cara) { let z = 0; for (const f of D.cara.dedos) { const A = f === solo ? UNO : LOC, i = f * 12 + 9, tx = 2 * (qy * A[i + 2] - qz * A[i + 1]), ty = 2 * (qz * A[i] - qx * A[i + 2]); z += A[i + 2] + qw * 2 * (qx * A[i + 1] - qy * A[i]) + qx * ty - qy * tx; } o[n] = P.cara * D.cara.w * Math.max(0, P.delante + z / D.cara.dedos.length); } else o[n] = 0;
  n++;
  for (const v of cerca) { if (solo < 0) for (const c of vec(qmul(x.R, qinv(v.R)) as Q)) o[n++] = v.w * c; else n += 3; for (let i = 0; i < 21; i++) o[n++] = v.w * (a[i] - v.a[i]); }
}
const cuantos = (cerca: Vecino[]) => 60 + 3 + 21 + 12 + 1 + PAREJAS.length + 5 + 2 + cerca.length * 24, suma2 = (o: Float64Array) => { let s = 0; for (const r of o) s += r * r; return s; };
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
function ajustar(m: ManoAvatar, side: Side, x0: Estado, D: Dato, cerca: Vecino[], vueltas = 12): { x: Estado; c: number } {
  const N = cuantos(cerca), H = 1e-4; let x = x0, r = new Float64Array(N), rh = new Float64Array(N), mu = 1e-3; residuos(m, side, x, D, cerca, r); let c = suma2(r);
  const mover = (y: Estado, d: ArrayLike<number>): Estado => ({ R: rigMath.qnorm(qmul(giro([d[0], d[1], d[2]]), y.R)) as Q, a: y.a.map((v, i) => clamp(v + d[i + 3], LIMS[i][0], LIMS[i][1])) });
  const J = Array.from({ length: NP }, () => new Float64Array(N)), d = new Float64Array(NP), A = new Float64Array(NP * NP), b = new Float64Array(NP);
  for (let it = 0; it < vueltas; it++) {
    for (let k = 0; k < NP; k++) {
      const s = k >= 3 && x.a[k - 3] + H > LIMS[k - 3][1] ? -H : H; rh.set(r);
      if (k < 3) { d.fill(0); d[k] = s; residuos(m, side, mover(x, d), D, cerca, rh, -1); } else { const a = x.a.slice(); a[k - 3] += s; residuos(m, side, { R: x.R, a }, D, cerca, rh, DEDO[k]); }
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

export interface Ajustado { frames: Float32Array; /** los mismos cuadros con solo una parte del ajuste (0: la mano de hoy; 1: `frames`) */ parcial: (parte: number) => Float32Array; /** contacto pulgar–dedo por cuadro (letras de `ClipData`) */ touch: { left: string; right: string }; /** cuadros ajustados de cada mano */ cuadros: Record<Side, number>; escala: number; /** fracción de dedos que quedan 60° o más abiertos que hoy */ abiertos: number }
/** `hombros` y `palma`: ancho de hombros y largo de palma de quien seña, en altos de imagen (los del banco, D-I8-10) */
export function ajustarManos(frames: Float32Array, aspect: number, palma: number, manos: Record<Side, ManoAvatar>, escala?: number, cara?: SkinTracks): Ajustado {
  const T = frames.length / (K * 4), out = new Float32Array(frames), pt = (t: number, k: number): V3 | null => { const i = (t * K + k) * 4; return frames[i] === frames[i] ? [(frames[i] - 0.5) * aspect, -(frames[i + 1] - 0.5), -frames[i + 2] * aspect] : null; };
  const mano = (t: number, side: Side): V3[] | null => { const p = Array.from({ length: 21 }, (_, j) => pt(t, HAND0[side] + j)); return p.every(Boolean) ? (p as V3[]) : null; };
  // largo de palma de la persona: el que se ve cuando la mano está de frente a la cámara, sin alejarse más de un 15 % del de su canal
  if (escala === undefined) { const l: number[] = []; for (const s of ["left", "right"] as Side[]) for (let t = 0; t < T; t++) { const p = mano(t, s); if (p) l.push(Math.hypot(p[9][0] - p[0][0], p[9][1] - p[0][1])); } escala = clamp(cuantil(l, 0.9) / palma, 0.85, 1.15); }
  let abre = 0, total = 0; const P = palma * escala, cuadros = { left: 0, right: 0 }, touch = { left: "", right: "" };
  /** escribe la mano `x` en el cuadro `t`, sin mover la muñeca */
  const poner = (o: Float32Array, side: Side, t: number, x: Estado) => salida(side, x).forEach((q, j) => { if (!j) return; const w = mano(t, side)![0], i = (t * K + HAND0[side] + j) * 4; o[i] = (w[0] + q[0] * P) / aspect + 0.5; o[i + 1] = -(w[1] + q[1] * P) + 0.5; o[i + 2] = -(w[2] + q[2] * P) / aspect; });
  const hecho: Partial<Record<Side, { D: (Dato | null)[]; X: (Estado | null)[] }>> = {};
  for (const side of ["left", "right"] as Side[]) {
    const m = manos[side], D: (Dato | null)[] = Array.from({ length: T }, (_, t) => {
      const p = mano(t, side); if (!p) return null;
      const pose = restPose(), R = handWorldQ(side, p) as Q; solveHand(pose, side, p, R);          // la pose de hoy, sin brazo: solo interesa la mano
      return { q: p.map((x) => scale(sub(x, p[0]), 1 / P) as V3), ini: { R, a: angulosDe(pose, side) }, ...(cara?.[side]?.[t] ? { cara: { dedos: cara[side][t].tips.map((j) => j / 4 - 1), w: cara[side][t].w } } : {}) };
    });
    // el punto de partida tiembla con los landmarks: se promedia con sus vecinos, sin cruzar un hueco
    for (let k = 0; k < 2; k++) { const I = D.map((d) => d?.ini); D.forEach((d, t) => { if (!d) return; const v = [I[t - 1], I[t + 1]].filter((x): x is Estado => !!x), y = d.ini; if (v.length === 2) d.ini = { R: rigMath.slerp(y.R, rigMath.slerp(v[0].R, v[1].R, 0.5), 0.5) as Q, a: y.a.map((x, i) => (2 * x + v[0].a[i] + v[1].a[i]) / 4) }; }); }
    const X: (Estado | null)[] = D.map(() => null), vecino = (t: number, u: number): Vecino[] => {
      const x = X[u], a = D[t]?.q, b = D[u]?.q; if (!x || !a || !b) return []; const d = cuantil(a.map((p, j) => Math.hypot(p[0] - b[j][0], p[1] - b[j][1])), 0.75);
      return [{ ...x, w: PESOS.tiempo * (1 + PESOS.quieto * Math.exp(-((d / 0.06) ** 2))) }];
    };
    for (let t = 0; t < T; t++) {
      const d = D[t]; if (!d) continue; const antes = X[t - 1], v = vecino(t, t - 1), c = [ajustar(m, side, d.ini, d, v)]; if (antes) c.push(ajustar(m, side, antes, d, v));
      X[t] = c.reduce((a, b) => (b.c < a.c ? b : a)).x;
    }
    const barrer = (k: number) => { for (let i = 0; i < T; i++) { const t = k ? i : T - 1 - i, d = D[t]; if (d) X[t] = ajustar(m, side, X[t]!, d, [...vecino(t, t - 1), ...vecino(t, t + 1)], 6).x; } };
    barrer(0); barrer(1);
    // el contacto se cierra aquí, a la distancia en que las pieles se tocan: el cierre del controlador las mete una en otra, así que el clip no lo pide
    const junto = contacto(X.map((x, t) => { if (!x) return null; const h = puntos(m, side, x), q = D[t]!.q; return [8, 12].map((j) => (Math.hypot(q[4][0] - q[j][0], q[4][1] - q[j][1]) <= TOCA.imagen ? dist(h[4], h[j]) : Infinity)); }));
    if (PESOS.toca && /[im]/.test(junto)) { D.forEach((d, t) => { if (d && junto[t] !== "-") d.toca = junto[t] === "i" ? 1 : 2; }); barrer(0); barrer(1); }
    touch[side] = PESOS.toca ? "-".repeat(T) : junto;
    hecho[side] = { D, X };
    for (let t = 0; t < T; t++) {
      const x = X[t]; if (!x) continue; cuadros[side]++;
      for (let k = 5; k < 21; k += 4) { const b = D[t]!.ini.a, c = (v: number[]) => v[k] + v[k + 2] + v[k + 3]; total++; if (c(b) - c(x.a) > 60 * DEG) abre++; }
      poner(out, side, t, x);
    }
  }
  const parcial = (parte: number) => {
    const o = new Float32Array(frames);
    for (const side of ["left", "right"] as Side[]) hecho[side]!.X.forEach((x, t) => { if (!x) return; const y = hecho[side]!.D[t]!.ini; poner(o, side, t, { R: rigMath.slerp(y.R, x.R, parte) as Q, a: y.a.map((v, i) => v + (x.a[i] - v) * parte) }); });
    return o;
  };
  return { frames: out, parcial, touch, cuadros, escala, abiertos: total ? abre / total : 0 };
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

/**
 * lo que MediaPipe supone (D-I8-44). `confianza`: por debajo, una muñeca del cuerpo sin mano detectada no se usa; `hueco`: salvo entre dos tramos con mano así de cercanos
 * (cuadros). `lejos` y `cerca`: con las dos manos detectadas, una es la otra repetida si está más lejos que eso de su muñeca y más cerca que eso de la otra (en largo más ancho de palma)
 */
const SUPUESTO = { confianza: 0.8, hueco: 15, lejos: 1, cerca: 0.6 };
/** decimotercera vuelta (D-I8-46): la muñeca está levantada si queda a menos de eso bajo los hombros (anchos de hombro); con esos cuadros o menos en todo el clip, la mano detectada es una falsa alarma */
export const SUELTO = { alto: 0.9, mano: 3 };
/** quita lo que MediaPipe solo supone: el brazo que el video no muestra queda colgando en vez de subir y bajar, y una mano detectada dos veces deja de contar como las dos */
export function sinSupuestas(F: Float32Array, aspect: number): { F: Float32Array; quitados: number; /** de ellos, los del brazo que se levanta sin que la mano se vea ni antes ni después */ sueltos: number } {
  const o = new Float32Array(F), T = F.length / (132 * 4); let quitados = 0, sueltos = 0;
  const ve = (t: number, k: number) => !Number.isNaN(o[(t * 132 + k) * 4]), d = (t: number, i: number, j: number) => Math.hypot((F[(t * 132 + i) * 4] - F[(t * 132 + j) * 4]) * aspect, F[(t * 132 + i) * 4 + 1] - F[(t * 132 + j) * 4 + 1]);
  for (let t = 0; t < T; t++) if (ve(t, 0) && ve(t, 21) && ve(t, 57) && ve(t, 58)) for (const [h0, suya, otra] of [[0, 57, 58], [21, 58, 57]] as const) {
    const p = d(t, h0, h0 + 9) + d(t, h0 + 5, h0 + 17); if (d(t, h0, suya) > SUPUESTO.lejos * p && d(t, h0, otra) < SUPUESTO.cerca * p) { o.fill(NaN, (t * 132 + h0) * 4, (t * 132 + h0 + 21) * 4); quitados++; break; }
  }
  // D-I8-46: la muñeca que tapa la otra mano sale con confianza alta aunque el brazo cuelgue; si no se ve la mano ni antes ni después, tampoco cuenta
  const aisla = () => { for (const [h0, pw] of [[0, 57], [21, 58]] as const) {
    const con = Array.from({ length: T }, (_, t) => t).filter((t) => ve(t, h0)), quita: number[] = []; if (con.length && con.length <= SUELTO.mano && T > 10 * con.length) quita.push(...con); const mano = (t: number) => ve(t, h0) && !quita.includes(t);
    const alta = (t: number) => { const y = (k: number) => F[(t * 132 + k) * 4 + 1]; return (y(pw) - (y(53) + y(54)) / 2) / d(t, 53, 54) < SUELTO.alto; }, solos: number[] = [];
    for (let t = 0; t < T; t++) {
      if (mano(t) || !ve(t, pw)) continue;
      let b = t; while (b < T && !mano(b) && ve(b, pw)) b++;
      let i = t, k = b; while (i > 0 && !mano(i - 1)) i--; while (k < T && !mano(k)) k++;
      const toca = (t > 0 && mano(t - 1)) || (b < T && mano(b)), corto = i > 0 && k < T && k - i <= SUPUESTO.hueco;
      if (!toca && !corto && Array.from({ length: b - t }, (_, j) => t + j).some(alta)) for (let u = t; u < b; u++) solos.push(u);
      t = b;
    }
    if (!solos.length) continue;
    for (const u of quita) o.fill(NaN, (u * 132 + h0) * 4, (u * 132 + h0 + 21) * 4); for (const u of solos) o.fill(NaN, (u * 132 + pw) * 4, (u * 132 + pw) * 4 + 4);
    sueltos += solos.length; quitados += solos.length;
  } };
  aisla();
  for (const [h0, pw] of [[0, 57], [21, 58]] as const) for (let t = 0; t < T; t++) {
    if (ve(t, h0)) continue;
    let b = t; while (b < T && !ve(b, h0)) b++;
    if (!(t > 0 && b < T && b - t <= SUPUESTO.hueco)) for (let u = t; u < b; u++) { const i = (u * 132 + pw) * 4; if (F[i] === F[i] && F[i + 3] < SUPUESTO.confianza) { o.fill(NaN, i, i + 4); quitados++; } }
    t = b;
  }
  aisla();
  return { F: o, quitados, sueltos };
}
