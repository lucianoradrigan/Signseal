/**
 * Mangas que ceden donde chocan (D-I8-86). Solo con los GLB que llevan `signseal_mangas` (los `_r4`, sin activar).
 *
 * Con los brazos ya en su sitio, cada punto de una manga se compara con los dos brazos: su distancia a cada eje, dividida por el grosor de ese brazo. Si está más cerca del otro que del suyo,
 * vuelve hacia su propio eje hasta la superficie en que las dos cuentas se igualan. Como las dos mangas usan la misma superficie, cada una queda en su lado y no se cruzan. La mano no cede: ahí
 * se hunde solo la tela. No mueve huesos, así que la seña es la misma.
 */
import * as THREE from "three";

type Side = "left" | "right";
/** `air`: hueco entre las dos telas (m); `hand`: el que queda con la piel; `thin`: lo más que se aplasta, en partes de su grosor; `cuff`: lo mismo junto a la muñeca, que no cede; `soft`: en cuántos metros recupera la tela su forma alrededor del golpe; `edge`: y junto a lo que no cede; `reach`: a qué distancia de los ejes se empieza a mirar (m) */
export const SQUASH = { air: 0.0015, hand: 0.002, thin: 0.3, cuff: 0.5, soft: 0.045, edge: 0.025, reach: 0.17 } as const;
/** lo que cambia en los `_r4b` (D-I8-87): `lean`, cuánto más cede la manga que va detrás; `deep`, con cuántos metros de diferencia entre los dos ejes ya va claramente detrás; `bite`, lo más que una mano hunde la tela, en partes de su distancia al eje; si la mano pasa por detrás de la manga, nada: la manga la tapa */
export const GENTLE = { lean: 0.35, deep: 0.03, bite: 0.42 } as const;
/** un tramo con radio distinto en cada punta */
export interface Limb { a: THREE.Vector3; b: THREE.Vector3; ra: number; rb: number }
const near = { u: 0, d: 0 };
/** lugar del tramo más cercano a un punto (0 a 1) y su distancia */
function closest(l: Limb, x: number, y: number, z: number) {
  const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, dz = l.b.z - l.a.z, u = Math.min(1, Math.max(0, ((x - l.a.x) * dx + (y - l.a.y) * dy + (z - l.a.z) * dz) / Math.max(1e-9, dx * dx + dy * dy + dz * dz)));
  near.u = u; near.d = Math.hypot(x - l.a.x - u * dx, y - l.a.y - u * dy, z - l.a.z - u * dz); return near;
}
/** distancia a un brazo en grosores: 1 es su superficie */
export function ratio(arm: Limb[], x: number, y: number, z: number) {
  let m = Infinity; for (const l of arm) { const { u, d } = closest(l, x, y, z); m = Math.min(m, d / (l.ra + (l.rb - l.ra) * u)); } return m;
}
/**
 * Hasta dónde llega la piel de la otra mano alrededor de un brazo: por tramo (brazo y antebrazo), a cada altura y en cada dirección, el punto más cercano al eje. La tela se queda por debajo.
 * Solo cuenta el lado por el que llega la mano: si la atraviesa entera, la espalda del brazo no se toca
 */
const NU = 48, NA = 48, TAU = 2 * Math.PI;
export class Skin {
  readonly r = new Float32Array(2 * NU * NA); any = false; /** 0 a 1, por tramo: la mano pasa por detrás de la manga, vista desde la cámara */ readonly behind = [0, 0]; private e = [0, 1].map(() => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]); private len = [1, 1]; private arm: Limb[] = []; private w = new THREE.Vector3();
  reset(arm: Limb[]) { this.arm = arm; this.any = false; this.r.fill(Infinity); arm.forEach((l, k) => { const [x, y, z] = this.e[k]; z.subVectors(l.b, l.a); this.len[k] = Math.max(1e-6, z.length()); z.normalize(); x.set(0, 0, 1).addScaledVector(z, -z.z); if (x.lengthSq() < 1e-4) x.set(1, 0, 0).addScaledVector(z, -z.x); x.normalize(); y.crossVectors(z, x); }); }
  /** altura (0 a 1), ángulo y distancia de un punto respecto de un tramo */
  private polar(k: number, p: THREE.Vector3) { const w = this.w.subVectors(p, this.arm[k].a), [x, y, z] = this.e[k], c = w.dot(x), d = w.dot(y); return [w.dot(z) / this.len[k], Math.atan2(d, c), Math.hypot(c, d)]; }
  /** los puntos de la mano; `mid`, su centro */
  add(pts: Float32Array, count: number, mid: THREE.Vector3) {
    const p = new THREE.Vector3(); for (let k = 0; k < this.arm.length; k++) {
      const [mu, am] = this.polar(k, mid), l = this.arm[k], az = l.a.z + (l.b.z - l.a.z) * Math.min(1, Math.max(0, mu)); this.behind[k] = Math.min(1, Math.max(0, (az - mid.z - 0.05) / GENTLE.deep)); const L = this.len[k], du = 0.005 / L;
      for (let i = 0; i < count; i++) {
        const [u, g, r] = this.polar(k, p.fromArray(pts, 3 * i)); if (u < -0.05 || u > 1.05 || r > 0.075 || Math.cos(g - am) < 0) continue; this.any = true;
        const da = Math.min(0.6, 0.005 / Math.max(r, 0.006)), u0 = Math.max(0, Math.floor((u - du) * NU)), u1 = Math.min(NU - 1, Math.floor((u + du) * NU)), a0 = Math.floor(((g - da) / TAU) * NA), a1 = Math.floor(((g + da) / TAU) * NA);
        for (let a = a0; a <= a1; a++) { const q = ((a % NA) + NA) % NA; for (let b = u0; b <= u1; b++) { const o = (k * NU + b) * NA + q; if (r < this.r[o]) this.r[o] = r; } }
      }
    }
  }
  /** lo más que puede separarse del eje del tramo `k` un punto de la tela */
  limit(k: number, p: THREE.Vector3) { const [u, g] = this.polar(k, p), b = Math.floor(u * NU), a = ((Math.floor((g / TAU) * NA) % NA) + NA) % NA; return b < 0 || b >= NU ? Infinity : this.r[(k * NU + b) * NA + a]; }
}
/** cuánto de su distancia al eje puede conservar un punto de la manga `own` sin entrar en el otro brazo: 1, toda; nunca menos de `thin` de su grosor. `foot` recibe el punto de su eje */
export function keeps(p: THREE.Vector3, own: Limb[], other: Limb[], skin: Skin, foot: THREE.Vector3, wrist: number = SQUASH.cuff, fore?: number, gentle = false): number {
  let n = 0, u = 0, best = Infinity; for (let k = 0; k < own.length; k++) { const c = closest(own[k], p.x, p.y, p.z); if (fore === undefined ? c.d < best : k === (fore > 0.5 ? 1 : 0)) { best = c.d; n = k; u = c.u; } } const l = own[n]; foot.lerpVectors(l.a, l.b, u);
  // en el codo, entre los dos ejes, poco a poco: con el brazo muy doblado, dos puntos vecinos no pueden ceder hacia lados opuestos
  if (fore !== undefined && fore > 0.02 && fore < 0.98) { const o = own[1 - n], c = closest(o, p.x, p.y, p.z), w = n ? 1 - fore : fore; foot.x += (o.a.x + (o.b.x - o.a.x) * c.u - foot.x) * w; foot.y += (o.a.y + (o.b.y - o.a.y) * c.u - foot.y) * w; foot.z += (o.a.z + (o.b.z - o.a.z) * c.u - foot.z) * w; best = p.distanceTo(foot); }
  // lo que queda lejos de su eje ya es hombro, no manga
  const loose = Math.min(1, Math.max(0, (best - 0.065) / 0.045)); if (loose >= 1) return 1;
  const dx = p.x - foot.x, dy = p.y - foot.y, dz = p.z - foot.z, e = n === own.length - 1 ? Math.min(1, Math.max(0, (u - 0.84) / 0.13)) : 0, floor = Math.min(1, Math.max((SQUASH.thin * (l.ra + (l.rb - l.ra) * u)) / Math.max(1e-6, best), wrist * e * e * (3 - 2 * e))); let out = 1;
  // el otro brazo: la superficie en que las dos distancias, cada una en su grosor, se igualan
  // la cámara está hacia +z: cede más la tela del brazo que pasa por detrás, que es la que no se ve
  let lean = 1; if (gentle) { let m = Infinity, z = 0; for (const o of other) { const c = closest(o, foot.x, foot.y, foot.z); if (c.d < m) { m = c.d; z = o.a.z + (o.b.z - o.a.z) * c.u; } } lean = 1 + GENTLE.lean * Math.min(1, Math.max(-1, (foot.z - z) / GENTLE.deep)); }
  const arm = (t: number) => { const x = foot.x + dx * t, y = foot.y + dy * t, z = foot.z + dz * t; return ratio(own, x, y, z) > ratio(other, x, y, z) * lean - SQUASH.air / other[0].ra; };
  if (ratio(other, p.x, p.y, p.z) < (gentle ? 1.7 : 1.25) && arm(1)) { let lo = floor, hi = 1; if (!arm(lo)) for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (arm(m)) hi = m; else lo = m; } out = lo; }
  if (skin.any) out = Math.min(out, Math.max(gentle ? Math.max(floor, GENTLE.bite + (1 - GENTLE.bite) * skin.behind[n]) : floor, (skin.limit(n, p) - SQUASH.hand) / Math.max(1e-6, best)));
  return Math.max(out, loose);
}

/** por dónde sale de la tela la recta que va del eje (`foot`) hacia `p`: el triángulo más lejano del eje, entre `from` y `to` metros; -1 si no hay */
export function cover(foot: THREE.Vector3, p: THREE.Vector3, pos: ArrayLike<number>, tris: ArrayLike<number>, from: number, to: number): { t: number; r: number } {
  const d = p.clone().sub(foot).normalize(), o = { t: -1, r: from }, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), h = new THREE.Vector3(), q = new THREE.Vector3();
  for (let k = 0; k < tris.length; k += 3) {
    a.fromArray(pos, 3 * tris[k]); b.fromArray(pos, 3 * tris[k + 1]).sub(a); c.fromArray(pos, 3 * tris[k + 2]).sub(a); h.crossVectors(d, c); const det = b.dot(h); if (Math.abs(det) < 1e-12) continue;
    a.subVectors(foot, a); const u = a.dot(h) / det; if (u < -1e-4 || u > 1.0001) continue; q.crossVectors(a, b); const v = d.dot(q) / det; if (v < -1e-4 || u + v > 1.0001) continue; const r = c.dot(q) / det; if (r > o.r && r < to) { o.r = r; o.t = k; }
  }
  return o;
}

type Hands = Record<Side, THREE.SkinnedMesh | undefined>;
type Bone = (n: string) => THREE.Object3D | undefined;
export interface Squash { /** la tela como está sin ceder */ rest: () => number; /** devuelve cuántos puntos de las mangas cedieron */ update: () => number }
/** deja lista la malla `sleeves`; lo que devuelve se llama en cada cuadro, con los huesos ya en su sitio */
export function createSquash(sleeves: THREE.SkinnedMesh, body: THREE.SkinnedMesh | undefined, hands: Hands, bone: Bone, gentle = false): Squash { const g = squashSteps(sleeves, body, hands, bone, gentle); for (;;) { const r = g.next(); if (r.done) return r.value; } }
/** lo mismo en pasos cortos (D-I8-93): de un golpe paraba la página hasta 1 s en un equipo lento. Todos los pasos necesitan los huesos como estaban en el primero */
export function squashSteps(sleeves: THREE.SkinnedMesh, body: THREE.SkinnedMesh | undefined, hands: Hands, bone: Bone, gentle = false): Generator<void, Squash, void> {
  // geometría propia: dos avatares de la misma página no comparten la deformación
  for (const m of new Set([sleeves, body, hands.left, hands.right])) if (m) m.geometry = m.geometry.clone();
  return prepare(sleeves, body, hands, bone, gentle);
}
/** puntos de la malla por paso */
const BLOCK = 128;
function* prepare(sleeves: THREE.SkinnedMesh, body: THREE.SkinnedMesh | undefined, hands: Hands, bone: Bone, gentle: boolean): Generator<void, Squash, void> {
  const c = new THREE.Vector3(), v = new THREE.Vector3();
  const at = (k: string) => { const b = bone(k); return b ? new THREE.Vector3().setFromMatrixPosition(b.matrixWorld) : null; };
  /** una malla que cede: la manga entera; del cuerpo, los puños; y de la mano, el muñón que va dentro de la manga (`stump`), para que la piel no asome por la tela hundida */
  const layer = function* (mesh: THREE.SkinnedMesh, part: "sleeve" | "cuff" | "stump") {
    const g = mesh.geometry, P = g.getAttribute("position") as THREE.BufferAttribute, N = g.getAttribute("normal") as THREE.BufferAttribute, P0 = P.clone(), N0 = N.clone(), n = P.count, F = g.getIndex()!;
    P.setUsage(THREE.DynamicDrawUsage); N.setUsage(THREE.DynamicDrawUsage);
    const si = g.getAttribute("skinIndex"), sw = g.getAttribute("skinWeight"), names = mesh.skeleton.bones.map((b) => b.name), side = new Uint8Array(n), free = new Uint8Array(n).fill(1), fore = new Float32Array(n), weld = new Uint32Array(n), seen = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      if (i % BLOCK === 0) yield; let l = 0; for (let k = 0; k < 4; k++) { const b = names[si.getComponent(i, k)] ?? ""; l += sw.getComponent(i, k) * (b.startsWith("left") ? 1 : b.startsWith("right") ? -1 : 0); } side[i] = l >= 0 ? 0 : 1; { let a = 0, b = 0; for (let k = 0; k < 4; k++) { const q = names[si.getComponent(i, k)] ?? "", w = sw.getComponent(i, k); if (/UpperArm|Shoulder/.test(q)) a += w; else if (/LowerArm|Hand/.test(q)) b += w; else if (/Elbow/.test(q)) { a += w / 2; b += w / 2; } } const x = a + b > 0 ? b / (a + b) : 0; fore[i] = x * x * (3 - 2 * x); }
      if (part === "sleeve") { let w = 0; for (let k = 0; k < 4; k++) if (/Arm|Elbow/.test(names[si.getComponent(i, k)] ?? "")) w += sw.getComponent(i, k); free[i] = w > 0.6 ? 1 : 0; } else {   // el costado, que también va en la manga, no cede
       let w = 0; for (let k = 0; k < 4; k++) if (/LowerArm|Elbow/.test(names[si.getComponent(i, k)] ?? "")) w += sw.getComponent(i, k); free[i] = w > 0.02 ? 1 : 0; } const key = [P0.getX(i), P0.getY(i), P0.getZ(i)].map((x) => Math.round(x * 1e5)).join(); if (!seen.has(key)) seen.set(key, i); weld[i] = seen.get(key)!;
    }
    const W = new Float32Array(3 * n), A = new Float32Array(3 * n), moved = new Uint8Array(n), K = new Float32Array(n), foot = new Float32Array(3 * n), ft = new THREE.Vector3(), e = new THREE.Vector3(), M = new THREE.Matrix4(), T = new THREE.Matrix4(), R = new THREE.Matrix3(), mn = g.morphAttributes.normal, mp = g.morphAttributes.position; let dirty = false;
    // vecinos por arista, con las costuras juntas: por ahí se reparte la caída
    const edges = yield* (function* () { const s = new Set<number>(), o: number[] = []; for (let t = 0; t < F.count; t += 3) { if (t % (3 * BLOCK) === 0) yield; for (let k = 0; k < 3; k++) { const a = weld[F.getX(t + k)], b = weld[F.getX(t + ((k + 1) % 3))], q = Math.min(a, b) * n + Math.max(a, b); if (a !== b && !s.has(q)) { s.add(q); o.push(Math.min(a, b), Math.max(a, b)); } } } return Uint32Array.from(o); })();
    /** lleva al reposo un desplazamiento del mundo. Donde la piel está muy doblada la matriz casi no se puede invertir: se amortigua, para que un punto no salga disparado */
    const back = (m: THREE.Matrix4, d: THREE.Vector3) => { const a = new THREE.Matrix3().setFromMatrix4(m), t = a.clone().transpose(), q = t.clone().multiply(a), o = q.elements; o[0] += 0.02; o[4] += 0.02; o[8] += 0.02; return d.applyMatrix3(t).applyMatrix3(q.invert()); };
    /** matriz de la piel de un punto, en el mundo */
    const skin = (i: number) => { const o = M.elements; o.fill(0); for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; T.multiplyMatrices(mesh.skeleton.bones[si.getComponent(i, k)].matrixWorld, mesh.skeleton.boneInverses[si.getComponent(i, k)]); for (let j = 0; j < 16; j++) o[j] += w * T.elements[j]; } M.multiply(mesh.bindMatrix); return M; };
    const morphed = (base: THREE.BufferAttribute, by: (THREE.BufferAttribute | THREE.InterleavedBufferAttribute)[] | undefined, i: number, sign: 1 | -1, o: THREE.Vector3) => { if (base) o.add(e.fromBufferAttribute(base, i)); by?.forEach((m, k) => { const w = mesh.morphTargetInfluences?.[k] ?? 0; if (w) o.addScaledVector(e.fromBufferAttribute(m, i), sign * w); }); return o; };
    const skinned = (i: number, o: THREE.Vector3) => morphed(P0, mp, i, 1, o.set(0, 0, 0)).applyMatrix4(skin(i));
    // cuánto puede ceder cada punto según lo lejos que esté, en el reposo, de lo que no cede: junto al borde, nada. Sin esto la tela se rompe en picos
    const hold = yield* (function* () { const d = new Float32Array(n).fill(Infinity); for (let i = 0; i < n; i++) if (!free[i]) d[weld[i]] = 0; for (let any = true, it = 0; any && it < 60; it++) { yield; any = false; for (let q = 0; q < edges.length; q += 2) { const a = edges[q], b = edges[q + 1], g = Math.hypot(P0.getX(a) - P0.getX(b), P0.getY(a) - P0.getY(b), P0.getZ(a) - P0.getZ(b)); if (d[a] > d[b] + g) { d[a] = d[b] + g; any = true; } else if (d[b] > d[a] + g) { d[b] = d[a] + g; any = true; } } } const o = d.map((x) => Math.max(0, 1 - x / SQUASH.edge)), sides = (["left", "right"] as Side[]).map((s) => [at(`${s}UpperArm`), at(`${s}LowerArm`)]);
      // hacia el hombro la tela ya es del cuerpo: del tercio del brazo hacia arriba no cede
      for (let i = 0; i < n; i++) { if (i % BLOCK === 0) yield; const [S, E] = sides[side[i]]; if (weld[i] !== i || !free[i] || !S || !E) continue; skinned(i, ft); const { u } = closest({ a: S, b: E, ra: 0, rb: 0 }, ft.x, ft.y, ft.z), x = Math.min(1, Math.max(0, (0.52 - u) / 0.24)); o[i] = Math.max(o[i], x * x * (3 - 2 * x)); } return o; })();
    const restore = () => { if (!dirty) return 0; (P.array as Float32Array).set(P0.array); (N.array as Float32Array).set(N0.array); P.needsUpdate = N.needsUpdate = true; dirty = false; return 0; };
    /** cuánto cede cada punto; `under`, lo que se cambia antes de repartir la caída */
    const solve = (L: Limb[], Q: Limb[], sl: Skin, sr: Skin, under?: () => void) => {
      moved.fill(0);
      for (let i = 0; i < n; i++) {
        skinned(i, v); const own = side[i] ? Q : L, other = side[i] ? L : Q, by = side[i] ? sr : sl;
        const k = weld[i] === i && free[i] ? keeps(v, own, other, by, ft, part === "stump" ? 1 : SQUASH.cuff, fore[i], gentle) : 1; K[i] = k; foot[3 * i] = ft.x; foot[3 * i + 1] = ft.y; foot[3 * i + 2] = ft.z; W[3 * i] = v.x; W[3 * i + 1] = v.y; W[3 * i + 2] = v.z;
      }
      under?.();
      // la tela no hace un escalón: alrededor del golpe recupera su forma poco a poco
      for (let pass = 0; pass < 24; pass++) { let any = false; for (let q = 0; q < edges.length; q += 2) { const a = edges[q], b = edges[q + 1]; if (K[a] >= 1 && K[b] >= 1) continue; const g = Math.hypot(W[3 * a] - W[3 * b], W[3 * a + 1] - W[3 * b + 1], W[3 * a + 2] - W[3 * b + 2]) / SQUASH.soft; if (K[a] > K[b] + g) { K[a] = K[b] + g; any = true; } else if (K[b] > K[a] + g) { K[b] = K[a] + g; any = true; } } if (!any) break; }
      for (let i = 0; i < n; i++) if (weld[i] === i) K[i] = Math.max(K[i], hold[i]);
    };
    const apply = (): number => {
      restore(); let count = 0; for (let i = 0; i < n; i++) if (weld[i] === i && free[i] && K[i] < 1) count++; if (!count) return 0; dirty = true; count = 0;
      for (let i = 0; i < n; i++) { const w = weld[i], k = K[w]; if (k >= 1 || !free[i]) continue; moved[i] = 1; count++; for (let q = 0; q < 3; q++) W[3 * i + q] = foot[3 * w + q] + (W[3 * i + q] - foot[3 * w + q]) * k; }
      // sombra: normales nuevas donde cambió la forma, con las costuras juntas
      A.fill(0); const f = F.array, near_ = new Set<number>();
      for (let t = 0; t < f.length; t += 3) {
        const i = f[t], j = f[t + 1], k = f[t + 2], ux = W[3 * j] - W[3 * i], uy = W[3 * j + 1] - W[3 * i + 1], uz = W[3 * j + 2] - W[3 * i + 2], wx = W[3 * k] - W[3 * i], wy = W[3 * k + 1] - W[3 * i + 1], wz = W[3 * k + 2] - W[3 * i + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
        const hit = moved[i] || moved[j] || moved[k]; for (const q of [i, j, k]) { const o = 3 * weld[q]; A[o] += x; A[o + 1] += y; A[o + 2] += z; if (hit) near_.add(weld[q]); }
      }
      for (let i = 0; i < n; i++) {
        if (!near_.has(weld[i])) continue; skin(i); R.setFromMatrix4(M).transpose(); const o = 3 * weld[i];
        v.set(A[o], A[o + 1], A[o + 2]).normalize().applyMatrix3(R).normalize(); morphed(undefined as never, mn, i, -1, v); N.setXYZ(i, v.x, v.y, v.z);
        if (moved[i]) { morphed(P0, mp, i, 1, v.set(0, 0, 0)).applyMatrix4(M); back(M, v.set(W[3 * i] - v.x, W[3 * i + 1] - v.y, W[3 * i + 2] - v.z)); P.setXYZ(i, P0.getX(i) + v.x, P0.getY(i) + v.y, P0.getZ(i) + v.z); }
      }
      P.needsUpdate = N.needsUpdate = true; return count;
    };
    return { n, side, skinned, restore, solve, apply, K, weld, free, tris: (s: number) => { const o: number[] = []; for (let t = 0; t < F.count; t += 3) { const q = [0, 1, 2].map((k) => weld[F.getX(t + k)]); if (q.every((i) => free[i] && side[i] === s)) o.push(...q); } return o; } };
  };
  const cloth = yield* layer(sleeves, "sleeve");
  // grosor de cada manga en el reposo: al pie del hombro, en el codo y en la muñeca
  const radii: number[][] = []; for (const [k, s] of (["left", "right"] as Side[]).entries()) radii.push(yield* girth(s, k));
  function* girth(s: Side, k: number): Generator<void, number[], void> {
    const S = at(`${s}UpperArm`), E = at(`${s}LowerArm`), H = at(`${s}Hand`), D: number[][] = [[], [], []]; if (!S || !E || !H) return [0.055, 0.05, 0.042];
    for (let i = 0; i < cloth.n; i++) { if (i % BLOCK === 0) yield; if (cloth.side[i] !== k) continue; cloth.skinned(i, v); for (const [l, j] of [[{ a: S, b: E, ra: 0, rb: 0 }, 0], [{ a: E, b: H, ra: 0, rb: 0 }, 1]] as const) { const { u, d } = closest(l, v.x, v.y, v.z); if (d > 0.09) continue; if (!j && u > 0.5 && u < 0.75) D[0].push(d); if (j && u > 0.02 && u < 0.3) D[1].push(d); if (j && u > 0.7 && u < 0.98) D[2].push(d); } }
    return D.map((d, j) => (d.length ? d.sort((a, b) => a - b)[Math.floor(d.length / 2)] : [0.055, 0.05, 0.042][j]));
  }
  const limbs = (s: Side): Limb[] | null => { const S = at(`${s}UpperArm`), E = at(`${s}LowerArm`), H = at(`${s}Hand`); if (!S || !E || !H) return null; const [r0, r1, r2] = radii[s === "left" ? 0 : 1]; return [{ a: S, b: E, ra: r0, rb: r1 }, { a: E, b: H, ra: r1, rb: r2 }]; };
  /** de cada mano, los puntos que lleva la mano (el muñón del antebrazo va dentro de la manga) y su piel */
  const palms = (["left", "right"] as Side[]).map((s) => {
    const m = hands[s]; if (!m) return null; const a = m.geometry.getAttribute("skinIndex"), b = m.geometry.getAttribute("skinWeight"), I: number[] = []; for (let i = 0; i < a.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (!/Arm|Elbow/.test(m.skeleton.bones[a.getComponent(i, k)]?.name ?? "")) w += b.getComponent(i, k); if (w > 0.5) I.push(i); }
    return { m, I, P: new Float32Array(3 * I.length), skin: new Skin() };
  });
  /** la piel de la mano `h` alrededor del brazo `arm` */
  const touch = (h: 0 | 1, arm: Limb[]): Skin | null => {
    const q = palms[h], s: Side = h ? "right" : "left"; if (!q) return null; q.skin.reset(arm); const c0 = at(`${s}Hand`), c1 = at(`${s}MiddleIntermediate`) ?? c0; if (!c0 || !c1) return q.skin; const mid = c0.clone().add(c1).multiplyScalar(0.5); if (Math.min(...arm.map((l) => closest(l, mid.x, mid.y, mid.z).d)) > 0.2) return q.skin;
    q.I.forEach((i, k) => q.m.getVertexPosition(i, c).applyMatrix4(q.m.matrixWorld).toArray(q.P, 3 * k)); q.skin.add(q.P, q.I.length, mid); return q.skin;
  };
  const none = new Skin();
  yield; const cuff = body && (yield* layer(body, "cuff")), stumps = [hands.left && (yield* layer(hands.left, "stump")), hands.right && (yield* layer(hands.right, "stump"))].map((l) => l ?? null), layers = [cloth, ...(cuff ? [cuff] : []), ...stumps.filter((l) => l !== null)], restore = () => { for (const l of layers) l.restore(); return 0; };
  // el orden de las capas en la muñeca, medido en el reposo: punta de la manga, revés del puño y puño. Si cada una parara en su límite, todas quedarían en la misma superficie y se vería el revés (D-I8-86)
  type Layer = NonNullable<typeof cuff>; interface Over { i: number; by: number[]; of: Layer }
  const lids: { l: Layer; on: Over[] }[] = [];
  if (cuff) for (const s of [0, 1]) {
    const arm = limbs(s ? "right" : "left"); if (!arm) continue; const rest = function* (l: Layer) { const o = new Float32Array(3 * l.n); for (let i = 0; i < l.n; i++) { if (i % BLOCK === 0) yield; l.skinned(i, v).toArray(o, 3 * i); } return o; }, axis = (p: THREE.Vector3) => { const { u } = closest(arm[1], p.x, p.y, p.z); return c.lerpVectors(arm[1].a, arm[1].b, u); };
    const P = yield* rest(cuff), T = cuff.tris(s), p = new THREE.Vector3(); if (!T.length) continue;
    for (const l of [cloth, cuff]) { const Z = l === cuff ? P : yield* rest(l), on: Over[] = []; for (let i = 0; i < l.n; i++) { if (l.weld[i] !== i || !l.free[i] || l.side[i] !== s) continue; p.fromArray(Z, 3 * i); const f = axis(p), r = p.distanceTo(f); if (r > 0.07) continue; yield; const h = cover(f, p, P, T, r + 5e-4, 0.07); if (h.t >= 0) on.push({ i, by: [0, 1, 2].map((k) => T[h.t + k]), of: cuff }); } lids.push({ l, on }); }
  }
  /** lo que va debajo del puño cede al menos lo que él */
  const tuck = (l: Layer) => { for (const x of lids) if (x.l === l) for (const { i, by, of } of x.on) l.K[i] = Math.min(l.K[i], ...by.map((k) => of.K[k])); };
  return {
    rest: restore,
    update(): number {
      const L = limbs("left"), Q = limbs("right"); if (!L || !Q) return restore();
      let d = Infinity; for (const a of L) for (const b of Q) for (let k = 0; k <= 4; k++) { c.lerpVectors(b.a, b.b, k / 4); d = Math.min(d, closest(a, c.x, c.y, c.z).d); }
      const sl = touch(1, L) ?? none, sr = touch(0, Q) ?? none; if (d > SQUASH.reach && !sl.any && !sr.any) return restore();
      if (cuff) { cuff.solve(L, Q, sl, sr); tuck(cuff); } for (const l of stumps) l?.solve(L, Q, sl, sr);
      cloth.solve(L, Q, sl, sr, () => tuck(cloth)); return layers.map((l) => l.apply())[0];
    },
  };
}
