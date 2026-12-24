import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { BONE_INDEX as BI, fk, restPose, rigMath, type RigPose } from "@signseal/asl-core";
const qaxis = rigMath.qaxis;
import { createAvatarController } from "./controller";
import { computeFraming, HAIR_AIR, highestHand } from "./scene";
import { ARKIT_52, HAND_SHAPES, parseHeadMotion, PRESETS, toArkit } from "./spec";
import { syntheticModel } from "./synthetic";
import { makeRetarget } from "./retarget";
import { OPEN_8 } from "./baseHand";

const W = (m: ReturnType<typeof syntheticModel>, n: string) => m.bones.get(n)!.getWorldPosition(new THREE.Vector3());
const ctl = (o: Parameters<typeof syntheticModel>[0] = {}, log = vi.fn()) => {
  const model = syntheticModel({ apose: true, morphs: ARKIT_52, ...o });
  const c = createAvatarController(model, { log, random: () => 0.5 });
  c.setIdle(false);
  return { model, c, log };
};
const run = (c: ReturnType<typeof ctl>["c"], s: number) => { for (let t = 0; t < s - 1e-9; t += 1 / 60) c.update(1 / 60); };

describe("mapa de huesos", () => {
  it("sin mapa: encuentra los nombres VRM y no falta ninguno de los requeridos", () => {
    const m = syntheticModel();
    expect(m.missingBones).toEqual([]);
    expect(m.bones.get("leftThumbMetacarpal")).toBeDefined();
  });
  it("con bone_map.json: nombre canónico → real; lo que no se encuentra se informa", () => {
    const names = (c: string) => (c === "hips" ? "J_Bip_C_Hips" : c === "head" ? "J_Bip_C_Head" : c);
    const m = syntheticModel({ names, boneMap: { hips: "J_Bip_C_Hips", head: "J_Bip_C_Head" } });
    expect(m.bones.get("hips")!.name).toBe("J_Bip_C_Hips");
    expect(m.missingBones).toEqual([]);
    const sinMapa = syntheticModel({ names });
    expect(sinMapa.missingBones).toEqual(["hips", "head"]);
  });
});

describe("retarget del solver de I3 (contrato → huesos VRM, reposo en A)", () => {
  it("la pose del contrato llega con las mismas direcciones de hueso aunque el reposo sea A", () => {
    const m = syntheticModel({ apose: true });
    const rt = makeRetarget(m.root, m.bones);
    const p: RigPose = restPose();
    p.rot[BI.leftUpperArm] = qaxis([0, 0, 1], -1.0);
    p.rot[BI.leftLowerArm] = qaxis([0, 1, 0], 0.8);
    p.rot[BI.leftIndexProximal] = qaxis([0, 0, 1], -1.2);
    rt.apply(p); m.root.updateMatrixWorld(true);
    const F = fk(p).pos;
    const dir = (a: string, b: string) => W(m, b).sub(W(m, a)).normalize();
    const dirC = (a: string, b: string) => new THREE.Vector3(...F[BI[b]]).sub(new THREE.Vector3(...F[BI[a]])).normalize();
    for (const [a, b] of [["leftUpperArm", "leftLowerArm"], ["leftLowerArm", "leftHand"], ["leftIndexProximal", "leftIndexIntermediate"]])
      expect(dir(a, b).dot(dirC(a, b))).toBeGreaterThan(0.999);
  });
  it("las caras del solver (_L/_R) se leen como ARKit", () => {
    expect(toArkit("eyeBlink_L")).toBe("eyeBlinkLeft");
    expect(toArkit("mouthSmile_R")).toBe("mouthSmileRight");
    expect(toArkit("jawOpen")).toBe("jawOpen");
    const { c } = ctl();
    const p = restPose(); p.face = { browDown_L: 0.7 };
    c.setSignPose(p); c.update(1 / 60);
    expect(c.blendshape("browDownLeft")).toBeCloseTo(0.7);
  });
});

describe("blendshapes", () => {
  it("interpolación suave (smoothstep) hasta el valor en `ms`", () => {
    const { c } = ctl();
    expect(c.setBlendshape("jawOpen", 1, { ms: 100 })).toBe(true);
    c.update(0.05); expect(c.blendshape("jawOpen")).toBeCloseTo(0.5, 2);
    c.update(0.06); expect(c.blendshape("jawOpen")).toBe(1);
    c.setBlendshapes({ jawOpen: 0, cheekPuff: 0.6 }, { ms: 0 }); c.update(0.001);
    expect(c.blendshape("jawOpen")).toBe(0); expect(c.blendshape("cheekPuff")).toBeCloseTo(0.6);
  });
  it("nombres que el modelo no tiene: se ignoran y se registran una sola vez", () => {
    const { c, log } = ctl({ morphs: ["jawOpen"] });
    expect(c.missingBlendshapes).toHaveLength(51);
    expect(c.setBlendshape("cheekPuff", 1)).toBe(false);
    expect(c.setBlendshape("cheekPuff", 1)).toBe(false);
    expect(c.setBlendshape("noExiste", 1)).toBe(false);
    expect(log).toHaveBeenCalledTimes(2);
  });
  it("alias _L/_R (GLB de I4) cuentan como el nombre ARKit", () => {
    const { c } = ctl({ morphs: ["eyeBlink_L", "eyeBlink_R"] });
    expect(c.availableBlendshapes).toEqual(["eyeBlinkLeft", "eyeBlinkRight"]);
  });
});

describe("presets y capas", () => {
  it("nmm_yes_no_question: cejas arriba y cabeza 8° hacia abajo", () => {
    const { c, model } = ctl();
    const nose0 = new THREE.Vector3(0, 0, 1).applyQuaternion(model.bones.get("head")!.getWorldQuaternion(new THREE.Quaternion()));
    c.applyPreset("nmm_yes_no_question", { ms: 100 }); run(c, 0.2);
    expect(c.blendshape("browInnerUp")).toBeCloseTo(0.8);
    const nose = new THREE.Vector3(0, 0, 1).applyQuaternion(model.bones.get("head")!.getWorldQuaternion(new THREE.Quaternion()));
    expect(nose.angleTo(nose0) * 180 / Math.PI).toBeCloseTo(8, 0);
    expect(nose.y).toBeLessThan(nose0.y);
  });
  it("holdMs: después vuelve al neutro", () => {
    const { c } = ctl();
    c.applyPreset("mouth_PUFF", { ms: 100, holdMs: 200 }); run(c, 0.15);
    expect(c.blendshape("cheekPuff")).toBeCloseTo(1);
    run(c, 0.4); expect(c.blendshape("cheekPuff")).toBe(0);
  });
  it("mouth_PAH: presión y a los 120 ms suelta (jawOpen + funnel)", () => {
    const { c } = ctl();
    c.applyPreset("mouth_PAH", { ms: 40 }); run(c, 0.08);
    expect(c.blendshape("mouthPressLeft")).toBeCloseTo(0.5);
    run(c, 0.2); expect(c.blendshape("mouthPressLeft")).toBe(0); expect(c.blendshape("jawOpen")).toBeCloseTo(0.4);
  });
  it("movimiento de cabeza del texto del spec (negación, afirmación)", () => {
    const neg = parseHeadMotion(PRESETS.nmm_negation.head_motion)!, aff = parseHeadMotion(PRESETS.nmm_affirmation.head_motion)!;
    expect(neg(0.1).yaw).toBeCloseTo(15 * Math.sin(2 * Math.PI * 2.5 * 0.1));
    expect(aff(0.25).pitch).toBeCloseTo(12);
    expect(aff(0).pitch).toBeCloseTo(0);
  });
  it("el idle nunca pisa una capa superior y se atenúa al 20 % con un preset (vuelve en 400 ms)", () => {
    const { c } = ctl();
    c.setIdle(true);
    run(c, 0.5); expect(c.idleWeight).toBe(1);
    c.setBlendshape("eyeBlinkLeft", 0.3, { ms: 0 });
    for (let k = 0; k < 600; k++) { c.update(1 / 60); expect(c.blendshape("eyeBlinkLeft")).toBeCloseTo(0.3); }
    expect(c.idleWeight).toBeCloseTo(0.2);
    c.setBlendshape("eyeBlinkLeft", 0, { ms: 0 }); c.update(1 / 60);
    run(c, 0.42); expect(c.idleWeight).toBe(1);
  });
  it("parpadeo del idle: cierra los dos ojos 150 ms cada 2–6 s", () => {
    const { c } = ctl();
    c.setIdle(true);
    let max = 0, closedFrames = 0;
    for (let k = 0; k < 60 * 8; k++) { c.update(1 / 60); const v = c.blendshape("eyeBlinkLeft")!; max = Math.max(max, v); if (v > 0.01) closedFrames++; expect(c.blendshape("eyeBlinkRight")).toBe(v); }
    expect(max).toBeGreaterThan(0.95);
    expect(closedFrames).toBeLessThan(30);
  });
});

describe("manos", () => {
  const tip = (model: ReturnType<typeof syntheticModel>, side: string, f: string) => W(model, `${side}${f}Distal`);
  it("A_fist: las yemas se acercan a la palma; 5_open las aleja", () => {
    const { c, model } = ctl();
    const palmC = () => W(model, "leftHand").lerp(W(model, "leftMiddleProximal"), 0.6);
    const d0 = tip(model, "left", "Index").distanceTo(palmC());
    c.setHandShape("left", "A_fist", { ms: 0 }); c.update(1 / 60);
    const d1 = tip(model, "left", "Index").distanceTo(palmC());
    expect(d1).toBeLessThan(d0 * 0.6);
    c.setHandShape("left", "5_open", { ms: 0 }); c.update(1 / 60);
    expect(tip(model, "left", "Index").distanceTo(palmC())).toBeGreaterThan(d0 * 0.95);
  });
  it("flexión hacia la palma en las dos manos (palma del reposo hacia −Y)", () => {
    for (const side of ["left", "right"]) {
      const { c, model } = ctl({ apose: false });
      const y0 = tip(model, side, "Middle").y;
      c.setHandShape(side as "left", { thumb: [0, 0, 0, 0], index: [0, 0, 0, 0], middle: [60, 0, 0, 0], ring: [0, 0, 0, 0], little: [0, 0, 0, 0] }, { ms: 0 }); c.update(1 / 60);
      expect(tip(model, side, "Middle").y).toBeLessThan(y0 - 0.02);
    }
  });
  it("F y O: la IK corta acerca el pulgar al índice más que los ángulos solos, y lo suelta al cambiar de forma", () => {
    for (const shape of ["F_ok", "O_round"]) {
      const { c, model } = ctl();
      const gap = () => tip(model, "right", "Thumb").distanceTo(tip(model, "right", "Index"));
      c.setHandShape("right", { ...HAND_SHAPES[shape] }, { ms: 0 }); c.update(1 / 60);   // mismos ángulos, sin contacto
      const g0 = gap();
      c.setHandShape("right", shape, { ms: 0 }); c.update(1 / 60);
      expect(gap()).toBeLessThan(g0 * 0.7);
      c.setHandShape("right", "5_open", { ms: 0 }); c.update(1 / 60);
      expect(gap()).toBeGreaterThan(g0);
    }
  });
  it("alcance (I7): con una pose de seña corrige el brazo hacia el punto equivalente; noReach lo desactiva", () => {
    const pose = restPose();
    const a = ctl(), b = ctl({}, vi.fn());
    const off = createAvatarController(syntheticModel(), { noReach: true, random: () => 0.5 });
    expect(a.c.reach.on).toBe(true);
    a.c.setSignPose(pose); a.c.update(1 / 60); off.setSignPose(pose); off.update(1 / 60);
    expect(a.c.reach.last.right).not.toBeNull();
    expect(off.reach.last.right).toBeNull();
    void b;
  });
  it("mano base (I7): la muñeca izquierda va delante del pecho con la palma arriba y se suelta con null", () => {
    const { c, model } = ctl();
    c.setSignPose(restPose()); c.update(1 / 60);
    const w0 = W(model, "leftHand");
    c.setBaseHand({ side: "left", at: [0.02, 1.25, 0.28], palm: "up", shape: "B_flat" }, 0);
    for (let i = 0; i < 3; i++) c.update(1 / 60);
    const w1 = W(model, "leftHand");
    expect(w1.z).toBeGreaterThan(w0.z + 0.1);                 // delante del cuerpo
    expect(Math.abs(w1.y - 1.25)).toBeLessThan(0.08);          // a la altura pedida (cuerpo sintético ≈ contrato)
    expect(c.baseHand?.palm).toBe("up");
    c.setBaseHand(null, 0); for (let i = 0; i < 3; i++) c.update(1 / 60);
    expect(W(model, "leftHand").distanceTo(w0)).toBeLessThan(0.03);
  });
  it("seña armada (TOUCH): la yema del medio derecho baja sobre el dorso de la mano base izquierda", () => {
    const { c, model } = ctl();
    c.setSignPose(restPose());
    c.setBaseHand({ side: "left", at: [0.03, 1.25, 0.27], palm: "down", shape: "B_flat", dom: { shape: OPEN_8, finger: "middle", palm: "down", taps: 2 } }, 0);
    c.setBaseProgress(0.2);                                     // fin de la entrada, antes del primer toque: contacto
    for (let i = 0; i < 20; i++) c.update(1 / 60);
    const baseC = W(model, "leftHand").lerp(W(model, "leftMiddleProximal"), 0.6);
    const mt = W(model, "rightMiddleDistal");
    expect(mt.y).toBeGreaterThan(baseC.y);                      // por encima del dorso
    expect(mt.distanceTo(baseC)).toBeLessThan(0.09);
    c.setBaseHand(null, 0); for (let i = 0; i < 3; i++) c.update(1 / 60);
    expect(c.baseHand).toBeNull();
  });
  it("límites articulares del spec: se recortan y se informa", () => {
    const { c, log } = ctl();
    const r = c.setHandShape("right", { thumb: [0, 0, 0, 0], index: [120, 0, 0, 40], middle: [0, 130, 0, 0], ring: [0, 0, 0, 0], little: [0, 0, 0, 0] }, { ms: 0 });
    expect(r.clipped).toEqual(["index[0]: 120→95", "index[3]: 40→20", "middle[1]: 130→110"]);
    expect(log).toHaveBeenCalled();
  });
  it("interpolación entre formas", () => {
    const { c, model } = ctl();
    c.setHandShape("left", "B_flat", { ms: 0 }); c.update(1 / 60);
    const a = tip(model, "left", "Index");
    c.setHandShape("left", "A_fist", { ms: 200 }); c.update(0.1);
    const mid = tip(model, "left", "Index");
    c.update(0.15);
    const b = tip(model, "left", "Index");
    expect(mid.distanceTo(a)).toBeGreaterThan(0.005); expect(mid.distanceTo(b)).toBeGreaterThan(0.005);
  });
  it("abducción absoluta: con B_flat los dedos quedan casi paralelos al medio aunque el reposo los separe", () => {
    const { c, model } = ctl();
    // ángulo en el plano de la palma (sin la componente del arco palmar)
    const nrm = new THREE.Vector3().crossVectors(W(model, "leftMiddleProximal").sub(W(model, "leftHand")), W(model, "leftIndexProximal").sub(W(model, "leftLittleProximal"))).normalize();
    const dir = (f: string) => { const d = W(model, `left${f}Intermediate`).sub(W(model, `left${f}Proximal`)); return d.sub(nrm.clone().multiplyScalar(d.dot(nrm))).normalize(); };
    c.setHandShape("left", "B_flat", { ms: 0 }); c.update(1 / 60);
    const b = dir("Little").angleTo(dir("Middle")) * 180 / Math.PI;          // B_flat: meñique a 6°
    expect(Math.abs(b - 6)).toBeLessThan(2.5);
    c.setHandShape("left", "5_open", { ms: 0 }); c.update(1 / 60);
    expect(dir("Little").angleTo(dir("Middle")) * 180 / Math.PI).toBeCloseTo(20, 0);
    expect(dir("Index").angleTo(dir("Middle")) * 180 / Math.PI).toBeCloseTo(15, 0);
  });
  it("las 9 formas de prueba se aplican sin recortes", () => {
    const { c } = ctl();
    for (const k of Object.keys(HAND_SHAPES)) expect(c.setHandShape("left", k).clipped).toEqual([]);
  });
});

describe("IK de brazo", () => {
  it("la muñeca llega al objetivo alcanzable (< 1 mm) y el codo queda atrás-abajo", () => {
    const { c, model } = ctl();
    const S = W(model, "rightUpperArm");
    const T = S.clone().add(new THREE.Vector3(0.12, -0.15, 0.3));
    c.setArmTarget("right", T, { ms: 0 }); c.update(1 / 60);
    expect(W(model, "rightHand").distanceTo(T)).toBeLessThan(0.001);
    const E = W(model, "rightLowerArm");
    expect(E.y).toBeLessThan(Math.max(S.y, T.y));
  });
  it("objetivo fuera de alcance: brazo estirado hacia él; flexión de codo ≤ 150°", () => {
    const { c, model } = ctl();
    const S = W(model, "leftUpperArm");
    c.setArmTarget("left", S.clone().add(new THREE.Vector3(2, 0, 0)), { ms: 0 }); c.update(1 / 60);
    const d = W(model, "leftHand").sub(S).normalize();
    expect(d.x).toBeGreaterThan(0.999);
    c.setArmTarget("left", S.clone().add(new THREE.Vector3(0, -0.01, 0.01)), { ms: 0 }); c.update(1 / 60);
    const u = W(model, "leftLowerArm").sub(S).normalize(), l = W(model, "leftHand").sub(W(model, "leftLowerArm")).normalize();
    expect(u.angleTo(l) * 180 / Math.PI).toBeLessThanOrEqual(150.5);
  });
  it("orientación de la palma: la pronación se reparte 60 % antebrazo / 40 % muñeca", () => {
    const { c, model } = ctl();
    const S = W(model, "rightUpperArm");
    const T = S.clone().add(new THREE.Vector3(-0.1, -0.2, 0.3));
    c.setArmTarget("right", T, { ms: 0 }); c.update(1 / 60);
    const la = model.bones.get("rightLowerArm")!, hd = model.bones.get("rightHand")!;
    const qLa0 = la.getWorldQuaternion(new THREE.Quaternion()), qH0 = hd.getWorldQuaternion(new THREE.Quaternion());
    const f = W(model, "rightHand").sub(W(model, "rightLowerArm")).normalize();
    // palma deseada: la actual girada 70° alrededor del antebrazo
    const n0 = new THREE.Vector3().crossVectors(W(model, "rightMiddleProximal").sub(W(model, "rightHand")), W(model, "rightIndexProximal").sub(W(model, "rightLittleProximal"))).normalize().negate();
    const want = n0.clone().applyAxisAngle(f, 70 * Math.PI / 180);
    c.setArmTarget("right", T, { ms: 0, palmNormal: want }); c.update(1 / 60);
    expect(c.lastArm.right!.twistDeg).toBeCloseTo(70, 0);
    const dLa = la.getWorldQuaternion(new THREE.Quaternion()).multiply(qLa0.invert()), dH = hd.getWorldQuaternion(new THREE.Quaternion()).multiply(qH0.invert());
    const ang = (q: THREE.Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180 / Math.PI;
    expect(ang(dLa)).toBeCloseTo(42, 0);
    expect(ang(dH)).toBeCloseTo(70, 0);
    const n1 = new THREE.Vector3().crossVectors(W(model, "rightMiddleProximal").sub(W(model, "rightHand")), W(model, "rightIndexProximal").sub(W(model, "rightLittleProximal"))).normalize().negate();
    expect(n1.dot(want)).toBeGreaterThan(0.99);
    expect(W(model, "rightHand").distanceTo(T)).toBeLessThan(0.001);
  });
});

describe("seña", () => {
  it("playSign con poses del rig: avanza a 30 fps y termina; el idle baja al 20 % mientras dura", async () => {
    const { c, model } = ctl();
    c.setIdle(true);
    const a = restPose(), b = restPose(); b.rot[BI.rightUpperArm] = qaxis([0, 0, 1], -1.2);   // brazo derecho arriba
    const done = vi.fn();
    void c.playSign([a, ...Array.from({ length: 29 }, () => b)]).then(done);
    run(c, 0.5);
    expect(c.idleWeight).toBeCloseTo(0.2);
    const yMid = W(model, "rightHand").y;
    run(c, 0.6); await Promise.resolve();
    expect(done).toHaveBeenCalled();
    expect(yMid).toBeGreaterThan(W(model, "rightHand").y);
  });
  it("playSign con un AnimationClip del GLB", async () => {
    const { c, model } = ctl();
    const name = model.bones.get("head")!.name;
    const clip = new THREE.AnimationClip("nod", 0.5, [new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, [0, 0.5], [0, 0, 0, 1, ...new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.3).toArray()])]);
    const done = vi.fn();
    void c.playSign(clip).then(done);
    run(c, 0.3);
    expect(model.bones.get("head")!.quaternion.x).toBeGreaterThan(0.05);
    run(c, 0.4); await Promise.resolve();
    expect(done).toHaveBeenCalled();
  });
});

describe("encuadre", () => {
  it("desde la cintura hasta 12 % sobre el pelo; la cabeza en el tercio superior; codos dentro", () => {
    const model = syntheticModel({ apose: true });
    const f = computeFraming(model, 4 / 3);
    const cam = new THREE.PerspectiveCamera(f.fov, 4 / 3, 0.01, 20); cam.position.copy(f.position); cam.lookAt(f.target); cam.updateMatrixWorld(true);
    const ndc = (p: THREE.Vector3) => p.clone().project(cam);
    const head = ndc(W(model, "head")), hips = ndc(W(model, "hips"));
    expect(head.y).toBeGreaterThan(1 / 3); expect(head.y).toBeLessThan(1);
    expect(hips.y).toBeGreaterThan(-1.05); expect(hips.y).toBeLessThan(-0.8);
    for (const s of ["leftLowerArm", "rightLowerArm"]) expect(Math.abs(ndc(W(model, s)).x)).toBeLessThan(1);
  });
  // I8 (T04): en los avatares activos la caja de la geometría queda 14 cm sobre el pelo y sobraba aire arriba
  it("el pelo se mide con el esqueleto aplicado, no con la geometría sin deformar", () => {
    const model = syntheticModel({ apose: true }), head = model.bones.get("head")!, y = W(model, "head").y;
    // un vértice del pelo: en la geometría está 0,5 sobre la cabeza; el esqueleto lo deja a 0,2
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, y, 0, 0.1, y, 0, 0, y + 0.5, 0], 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Array(12).fill(0), 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
    const pelo = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial());
    model.root.add(pelo); model.root.updateMatrixWorld(true);
    pelo.bind(new THREE.Skeleton([head as THREE.Bone], [new THREE.Matrix4().makeTranslation(0, y + 0.3, 0).invert()]), new THREE.Matrix4());
    expect(computeFraming(model, 4 / 3).top).toBeCloseTo(y + 0.2, 4);
  });
  it("si la mano sube más que el pelo, el cuadro se abre hasta incluirla", () => {
    const model = syntheticModel({ apose: true });
    const base = computeFraming(model, 4 / 3), alto = base.top + 0.4;
    expect(computeFraming(model, 4 / 3, 0, base.top - 0.2)).toEqual(base);           // mano baja: igual que siempre
    const f = computeFraming(model, 4 / 3, 0, alto);
    const cam = new THREE.PerspectiveCamera(f.fov, 4 / 3, 0.01, 20); cam.position.copy(f.position); cam.lookAt(f.target); cam.updateMatrixWorld(true);
    expect(new THREE.Vector3(0, alto, 0).project(cam).y).toBeLessThan(1);
    expect(new THREE.Vector3(0, alto, 0).applyMatrix4(cam.matrixWorldInverse).z).toBeLessThan(0);
  });
  it("Man lleva algo menos de aire sobre el pelo (P-29), siempre dentro del 12 % ± 2 de la especificación", () => {
    const model = syntheticModel({ apose: true });
    for (const air of Object.values(HAIR_AIR)) {
      const f = computeFraming(model, 4 / 3, 0, -Infinity, air), alto = (f.target.y - f.bottom) * 2;
      expect((f.bottom + alto - f.top) / alto).toBeCloseTo(air, 5); expect(air).toBeGreaterThan(0.1); expect(air).toBeLessThan(0.14);
    }
    expect(computeFraming(model, 4 / 3)).toEqual(computeFraming(model, 4 / 3, 0, -Infinity, HAIR_AIR.woman));
  });
  it("highestHand: la altura de la mano más alta del clip", () => {
    const model = syntheticModel({ apose: true }), c = createAvatarController(model, { log: () => {} });
    expect(highestHand(model, c, [])).toBe(-Infinity);
    const abajo = highestHand(model, c, [restPose()]);
    expect(abajo).toBeLessThan(W(model, "head").y);
  });
});
