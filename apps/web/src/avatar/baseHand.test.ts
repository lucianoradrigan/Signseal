import { describe, expect, it } from "vitest";
import { BONE_INDEX as BI, fk, restPose, rigMath } from "@signseal/asl-core";
import { baseAnchor, baseHandSpec } from "./baseHand";
import { HAND_SHAPES } from "./spec";

describe("mano base (I7)", () => {
  it("fonología → forma y orientación; null si la seña no se apoya en la otra mano", () => {
    expect(baseHandSpec({ sign_type: "AsymmetricalSameHandshape", major_location: "Hand", minor_location: "Palm", handshape: "open_b", nondominant_handshape: "open_b" }))
      .toEqual({ shape: HAND_SHAPES.B_flat, palm: "up" });
    expect(baseHandSpec({ sign_type: "AsymmetricalDifferentHandshape", major_location: "Hand", minor_location: "PalmBack", handshape: "open_8", nondominant_handshape: "5" })!.palm).toBe("down");
    const chair = baseHandSpec({ sign_type: "DominanceViolation", major_location: "Hand", minor_location: "FingerBack", handshape: "h", nondominant_handshape: "DominanceConditionViolation" })!;
    expect(chair.shape.middle).toEqual([0, 0, 0, 0]);
    expect(baseHandSpec({ sign_type: "OneHanded", major_location: "Body", minor_location: "TorsoTop", handshape: "open_b" })).toBeNull();
    expect(baseHandSpec({ sign_type: "SymmetricalOrAlternating", major_location: "Hand", handshape: "open_b" })).toBeNull();
    expect(baseHandSpec(null)).toBeNull();
  });
  it("ancla: cerca del centro, delante del pecho; posición neutra si la mano dominante no se levanta", () => {
    // el reposo del contrato es en T: se baja el brazo derecho con la rotación (±z) que deja la mano más abajo
    const down = [1.45, -1.45].map((a) => { const p = restPose(); p.rot[BI.rightUpperArm] = rigMath.qaxis([0, 0, 1], a); return p; })
      .sort((a, b) => fk(a).pos[BI.rightHand][1] - fk(b).pos[BI.rightHand][1])[0];
    expect(fk(down).pos[BI.rightHand][1] - fk(down).pos[BI.hips][1]).toBeLessThan(0.2);
    const { at: n, shift: s0 } = baseAnchor([down, down, down, down], "right", "up")!;
    expect(s0).toEqual([0, 0, 0]);
    const ch = fk(down).pos[BI.chest];
    expect(n[0]).toBeCloseTo(ch[0] + 0.04, 6);
    expect(n[2]).toBeCloseTo(ch[2] + 0.25, 6);
    expect(baseAnchor([], "right", "up")).toBeNull();
    // brazo derecho adelante y arriba (hombro flexionado), codo doblado
    const up = restPose();                                   // en T: mano a la altura del hombro
    const { pos } = fk(up);
    const r = baseAnchor([up, up, up, up], "right", "up")!, at = r.at;
    // mano en T, a ~80 cm de la base y a la altura del hombro: demasiado lejos para arrastrar el recorrido
    expect(r.shift).toEqual([0, 0, 0]);
    expect(at).not.toBeNull();
    expect(at[2]).toBeGreaterThanOrEqual(pos[BI.chest][2] + 0.2 - 1e-9);
    expect(at[1]).toBeLessThanOrEqual(pos[BI.chest][1] + 0.12 + 1e-9);
    expect(Math.abs(at[0] - pos[BI.chest][0])).toBeLessThan(0.05);
  });
});
