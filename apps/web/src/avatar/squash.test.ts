import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { cover, createSquash, GENTLE, keeps, type Limb, ratio, Skin, SQUASH, squashSteps } from "./squash";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), R = 0.045;
const arm = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): Limb[] => [{ a, b, ra: R, rb: R }, { a: b, b: c, ra: R, rb: R }];
/** puntos de la tela de un antebrazo, antes de ceder */
const tube = (l: Limb) => { const d = l.b.clone().sub(l.a), z = d.clone().normalize(), x = V(0, 0, 1).addScaledVector(z, -z.z).normalize(), y = z.clone().cross(x), o: THREE.Vector3[] = []; for (let u = 0.02; u < 1; u += 0.04) for (let k = 0; k < 24; k++) { const g = (k / 24) * 2 * Math.PI; o.push(l.a.clone().addScaledVector(d, u).addScaledVector(x, R * Math.cos(g)).addScaledVector(y, R * Math.sin(g))); } return o; };
const give = (p: THREE.Vector3, own: Limb[], other: Limb[], skin = new Skin()) => { const f = V(0, 0, 0), k = keeps(p, own, other, skin, f); return { k, p: f.clone().add(p.clone().sub(f).multiplyScalar(k)) }; };

describe("mangas que ceden", () => {
  // dos antebrazos en equis, con los ejes a 5 cm: las telas, de 4,5 cm, se meten 4 cm una en otra
  const A = arm(V(0.3, -0.3, 0), V(0.15, -0.15, 0), V(-0.15, 0.15, 0)), B = arm(V(-0.3, -0.3, 0.05), V(-0.15, -0.15, 0.05), V(0.15, 0.15, 0.05));
  it("en un cruce, cada tela queda en su lado", () => {
    let gave = 0; for (const [own, other] of [[A, B], [B, A]] as const) for (const p of tube(own[1])) { const { k, p: q } = give(p, own, other); if (k < 1) gave++; expect(ratio(own, q.x, q.y, q.z)).toBeLessThanOrEqual(ratio(other, q.x, q.y, q.z) + 1e-3); }
    expect(gave).toBeGreaterThan(20);
  });
  it("los brazos separados no cambian", () => { const far = arm(V(-0.3, -0.3, 0.12), V(-0.15, -0.15, 0.12), V(0.15, 0.15, 0.12)); for (const p of tube(A[1])) expect(give(p, A, far).k).toBe(1); });
  it("nunca se aplasta más de lo previsto", () => { const on = arm(V(-0.3, -0.3, 0), V(-0.15, -0.15, 0), V(0.15, 0.15, 0)); for (const p of tube(A[1])) expect(give(p, A, on).k).toBeGreaterThanOrEqual(SQUASH.thin - 1e-6); });
  it("bajo un dedo metido en la tela, la tela queda por debajo; la espalda del brazo no se mueve", () => {
    const far = arm(V(5, 0, 0), V(5, 1, 0), V(5, 2, 0)), own = arm(V(0, -0.3, 0), V(0, 0, 0), V(0, 0.3, 0)), pts: number[] = []; for (let x = -0.03; x <= 0.03; x += 0.002) for (let y = 0.14; y <= 0.16; y += 0.002) pts.push(x, y, 0.025);
    const s = new Skin(); s.reset(own); s.add(Float32Array.from(pts), pts.length / 3, V(0, 0.15, 0.06)); expect(s.any).toBe(true);
    const front = give(V(0, 0.15, R), own, far, s), back = give(V(0, 0.15, -R), own, far, s), away = give(V(0, 0.25, R), own, far, s); expect(front.p.z).toBeLessThanOrEqual(0.025 - SQUASH.hand + 1e-4); expect(front.p.z).toBeGreaterThan(0.01); expect(back.k).toBe(1); expect(away.k).toBe(1);
  });
  describe("con la regla de los `_r4b` (D-I8-87)", () => {
    const soft = (p: THREE.Vector3, own: Limb[], other: Limb[], skin = new Skin()) => keeps(p, own, other, skin, V(0, 0, 0), SQUASH.cuff, undefined, true);
    it("cede más la manga que pasa por detrás", () => { const sum = (own: Limb[], other: Limb[]) => tube(own[1]).reduce((s, p) => s + 1 - soft(p, own, other), 0), old = (own: Limb[], other: Limb[]) => tube(own[1]).reduce((s, p) => s + 1 - give(p, own, other).k, 0); expect(sum(A, B)).toBeGreaterThan(sum(B, A)); expect(sum(A, B)).toBeGreaterThan(old(A, B)); });
    it("una mano no hunde la tela más de lo previsto", () => {
      const far = arm(V(5, 0, 0), V(5, 1, 0), V(5, 2, 0)), own = arm(V(0, -0.3, 0), V(0, 0, 0), V(0, 0.3, 0)), pts: number[] = []; for (let x = -0.03; x <= 0.03; x += 0.002) for (let y = 0.14; y <= 0.16; y += 0.002) pts.push(x, y, 0.005);
      const s = new Skin(); s.reset(own); s.add(Float32Array.from(pts), pts.length / 3, V(0, 0.15, 0.06)); const k = soft(V(0, 0.15, R), own, far, s); expect(k).toBeGreaterThanOrEqual(GENTLE.bite - 1e-6); expect(k).toBeLessThan(1); expect(give(V(0, 0.15, R), own, far, s).k).toBeLessThan(GENTLE.bite);
    });
  });
  it("encuentra la tela que cubre a otra, también si sus puntos no coinciden", () => {
    // un puño de 22 lados, y la capa de dentro girada medio paso
    const pos: number[] = [], tris: number[] = [], N = 22; for (const z of [0, 0.02]) for (let k = 0; k < N; k++) pos.push(0.044 * Math.cos((k / N) * 2 * Math.PI), 0.044 * Math.sin((k / N) * 2 * Math.PI), z); for (let k = 0; k < N; k++) { const a = k, b = (k + 1) % N; tris.push(a, b, a + N, b, b + N, a + N); }
    for (let k = 0; k < N; k++) { const g = ((k + 0.5) / N) * 2 * Math.PI, h = cover(V(0, 0, 0.01), V(0.041 * Math.cos(g), 0.041 * Math.sin(g), 0.01), pos, tris, 0.0415, 0.07); expect(h.t).toBeGreaterThanOrEqual(0); expect(h.r).toBeGreaterThan(0.043); expect([0, 1, 2].map((q) => tris[h.t + q] % N)).toContain(k); }
    expect(cover(V(0, 0, 0.05), V(0.041, 0, 0.05), pos, tris, 0.0415, 0.07).t).toBe(-1);
  });
  it("preparar las mangas por trozos da lo mismo que de un golpe, y ningún trozo es la cuenta entera (D-I8-93)", () => {
    /** dos mangas de una sola malla, con los brazos abiertos */
    const sleeves = () => {
      const root = new THREE.Object3D(), bones: THREE.Bone[] = [], by = new Map<string, THREE.Bone>();
      for (const [s, k] of [["left", 1], ["right", -1]] as const) { let from: THREE.Object3D = root; for (const [n, x, y] of [["UpperArm", 0.15, 1.4], ["LowerArm", 0, -0.25], ["Hand", 0, -0.25]] as const) { const b = new THREE.Bone(); b.name = s + n; b.position.set(k * x, y, 0); from.add(b); from = b; bones.push(b); by.set(b.name, b); } }
      root.updateMatrixWorld(true); const P: number[] = [], I: number[] = [], W: number[] = [], F: number[] = [], A = 16, N = 50;
      for (const k of [0, 1]) { const o = P.length / 3; for (let j = 0; j <= N; j++) for (let a = 0; a < A; a++) { const g = (a / A) * 2 * Math.PI, u = j / N; P.push((k ? -0.15 : 0.15) + R * Math.cos(g), 1.4 - 0.5 * u, R * Math.sin(g)); I.push(3 * k + (u < 0.5 ? 0 : 1), 0, 0, 0); W.push(1, 0, 0, 0); if (j < N) { const q = o + j * A + a, r = o + j * A + ((a + 1) % A); F.push(q, r, q + A, r, r + A, q + A); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(I, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(W, 4)); g.setIndex(F); g.computeVertexNormals();
      const m = new THREE.SkinnedMesh(g); root.add(m); m.bind(new THREE.Skeleton(bones)); root.updateMatrixWorld(true); return { root, m, bone: (n: string) => by.get(n) };
    };
    const a = sleeves(), b = sleeves(), none = { left: undefined, right: undefined }, whole = createSquash(a.m, undefined, none, a.bone, true), g = squashSteps(b.m, undefined, none, b.bone, true); let steps = 0, r = g.next(); while (!r.done) { steps++; r = g.next(); } expect(steps).toBeGreaterThan(20);
    for (const x of [a, b]) { for (const [s, k] of [["left", 1], ["right", -1]] as const) { x.bone(`${s}UpperArm`)!.rotation.z = -0.2 * k; x.bone(`${s}LowerArm`)!.rotation.z = -1.7 * k; } x.root.updateMatrixWorld(true); }
    const n = whole.update(); expect(n).toBeGreaterThan(20); expect(r.value.update()).toBe(n); for (const k of ["position", "normal"]) expect(b.m.geometry.getAttribute(k).array).toEqual(a.m.geometry.getAttribute(k).array);
  });
});
