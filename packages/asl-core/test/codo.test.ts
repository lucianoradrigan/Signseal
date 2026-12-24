/** I8 (T11, D-I8-31): al llevar la mano a otro punto, el codo la acompaña y no salta de lado. */
import { describe, expect, it } from "vitest";
import { BONE_INDEX as BI, elbowTurn, fk, restPose, type Side, solveArm, type V3 } from "../src";

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dist = (a: V3, b: V3) => Math.hypot(...sub(a, b));
/** la mano pasa de delante del hombro (`w`) a justo enfrente del codo, y ahí se desliza 1,5 mm por cuadro; `regla`: hacia dónde queda el codo */
function salto(side: Side, regla: (w: V3, t: V3, e: V3) => V3): number {
  const sx = side === "left" ? 1 : -1, w: V3 = [-0.04 * sx, 0.02, 0.22], C: V3[] = [];
  for (let i = 0; i <= 40; i++) {
    const p = restPose(), S = fk(p).pos[BI[`${side}UpperArm`]]; solveArm(p, side, add(S, w), [0.35 * sx, -1, -0.2]);
    const e = sub(fk(p).pos[BI[`${side}LowerArm`]], S), n = Math.hypot(...e), t = e.map((x, k) => (-0.22 * x) / n + (k === 2 ? 0.0015 * (i - 20.5) : 0)) as V3;
    solveArm(p, side, add(S, t), regla(w, t, e)); C.push(fk(p).pos[BI[`${side}LowerArm`]]);
  }
  return Math.max(...C.slice(1).map((c, i) => dist(c, C[i])));
}

describe("el codo al mover la mano", () => {
  for (const side of ["left", "right"] as const) {
    it(`${side}: un movimiento pequeño de la mano no lo hace saltar`, () => expect(salto(side, elbowTurn)).toBeLessThan(0.02));
    it(`${side}: dejarlo donde estaba sí (el defecto)`, () => expect(salto(side, (_w, _t, e) => e)).toBeGreaterThan(0.1));
  }
  it("si la mano no se mueve, el codo tampoco", () => { const w: V3 = [0.1, -0.2, 0.3], e: V3 = [0.2, -0.2, 0.05]; elbowTurn(w, w, e).forEach((x, i) => expect(x).toBeCloseTo(e[i], 9)); });
});
