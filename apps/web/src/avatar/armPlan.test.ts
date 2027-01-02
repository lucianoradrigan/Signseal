import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { type ArmFrame, calm, cushion, PLAN, planArms, type PlanFrame, type Side } from "./armPlan";

/** brazo sencillo: hombro, muñeca y codo caído; la mano, recta hacia delante del antebrazo */
function arm(s: Side, W: THREE.Vector3): ArmFrame {
  const S = new THREE.Vector3(s === "left" ? 0.17 : -0.17, 1.3, 0), a = 0.28, b = 0.25, u = W.clone().sub(S), d = Math.min(u.length(), a + b - 1e-3); u.normalize();
  const v = new THREE.Vector3(0, -1, -0.3); v.addScaledVector(u, -v.dot(u)).normalize(); const ca = (a * a + d * d - b * b) / (2 * a * d), E = S.clone().addScaledVector(u, a * ca).addScaledVector(v, a * Math.sqrt(1 - ca * ca)), f = W.clone().sub(E).normalize();
  return { S, E, W, H: Array.from({ length: 21 }, (_, j) => W.clone().addScaledVector(f, j ? 0.03 + 0.03 * ((j - 1) % 4) : 0)), off: new THREE.Vector3(), up: 1, skin: 0 };
}
/** las manos van de separadas a cruzadas sobre el pecho, a la misma profundidad */
const fold = (n: number, x: number, front?: [number, number]): PlanFrame[] => Array.from({ length: n }, (_, i) => { const k = Math.min(1, i / (n * 0.4)), at = 0.18 * (1 - k) - x * k; return { left: arm("left", new THREE.Vector3(at, 1.15, 0.24)), right: arm("right", new THREE.Vector3(-at, 1.15, 0.24)), hands: 0, front }; });
const body = { cover: null, radius: { left: 0.045, right: 0.045 } };
/** de ángulo en ángulo, lo más que gira el codo entre dos cuadros (rad) */
const turn = (v: THREE.Vector3[]) => Math.max(...v.slice(1).map((x, i) => x.angleTo(v[i])));

describe("plan de brazos (rutina R3, D-I8-77)", () => {
  it("sin cruce no mueve la mano y el codo sigue donde estaba", () => {
    const F = fold(30, -0.12), { plan, crossings } = planArms(F, body); expect(crossings).toHaveLength(0);
    for (const s of ["left", "right"] as const) { expect(Math.max(...plan[s].dz)).toBe(0); F.forEach((f, i) => { const u = f[s].W.clone().sub(f[s].S).normalize(), v = f[s].E.clone().sub(f[s].S); v.addScaledVector(u, -v.dot(u)).normalize(); expect(plan[s].v[i].angleTo(v)).toBeLessThan(0.25); }); }
  });
  it.each([1, -1])("al cruzarse, va delante el brazo que dice el video (%i) y solo se acerca a la cámara ese", (k) => {
    const { plan, crossings } = planArms(fold(40, 0.1, [k, k]), body), [near, far] = k > 0 ? [plan.left, plan.right] : [plan.right, plan.left];
    expect(crossings).toHaveLength(1); expect(crossings[0].front).toEqual([k, k]); expect(crossings[0].known).toEqual([true, true]);
    expect(Math.max(...near.dz)).toBeGreaterThan(0.02); expect(Math.max(...near.dz)).toBeLessThanOrEqual(PLAN.most + 1e-9); expect(Math.max(...far.dz)).toBe(0);
  });
  it("sin dato del video conserva un solo orden durante todo el cruce", () => {
    const { crossings } = planArms(fold(40, 0.1), body); expect(crossings).toHaveLength(1); expect(crossings[0].known).toEqual([false, false]);
  });
  it("en los `_r4b` ningún arreglo de un cruce mete un tirón que no estaba (D-I8-87)", () => {
    const old = planArms(fold(40, 0.1, [1, 1]), body), now = planArms(fold(40, 0.1, [1, 1]), { ...body, soft: 2 }); expect(now.crossings).toHaveLength(1); expect(now.crossings[0].front).toEqual([1, 1]);
    for (const s of ["left", "right"] as const) expect(turn(now.plan[s].v)).toBeLessThanOrEqual(Math.max(turn(old.plan[s].v), 1.6 * PLAN.tug) + 0.02);
  });
  it("ni el codo ni la mano dan saltos", () => {
    const { plan } = planArms(fold(40, 0.1, [1, 1]), body);
    for (const s of ["left", "right"] as const) { expect(turn(plan[s].v)).toBeLessThan((25 * Math.PI) / 180); plan[s].dz.slice(1).forEach((z, i) => expect(Math.abs(z - plan[s].dz[i])).toBeLessThan(0.03)); }
  });
  it("dos manos que se tocan no se separan", () => {
    const F = fold(40, 0.1, [1, 1]).map((f) => ({ ...f, hands: 1 })), { plan } = planArms(F, body); expect(Math.max(...plan.left.dz, ...plan.right.dz)).toBe(0);
  });
  it("la mano del regazo sale de la ropa por la línea de mirada; la que cuelga al lado no se mueve", () => {
    const eye = new THREE.Vector3(0, 1.1, 3), low = (s: Side, x: number): ArmFrame => ({ ...arm(s, new THREE.Vector3(x, 0.87, 0.04)), up: 0 }), F: PlanFrame[] = Array.from({ length: 30 }, () => ({ left: low("left", 0), right: low("right", -0.27), hands: 0 }));
    const { plan } = planArms(F, { ...body, eye, cover: (_, p) => (Math.abs(p.x) < 0.15 ? Math.max(0, 0.1 - p.z) : 0) }); expect(Math.max(...plan.right.dz)).toBe(0);
    expect(plan.left.dz[15]).toBeGreaterThan(0.06); expect(Math.max(...plan.left.dz)).toBeLessThanOrEqual(PLAN.most + 1e-9); plan.left.dz.slice(1).forEach((z, i) => expect(Math.abs(z - plan.left.dz[i])).toBeLessThanOrEqual(PLAN.speed + 1e-9));
  });
  it("suaviza sin retrasar y cubre lo pedido", () => {
    const y = Array.from({ length: 21 }, (_, i) => (i < 10 ? 0 : 2)), x = calm(y, y.map(() => 1), 0.1, 0.2); expect(Math.max(...x.slice(1).map((v, i) => Math.abs(v - x[i])))).toBeLessThan(0.25); expect(x[10] + x[9]).toBeCloseTo(2, 1);
    const need = y.map((_, i) => (i === 10 ? 0.05 : 0)), c = cushion(need, 5); expect(c[10]).toBeGreaterThanOrEqual(0.05 - 1e-9); expect(c[0]).toBeLessThan(0.001);
  });
});
