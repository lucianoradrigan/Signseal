import { fk, BONE_INDEX, restPose, solveArm } from "@signseal/asl-core";
import { describe, expect, it } from "vitest";
import letras from "../../../../tools/avatars/letras_i8.json";
import { atPlayerSpeed } from "./clips";
import { FOLD_SHAPES } from "./foldShapes";
import { buildPoses, foldFingers, lowerBrows, type PlayerClip } from "./playerPoses";

const FR = 132 * 4, clip = (n: number, brows?: number[]): PlayerClip => ({ label: "x", kind: "sign", frames: new Float32Array(n * FR).fill(Number.NaN), fps: 30, ...(brows ? { brows } : {}) });

describe("cejas de las preguntas (D-WH-01)", () => {
  it("bajan lo que dice el clip y no tocan el resto de la cara", () => {
    const p = { ...restPose(), face: { jawOpen: 0.4, browInnerUp: 0.3 } }, q = lowerBrows(p, 0.8);
    expect(q.face).toMatchObject({ jawOpen: 0.4, browDown_L: 0.8, browDown_R: 0.8, browInnerUp: 0 }); expect(p.face.browInnerUp).toBe(0.3); expect(q.rot).toBe(p.rot);
  });
  it("llegan a las poses; un clip sin ese dato queda como estaba", () => {
    const b = Array.from({ length: 20 }, () => 0.7);
    expect(buildPoses([clip(20, b)], null).every((p) => p.face?.browDown_L === 0.7)).toBe(true);
    expect(buildPoses([clip(20)], null).every((p) => !p.face?.browDown_L)).toBe(true);
  });
  it("siguen al clip cuando cambia de velocidad", () => {
    const c = atPlayerSpeed({ ...clip(24, Array.from({ length: 24 }, (_, i) => i / 24)), fps: 24 });
    expect(c.brows).toHaveLength(c.frames.length / FR); expect(c.brows!.at(-1)).toBeCloseTo(23 / 24); expect(c.brows![0]).toBe(0);
  });
});

describe("dedos cerrados de las preguntas (D-WH-01)", () => {
  const p = restPose(), F = [{ side: "right" as const, fingers: "MRL", from: 0, to: 19 }], igual = (a: typeof p, b: typeof p, k: string) => a.rot[BONE_INDEX[k]].every((x, i) => Math.abs(x - b.rot[BONE_INDEX[k]][i]) < 1e-6);
  it("cierran solo los dedos y la mano que se piden", () => {
    const q = foldFingers(p, F, 10);
    for (const k of ["rightMiddleProximal", "rightRingIntermediate", "rightLittleDistal"]) expect(igual(p, q, k), k).toBe(false);
    for (const k of ["rightIndexProximal", "rightThumbProximal", "rightHand", "leftMiddleProximal"]) expect(igual(p, q, k), k).toBe(true);
  });
  it("entran y salen de a poco, y fuera del tramo no cambian nada", () => {
    const giro = (t: number) => Math.abs(foldFingers(p, F, t).rot[BONE_INDEX.rightMiddleIntermediate][3] - p.rot[BONE_INDEX.rightMiddleIntermediate][3]);
    expect(giro(0)).toBeGreaterThan(0); expect(giro(0)).toBeLessThan(giro(2)); expect(giro(2)).toBeLessThan(giro(10)); expect(giro(19)).toBeLessThan(giro(10)); expect(foldFingers(p, F, 20)).toBe(p);
  });
  it("siguen al clip cuando cambia de velocidad", () => {
    expect(atPlayerSpeed({ ...clip(24), fps: 24, folds: [{ side: "right", fingers: "M", from: 4, to: 20 }] }).folds).toEqual([{ side: "right", fingers: "M", from: 5, to: 25 }]);
  });
});

describe("formas de mano de una palabra (D-DIC-06)", () => {
  const p = restPose(), igual = (a: typeof p, b: typeof p, k: string) => a.rot[BONE_INDEX[k]].every((x, i) => Math.abs(x - b.rot[BONE_INDEX[k]][i]) < 1e-6);
  const con = (fingers: string, shape?: string) => foldFingers(p, [{ side: "right", fingers, from: 0, to: 19, ...(shape ? { shape } : {}) }], 10);
  it("sin forma, o con una que no existe, los dedos se cierran como antes y el pulgar no cambia", () => {
    const puno = con("IMRL"), otra = con("IMRL", "no existe");
    for (const k of ["rightIndexProximal", "rightLittleDistal"]) expect(igual(puno, otra, k), k).toBe(true);
    expect(igual(p, con("IMRLT"), "rightThumbProximal")).toBe(true);
  });
  it("con forma cambia los dedos que se piden, también el pulgar, y no la muñeca ni la otra mano", () => {
    const q = con("IMRLT", "C");
    for (const k of ["rightIndexIntermediate", "rightThumbProximal"]) expect(igual(p, q, k), k).toBe(false);
    for (const k of ["rightHand", "leftIndexIntermediate", "leftThumbProximal"]) expect(igual(p, q, k), k).toBe(true);
    expect(igual(con("IMRL"), con("IMRL", "C"), "rightIndexIntermediate")).toBe(false);
  });
  it("con `tilt` la mano se echa atrás y las yemas quedan donde estaban; sin él, la muñeca no cambia (D-DIC-08)", () => {
    // con el brazo doblado, como al señar: en reposo cuelga casi estirado y no tiene cómo alargarse
    const r = restPose(), S = fk(r).pos[BONE_INDEX.rightUpperArm]; solveArm(r, "right", [S[0] + 0.05, S[1], S[2] + 0.3], [-0.3, -1, -0.3]);
    const forma = (tilt?: number) => foldFingers(r, [{ side: "right", fingers: "IMRLT", from: 0, to: 19, shape: "O2", ...(tilt ? { tilt } : {}) }], 10), sin = forma(), con30 = forma(30);
    const yema = (x: typeof p) => { const f = fk(x).pos, a = f[BONE_INDEX.rightIndexTip], b = f[BONE_INDEX.rightMiddleTip]; return a.map((v, k) => (v + b[k]) / 2); };
    const lejos = (x: typeof p) => Math.hypot(...yema(x).map((v, k) => v - yema(r)[k]));
    expect(igual(r, sin, "rightHand")).toBe(true); expect(igual(r, con30, "rightHand")).toBe(false); expect(igual(r, con30, "leftUpperArm")).toBe(true);
    expect(lejos(sin)).toBeGreaterThan(0.03); expect(lejos(con30)).toBeLessThan(0.005);
  });
  it("con `over` una forma parte de la anterior y no del video (D-DIC-09)", () => {
    const base = { side: "right", fingers: "IMRL", from: 0, to: 39, shape: "2" } as const, luego = { side: "right", fingers: "IM", from: 20, to: 39, shape: "2b" } as const;
    const sola = foldFingers(p, [base], 20), sin = foldFingers(p, [base, luego], 20), con = foldFingers(p, [base, { ...luego, over: true }], 20), k = BONE_INDEX.rightMiddleIntermediate;
    const lejos = (x: typeof p) => Math.hypot(...x.rot[k].map((v, i) => v - sola.rot[k][i]));
    expect(lejos(con)).toBeGreaterThan(0); expect(lejos(con)).toBeLessThan(lejos(sin)); expect(igual(sola, con, "rightRingIntermediate")).toBe(true);
  });
  it("las letras son las del archivo revisado", () => {
    const L = letras.letters as unknown as Record<string, { shape: unknown }>;
    for (const [k, h] of Object.entries(FOLD_SHAPES)) if (/^[A-Z]$/.test(k) && L[k]) expect(h, k).toEqual(L[k].shape);
    expect(FOLD_SHAPES["1"]).toEqual(L.Z.shape);
  });
});
