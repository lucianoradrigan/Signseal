import { describe, expect, it } from "vitest";
import {
  avatarHandPoints, BODY, BONE_INDEX as BI, faceBaseline, faceWeights, FR, fk, handRest, mirrorPose, NEUTRAL_FACE, NEUTRAL_POSE,
  reconstructFrame, restPose, rigMath as M, slerpPose, solveArm, solveFrame, solveHand, solveLetter, solveSequence, VRM_BONES,
} from "../src";

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** mano con una configuración conocida dentro de los límites (FK del propio rig) */
function posedHand(seed: number) {
  const p = restPose();
  let r = seed;
  const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  for (const f of ["Index", "Middle", "Ring", "Little"]) ["Proximal", "Intermediate", "Distal"].forEach((s, k) => {
    const i = BI[`right${f}${s}`], dir = M.norm(fk(restPose()).pos[i + 1].map((x, j) => x - fk(restPose()).pos[i][j]) as M.V3);
    const axis = M.norm(M.cross(dir, [0, -1, 0]));
    p.rot[i] = M.qaxis(axis, (k === 0 ? 0.2 + rnd() * 1.2 : rnd() * 1.4));
  });
  p.rot[BI.rightHand] = M.qaxis([0.3, 1, 0.2], rnd() * 1.5);
  return p;
}

describe("rig (I3)", () => {
  it("tiene nombres VRM y la mano en reposo cuelga del antebrazo", () => {
    for (const n of ["hips", "leftUpperArm", "rightLowerArm", "leftHand", "rightThumbMetacarpal", "leftIndexIntermediate", "rightLittleDistal"])
      expect(VRM_BONES).toContain(n);
    const { pos } = fk(restPose());
    expect(dist(pos[BI.leftHand], pos[BI.leftLowerArm])).toBeCloseTo(BODY.lowerLen, 6);
    const hp = avatarHandPoints(restPose(), "left"), hr = handRest("left");
    for (let j = 0; j < 21; j++) expect(dist(hp[j], M.add(pos[BI.leftHand], hr[j]))).toBeLessThan(1e-9);
  });

  it("IK de dos huesos alcanza el objetivo y conserva las longitudes", () => {
    const p = restPose(), S = fk(p).pos[BI.rightUpperArm];
    const tgt: M.V3 = M.add(S, [0.15, -0.25, 0.3]);
    solveArm(p, "right", tgt, [-0.5, -0.6, -0.4]);
    const { pos } = fk(p);
    expect(dist(pos[BI.rightHand], tgt)).toBeLessThan(1e-6);
    expect(dist(pos[BI.rightLowerArm], S)).toBeCloseTo(BODY.upperLen, 6);
    expect(pos[BI.rightLowerArm][1]).toBeLessThan(tgt[1] + 0.2);         // codo hacia abajo (pole)
  });

  it("la mano resuelta reproduce la configuración de origen (FK → solver → FK)", () => {
    for (const seed of [3, 7, 11, 19, 23]) {
      const src = posedHand(seed), pts = avatarHandPoints(src, "right");
      const out = restPose();
      solveHand(out, "right", pts, fk(out).wq[BI.rightLowerArm]);
      // compara en el marco de la muñeca (la muñeca del origen puede estar en otra posición)
      const q = avatarHandPoints(out, "right");
      const err = pts.map((p, j) => dist(M.sub(p, pts[0]), M.sub(q[j], q[0])));
      expect(Math.max(...err)).toBeLessThan(0.004);
    }
  });

  it("los límites impiden la hiperextensión imposible", () => {
    const pts = avatarHandPoints(restPose(), "right").map((p) => [...p] as M.V3);
    pts[8] = M.add(pts[7], [0, 0.03, 0]);                          // punta del índice doblada 90° hacia el dorso
    const out = restPose();
    solveHand(out, "right", pts, fk(out).wq[BI.rightLowerArm]);
    const q = avatarHandPoints(out, "right");
    expect(q[8][1] - q[7][1]).toBeLessThan(0.012);                   // DIP ≤ 15° de extensión
  });

  it("espejo: dos veces es la identidad y refleja en X", () => {
    const p = solveLetter([[0.5, 0.8, 0], ...Array.from({ length: 20 }, (_, j) => [0.5 + 0.01 * j, 0.7 - 0.01 * j, -0.01])], 1);
    const m = mirrorPose(p), mm = mirrorPose(m);
    for (let i = 0; i < p.rot.length; i++) expect(Math.abs(M.slerp(p.rot[i], mm.rot[i], 0)[3] - p.rot[i][3])).toBeLessThan(1e-9);
    const a = fk(p).pos, b = fk(m).pos;
    expect(b[BI.leftHand][0]).toBeCloseTo(-a[BI.rightHand][0], 6);
    expect(b[BI.leftHand][1]).toBeCloseTo(a[BI.rightHand][1], 6);
  });

  it("transición por slerp conserva las longitudes de los dedos a mitad de camino", () => {
    const a = posedHand(5), b = posedHand(29), mid = slerpPose(a, b, 0.5);
    const h = avatarHandPoints(mid, "right"), r = avatarHandPoints(restPose(), "right");
    expect(dist(h[7], h[8])).toBeCloseTo(dist(r[7], r[8]), 6);
  });

  it("un frame neutro produce brazos anclados y cara en cero", () => {
    const f = new Float32Array(FR).fill(NaN);
    NEUTRAL_POSE.forEach((p, j) => f.set([p[0], p[1], p[2], 1], (42 + j) * 4));
    NEUTRAL_FACE.forEach((p, j) => f.set([p[0], p[1], p[2], 1], (67 + j) * 4));
    const [p] = solveSequence(f);
    const { pos } = fk(p);
    expect(dist(pos[BI.leftHand], pos[BI.leftLowerArm])).toBeCloseTo(BODY.lowerLen, 6);
    expect(Object.values(p.face).every((w) => w === 0)).toBe(true);
    const g = faceWeights(f, faceBaseline(f));
    expect(g.jawOpen).toBe(0);
    const rec = reconstructFrame(p, f);
    expect(rec.length).toBe(FR);
    expect(solveFrame(f).rot.every((q) => q.every(Number.isFinite))).toBe(true);
  });
});

describe("describeSign (I3)", () => {
  it("una mano derecha quieta con la palma hacia la cámara", async () => {
    const { describeSign, NEUTRAL_POSE } = await import("../src");
    const T = 10, f = new Float32Array(T * FR).fill(NaN);
    // mano derecha (ranura 21) en una imagen sin espejo, palma hacia la cámara: dedos arriba, pulgar hacia el centro
    const hand = Array.from({ length: 21 }, (_, j) => [0.3, 0.7, 0] as number[]);
    hand[9] = [0.3, 0.6, 0]; hand[5] = [0.33, 0.6, 0]; hand[17] = [0.26, 0.61, 0];
    for (const j of [6, 7, 8]) hand[j] = [0.33, 0.6 - 0.02 * (j - 5), 0];
    for (const j of [10, 11, 12]) hand[j] = [0.3, 0.6 - 0.02 * (j - 9), 0];
    for (let t = 0; t < T; t++) {
      NEUTRAL_POSE.forEach((p, j) => f.set([p[0], p[1], p[2], 1], (t * 132 + 42 + j) * 4));
      hand.forEach((p, j) => f.set([p[0], p[1], p[2], 1], (t * 132 + 21 + j) * 4));
    }
    const d = describeSign(f, 1)!;
    expect(d.hand).toBe("right");
    expect(d.movement).toBe("Holds mostly still");
    expect(["Palm faces you", "Palm faces away from you"]).toContain(d.palm);
  });
});
