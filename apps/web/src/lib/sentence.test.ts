import { BONE_INDEX, BONES, fk, FR, type Frames, idlePose, rigMath, type RigPose, solveArm } from "@signseal/asl-core";
import { describe, expect, it } from "vitest";
import { applyMarks, browsOnly, buildSentence, calmHead, markWeight, restArm, RHYTHM, strokeOf, turnHead } from "./sentence";
import type { PlayerClip } from "./playerPoses";

const at = (p: RigPose, n: string) => fk(p).pos[BONE_INDEX[n]], dist = (a: number[], b: number[]) => Math.hypot(...a.map((x, i) => x - b[i]));
const enCara = () => { const p = idlePose(), h = at(p, "head"); solveArm(p, "right", [h[0] - 0.09, h[1] - 0.02, h[2] + 0.12], [-0.3, -1, 0]); return p; };

describe("marcadores por cuadro", () => {
  const P = Array.from({ length: 60 }, idlePose), M = applyMarks(P, [{ preset: "nmm_yes_no_question", a: 20, b: 40 }]);
  it("suben antes del tramo, se sostienen y bajan; fuera no hay nada", () => {
    expect([0, 13, 20, 30, 39, 46].map((t) => +markWeight(t, 20, 40).toFixed(2))).toEqual([0, 0, 1, 1, 1, 0]);
    expect(M[0].face.browInnerUp).toBe(0); expect(M[30].face).toMatchObject({ browInnerUp: 0.8, browOuterUp_L: 0.8, browOuterUp_R: 0.8 }); expect(M[59].face.browInnerUp).toBe(0);
  });
  it("cubre también una expresión que dura toda la oración", () => { const T = applyMarks(P, [{ preset: "nmm_yes_no_question", a: 0, b: 60 }]); expect(T.every((p) => p.face.browInnerUp === 0.8)).toBe(true); });
  it("dependen solo del cuadro: calcularlos otra vez da lo mismo, y no tocan las poses de entrada", () => {
    expect(applyMarks(P, [{ preset: "nmm_yes_no_question", a: 20, b: 40 }])[30]).toEqual(M[30]); expect(P[30].face.browInnerUp ?? 0).toBe(0);
  });
  it("la negación mueve la cabeza a los lados", () => { const N = applyMarks(P, [{ preset: "nmm_negation", a: 0, b: 60 }]).map((p) => at(p, "head")[0] + rigMath.qrot(fk(p).wq[BONE_INDEX.head], [0, 0, 0.1])[0]); expect(Math.max(...N)).toBeGreaterThan(0.01); expect(Math.min(...N)).toBeLessThan(-0.01); });
});

describe("girar la cabeza", () => {
  const p = enCara(), q = turnHead(p, { pitch: 8, yaw: 10, roll: 0 });
  const enCabeza = (x: RigPose) => { const f = fk(x), i = BONE_INDEX.head; return rigMath.qrot(rigMath.qinv(f.wq[i]), rigMath.sub(f.pos[BONE_INDEX.rightHand], f.pos[i])); };
  it("la mano en la cara la sigue y la otra no se mueve", () => { expect(dist(enCabeza(p), enCabeza(q))).toBeLessThan(0.002); expect(dist(at(p, "rightHand"), at(q, "rightHand"))).toBeGreaterThan(0.01); expect(dist(at(p, "leftHand"), at(q, "leftHand"))).toBeLessThan(1e-6); });
  it("inclina la cara hacia adelante", () => { const nariz = (x: RigPose) => rigMath.add(at(x, "head"), rigMath.qrot(fk(x).wq[BONE_INDEX.head], [0, 0.03, 0.1])); expect(nariz(turnHead(p, { pitch: 8, yaw: 0, roll: 0 }))[1]).toBeLessThan(nariz(p)[1]); });
  it("calmar la cabeza quita casi todo el giro del clip, y la mano en la cara va con ella", () => {
    const idle = idlePose(), giro = (x: RigPose) => { const d = rigMath.qmul(fk(x).wq[BONE_INDEX.neck], rigMath.qinv(fk(idle).wq[BONE_INDEX.neck])); return 2 * Math.acos(Math.min(1, Math.abs(d[3]))); };
    const c = calmHead(q, idle); expect(giro(c)).toBeLessThan(0.4 * giro(q)); expect(dist(enCabeza(q), enCabeza(c))).toBeLessThan(0.002);
  });
  it("los huesos no se estiran", () => { for (const [i, b] of BONES.entries()) if (b.parent >= 0) expect(dist(fk(q).pos[i], fk(q).pos[b.parent])).toBeCloseTo(rigMath.len(b.offset), 5); });
});

describe("unir señas", () => {
  const subeYBaja = Array.from({ length: 40 }, (_, t) => { const k = Math.max(0, Math.min(1, t / 10, (39 - t) / 10)), p = idlePose(), h = at(p, "rightHand"); solveArm(p, "right", [h[0], h[1] + 0.4 * k, h[2] + 0.25 * k], [-0.3, -1, 0]); return p; });
  it("recorta la subida y la bajada de las manos", () => { const [a, b] = strokeOf(subeYBaja, at(idlePose(), "rightHand")[1]); expect(a).toBeGreaterThan(5); expect(a).toBeLessThan(12); expect(b).toBeGreaterThan(28); expect(b).toBeLessThan(36); });
  it("el brazo que no seña se queda en el reposo todo el tramo, y el que sí seña no se toca", () => {
    const idle = idlePose(), h = at(idle, "leftHand"), con = (alto: number) => subeYBaja.map((p, t) => { const q = { ...p, rot: p.rot.map((r) => [...r] as typeof r) }, k = Math.min(1, t / 20); solveArm(q, "left", [h[0], h[1] + alto * k, h[2] + 0.1 * k], [0.3, -1, 0]); return q; });
    const asoma = restArm(con(0.1), idle); asoma.forEach((p, i) => { expect(dist(at(p, "leftHand"), h)).toBeLessThan(1e-6); expect(dist(at(p, "rightHand"), at(subeYBaja[i], "rightHand"))).toBeLessThan(1e-6); });
    const ayuda = con(0.3); expect(restArm(ayuda, idle)).toBe(ayuda);
  });
  const clip = (label: string): PlayerClip => ({ label, kind: "sign", id: label, frames: new Float32Array(30 * FR).fill(NaN) as Frames, aspect: 1, fps: 30 });
  it("tramos seguidos, un cuadro por pose, y la última seña de una pregunta se sostiene", () => {
    const q = (hold: boolean) => buildSentence([{ clips: [clip("a")], cut: [5, 20] }, { clips: [clip("b")], cut: [5, 25] }], null, [{ preset: "nmm_yes_no_question", from: 0, to: 1 }], hold), { sequence: s, unit, marks } = q(true);
    expect(unit).toEqual([0, 1]); expect(s.segments[0].start).toBe(0); for (let i = 1; i < s.segments.length; i++) expect(s.segments[i].start).toBe(s.segments[i - 1].end);
    expect(s.segments.at(-1)!.end).toBe(s.poses.length); expect(s.frames.length / FR).toBe(s.poses.length); expect(s.slide).toHaveLength(s.poses.length);
    expect(s.poses.length - q(false).sequence.poses.length).toBe(RHYTHM.hold - 4); expect(marks[0]).toMatchObject({ a: RHYTHM.rest, b: s.poses.length - RHYTHM.rest });
  });
  it("la prueba a ciegas solo cambia la cara: ni la cabeza ni las manos dan la respuesta", () => {
    const plan = buildSentence([{ clips: [clip("a")], cut: [5, 25] }], null, []), mid = Math.floor(plan.bare.length / 2), [up, down, still] = (["up", "down", "still"] as const).map((b) => browsOnly(plan, b).poses);
    for (const p of [up, down, still]) p.forEach((x, t) => expect(x.rot).toBe(plan.bare[t].rot));
    expect(up[mid].face.browInnerUp).toBeGreaterThan(0.5); expect(down[mid].face.browDown_L).toBeGreaterThan(0.5); expect(still[mid].face.browInnerUp).toBe(0); expect(still[mid].face.browDown_L).toBe(0);
  });
});
