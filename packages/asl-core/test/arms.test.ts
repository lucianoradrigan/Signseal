import { describe, expect, it } from "vitest";
import { idlePose, mirrorPose, type RigPose, slerpPose } from "../src";

const con = (front?: [number, number]): RigPose => ({ ...idlePose(), plan: { k: 3 }, ...(front ? { front } : {}), seen: { left: [0.1, -0.9, 0.3, 0.2, 1], right: [-0.2, -0.8, 0.4, 0.5, 1] } });
describe("lo que el plan de brazos lleva en cada pose (rutina R3)", () => {
  it("en espejo, los brazos y las dos zonas se cambian y el que iba delante sigue delante", () => {
    const m = mirrorPose(con([1, -1])); expect(m.front).toEqual([1, -1]); expect(mirrorPose(con([1, 1])).front).toEqual([-1, -1]);
    expect(m.plan).toEqual({ k: 3, m: true }); expect(m.seen!.left![0]).toBeCloseTo(0.2, 9); expect(m.seen!.right![0]).toBeCloseTo(-0.1, 9); expect(mirrorPose(m).front).toEqual([1, -1]);
  });
  it("entre dos cuadros el número de cuadro avanza con ellos", () => {
    const a = con([1, 1]), b = { ...con([1, 1]), plan: { k: 4 } }, x = slerpPose(a, b, 0.25); expect(x.plan!.k).toBeCloseTo(3.25, 9); expect(x.front).toEqual([1, 1]);
  });
  it("una pose sin estos datos no los gana", () => { const a = idlePose(), x = slerpPose(a, a, 0.5); expect(x.front).toBeUndefined(); expect(x.plan).toBeUndefined(); expect(x.seen).toBeUndefined(); expect(mirrorPose(a).front).toBeUndefined(); });
});
