import { BONE_INDEX, restPose } from "@signseal/asl-core";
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
  it("las letras son las del archivo revisado", () => {
    const L = letras.letters as unknown as Record<string, { shape: unknown }>;
    for (const [k, h] of Object.entries(FOLD_SHAPES)) if (/^[A-Z]$/.test(k) && L[k]) expect(h, k).toEqual(L[k].shape);
    expect(FOLD_SHAPES["1"]).toEqual(L.Z.shape);
  });
});
