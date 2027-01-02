import { describe, expect, it } from "vitest";
import { mirrorPose, restPose, slerpPose } from "../src";

describe("la marca de las señas que van como en los `_r3` (D-I8-87)", () => {
  it("no se pierde al mezclar dos cuadros ni al ver la seña en espejo", () => {
    const a = { ...restPose(), plain: ["man"] as const }, b = restPose();
    expect(slerpPose(a, b, 0.5).plain).toEqual(["man"]); expect(slerpPose(b, a, 0.1).plain).toEqual(["man"]); expect(mirrorPose(a).plain).toEqual(["man"]); expect(slerpPose(b, b, 0.5).plain).toBeUndefined();
  });
});
