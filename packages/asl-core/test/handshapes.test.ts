/** I4 F2: la biblioteca de configuraciones (tools/avatars/handshapes.json) respeta límites, no se interpenetra y M1 la reconoce. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as ort from "onnxruntime-node";
import { applyHandshape, avatarHandPoints, fingerCollisions, type Handshape, type HandOrient, HS_FINGERS, HS_LIMITS, restPose, setHandOrient, solveLetter } from "../src";

const ROOT = join(__dirname, "..", "..", "..");
const LIB = JSON.parse(readFileSync(join(ROOT, "tools/avatars/handshapes.json"), "utf8")) as {
  letters: Record<string, { shape: Handshape; orient: HandOrient }>; shapes: Record<string, { shape: Handshape }> };
const PKG = process.env.SIGNSEAL_MODELS_DIR ?? join(process.env.ASL_DATA_ROOT ?? "/mnt/datos/asl-datset", "release", "modelos-v1.0.1");
const STATIC = "ABCDEFGHIKLMNOPQRSTUVWXY".split("");

export function letterPose(L: string) {
  const pose = solveLetter(null, 1, "right");
  setHandOrient(pose, "right", LIB.letters[L].orient);
  applyHandshape(pose, "right", LIB.letters[L].shape);
  return pose;
}

describe("I4: biblioteca de configuraciones de mano", () => {
  it("tiene las 24 letras estáticas y las configuraciones pedidas, dentro de los límites", () => {
    expect(Object.keys(LIB.letters).sort()).toEqual(STATIC);
    for (const k of ["5", "flat-O", "bent-5", "claw-5", "1", "V", "3", "X", "open-B", "bent-B", "flat-B", "C", "O", "baby-O", "Y", "ILY"]) expect(LIB.shapes[k], k).toBeTruthy();
    for (const [k, { shape }] of Object.entries(LIB.shapes)) {
      for (const f of HS_FINGERS) shape.fingers[f].forEach((a, i) => { expect(a, `${k} ${f}[${i}]`).toBeGreaterThanOrEqual(HS_LIMITS.finger[i][0]); expect(a).toBeLessThanOrEqual(HS_LIMITS.finger[i][1]); });
      shape.thumb.forEach((a, i) => { expect(a, `${k} thumb[${i}]`).toBeGreaterThanOrEqual(HS_LIMITS.thumb[i][0]); expect(a).toBeLessThanOrEqual(HS_LIMITS.thumb[i][1]); });
    }
  });
  it("cada letra tiene la misma forma en `letters` y en `shapes`", () => {
    for (const L of STATIC) if (LIB.shapes[L]) expect(LIB.shapes[L].shape, L).toEqual(LIB.letters[L].shape);
  });
  it("las letras de puño no se interpenetran (A, S, T, M, N, E)", () => {
    for (const L of ["A", "S", "T", "M", "N", "E"]) expect(fingerCollisions(avatarHandPoints(letterPose(L), "right")), L).toEqual([]);
  });
  it("la mano izquierda es el espejo de la derecha", () => {
    const p = restPose(); applyHandshape(p, "left", LIB.letters.A.shape); applyHandshape(p, "right", LIB.letters.A.shape);
    const l = avatarHandPoints(p, "left"), r = avatarHandPoints(p, "right");
    // relativo a la muñeca (el torso de reposo no es exactamente simétrico)
    for (let i = 1; i < 21; i++) {
      expect(l[i][0] - l[0][0]).toBeCloseTo(-(r[i][0] - r[0][0]), 4); expect(l[i][1] - l[0][1]).toBeCloseTo(r[i][1] - r[0][1], 4); expect(l[i][2] - l[0][2]).toBeCloseTo(r[i][2] - r[0][2], 4);
    }
  });
  it.skipIf(!existsSync(join(PKG, "modelos", "m1_letras_v4.onnx")))("M1 reconoce ≥ 23/24 letras en top-1", async () => {
    const man = JSON.parse(readFileSync(join(PKG, "manifest.json"), "utf8")), CL: string[] = man.modelos.m1_letras_v4.classes;
    const sess = await ort.InferenceSession.create(join(PKG, "modelos", "m1_letras_v4.onnx"));
    let ok = 0; const bad: string[] = [];
    for (const L of STATIC) {
      const pts = avatarHandPoints(letterPose(L), "right");
      const r = await sess.run({ hand: new ort.Tensor("float32", Float32Array.from(pts.flatMap((p) => [p[0], -p[1], -p[2]])), [1, 21, 3]), mirror: new ort.Tensor("float32", new Float32Array([0]), [1]) });
      const pr = Array.from(r.probs.data as Float32Array), top = CL[pr.indexOf(Math.max(...pr))];
      if (top === `LETTER:${L}`) ok++; else bad.push(`${L}→${top}`);
    }
    expect(ok, bad.join(", ")).toBeGreaterThanOrEqual(23);
  });
});
