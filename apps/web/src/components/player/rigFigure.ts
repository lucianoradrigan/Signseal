/**
 * Vista "Simple" (I3): maniquí amable movido por el rig (asl-core/rig). Cada pieza cuelga de la articulación de su
 * hueso (cinemática directa), así que la mano siempre continúa el antebrazo. Proporciones del rig, no de la plantilla.
 * Cara: cejas y boca movidas por los pesos ARKit; ojos con parpadeo procedural (los datos no traen ojos).
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { BONE_INDEX as BI, BONES, fk, FINGERS, type RigPose } from "@signseal/asl-core";

export const SKIN = 0xd8a988, SHIRT = 0x5b2dc4, PANTS = 0x2c2546, HAIR = 0x3a2a22;
const FINGER_R: Record<string, number> = { Thumb: 0.0108, Index: 0.0094, Middle: 0.0097, Ring: 0.0091, Little: 0.008 };

export function createRigFigure(root: THREE.Group) {
  const skin = new THREE.MeshPhysicalMaterial({ color: SKIN, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color(0xffd6c2), sheenRoughness: 0.6 });
  const shirt = new THREE.MeshStandardMaterial({ color: SHIRT, roughness: 0.85 });
  const pants = new THREE.MeshStandardMaterial({ color: PANTS, roughness: 0.9 });
  const hair = new THREE.MeshStandardMaterial({ color: HAIR, roughness: 0.75 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1530, roughness: 0.3 });
  const white = new THREE.MeshStandardMaterial({ color: 0xfbfaf7, roughness: 0.25 });
  const lip = new THREE.MeshStandardMaterial({ color: 0xb4646a, roughness: 0.5 });
  const mouthIn = new THREE.MeshStandardMaterial({ color: 0x4a1f28, roughness: 0.8 });
  const brow = new THREE.MeshStandardMaterial({ color: 0x3e2b22, roughness: 0.8 });
  const mats = [skin, shirt, pants, hair, dark, white, lip, mouthIn, brow];
  const geos: THREE.BufferGeometry[] = [];
  const G = <T extends THREE.BufferGeometry>(g: T) => { geos.push(g); return g; };
  const capsule = G(new THREE.CapsuleGeometry(1, 1, 6, 14));      // cejas
  const cyl = G(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true)); // segmentos: radio r (x, z) y largo L (y)
  const sphere = G(new THREE.SphereGeometry(1, 24, 16));
  const fig = new THREE.Group(); root.add(fig);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = fig) => { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; };

  // segmentos entre dos articulaciones (cápsulas); cada uno se recoloca por frame
  type Seg = { mesh: THREE.Mesh; end: THREE.Mesh; start?: THREE.Mesh; a: number; b: number; r: number };
  const segs: Seg[] = [];
  const mkSeg = (a: number, b: number, r: number, mat: THREE.Material, start = false) =>
    segs.push({ mesh: add(cyl, mat), end: add(sphere, mat), start: start ? add(sphere, mat) : undefined, a, b, r });
  const seg = (a: string, b: string, r: number, mat: THREE.Material) => mkSeg(BI[a], BI[b], r, mat);
  // torso y caderas
  const torso = add(G(new THREE.CapsuleGeometry(0.12, 0.3, 8, 24)), shirt);
  const pelvis = add(G(new RoundedBoxGeometry(0.3, 0.16, 0.18, 4, 0.06)), pants);
  const neck = add(G(new THREE.CylinderGeometry(0.042, 0.05, 0.12, 16)), skin);
  for (const s of ["left", "right"]) {
    seg(`${s}UpperArm`, `${s}LowerArm`, 0.041, skin);
    seg(`${s}LowerArm`, `${s}Hand`, 0.034, skin);
  }
  const sleeves = ["left", "right"].map(() => add(G(new THREE.CylinderGeometry(0.047, 0.05, 1, 18, 1, true)), shirt));
  const shoulderBalls = ["left", "right"].map(() => add(sphere, shirt));
  const elbowBalls = ["left", "right"].map(() => add(sphere, skin));
  // manos: palma redondeada en el marco de la mano + falanges
  const palms = (["left", "right"] as const).map((s) => {
    const g = new THREE.Group(); fig.add(g);
    const sx = s === "left" ? 1 : -1;
    const palm = add(G(new RoundedBoxGeometry(0.088, 0.03, 0.074, 4, 0.013)), skin, g);
    palm.position.set(0.05 * sx, -0.002, 0.002);
    const heel = add(sphere, skin, g); heel.scale.set(0.026, 0.017, 0.03); heel.position.set(0.012 * sx, -0.003, 0.004);
    return { side: s, g };
  });
  for (const s of ["left", "right"]) for (const f of FINGERS) {
    const segN = f === "Thumb" ? ["Metacarpal", "Proximal", "Distal", "Tip"] : ["Proximal", "Intermediate", "Distal", "Tip"];
    for (let k = 0; k < 3; k++) mkSeg(BI[`${s}${f}${segN[k]}`], BI[`${s}${f}${segN[k + 1]}`], FINGER_R[f] * (1 - 0.08 * k), skin, k === 0);
  }
  // cabeza
  const head = new THREE.Group(); fig.add(head);
  const skull = add(sphere, skin, head); skull.scale.set(0.082, 0.102, 0.092); skull.position.set(0, 0.04, 0.008);
  const jaw = add(sphere, skin, head); jaw.scale.set(0.064, 0.056, 0.07); jaw.position.set(0, -0.004, 0.016);
  const hairCap = add(G(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52)), hair, head);
  hairCap.scale.set(0.087, 0.1, 0.097); hairCap.position.set(0, 0.052, -0.004); hairCap.rotation.x = -0.42;
  const ears = [-1, 1].map((sx) => { const e = add(sphere, skin, head); e.scale.set(0.012, 0.021, 0.01); e.position.set(0.083 * sx, 0.036, 0.0); return e; });
  const nose = add(sphere, skin, head); nose.scale.set(0.012, 0.019, 0.015); nose.position.set(0, 0.03, 0.097);
  const eyes = [-1, 1].map((sx) => {
    const g = new THREE.Group(); g.position.set(0.03 * sx, 0.054, 0.09); head.add(g);
    const w = add(sphere, white, g); w.scale.set(0.012, 0.0095, 0.007);
    const i = add(sphere, dark, g); i.scale.set(0.0062, 0.0062, 0.004); i.position.set(0, 0, 0.0048);
    return g;
  });
  const brows = [-1, 1].map((sx) => { const b = add(capsule, brow, head); b.scale.set(0.0036, 0.011, 0.0036); b.rotation.z = Math.PI / 2; b.position.set(0.031 * sx, 0.071, 0.094); return b; });
  const mouth = new THREE.Group(); mouth.position.set(0, -0.004, 0.092); head.add(mouth);
  const lips = add(G(new THREE.TorusGeometry(0.017, 0.0042, 10, 28)), lip, mouth);
  const cavity = add(sphere, mouthIn, mouth); cavity.scale.set(0.015, 0.001, 0.004);

  const qa = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), va = new THREE.Vector3(), vb = new THREE.Vector3(), d = new THREE.Vector3();
  const place = (m: THREE.Object3D, a: number[], b: number[]) => {
    va.set(a[0], a[1], a[2]); vb.set(b[0], b[1], b[2]); d.subVectors(vb, va);
    const L = d.length(); if (L < 1e-6) { m.visible = false; return; }
    m.visible = true; m.position.addVectors(va, vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(up, d.divideScalar(L));
  };

  /** `time` (s) para el parpadeo y la respiración; `still`: sin micro-movimiento (prefers-reduced-motion) */
  const update = (pose: RigPose, time: number, still: boolean) => {
    const breath = still ? 0 : Math.sin(time * Math.PI * 2 / 4.2) * 0.004;
    const p = { ...pose, root: [pose.root[0], pose.root[1] + breath * 0.3, pose.root[2]] as [number, number, number] };
    const { pos, wq } = fk(p);
    const P = (n: string) => pos[BI[n]];
    // segmentos: cilindro entre articulaciones + esfera en el extremo (y en el inicio del primero de cada dedo)
    for (const s of segs) {
      const a = pos[s.a], b = pos[s.b];
      va.set(a[0], a[1], a[2]); vb.set(b[0], b[1], b[2]); d.subVectors(vb, va);
      const L = d.length(); if (L < 1e-6) { s.mesh.visible = false; continue; }
      s.mesh.visible = true; s.mesh.position.addVectors(va, vb).multiplyScalar(0.5);
      s.mesh.quaternion.setFromUnitVectors(up, d.divideScalar(L));
      s.mesh.scale.set(s.r, L, s.r);
      s.end.position.copy(vb); s.end.scale.setScalar(s.r);
      if (s.start) { s.start.position.copy(va); s.start.scale.setScalar(s.r); }
    }
    const hips = P("hips"), nk = P("neck"), ls = P("leftUpperArm"), rs = P("rightUpperArm");
    const chestQ = wq[BI.chest];
    torso.position.set((hips[0] + nk[0]) / 2, (hips[1] + nk[1]) / 2 + 0.02, (hips[2] + nk[2]) / 2 - 0.01);
    torso.quaternion.set(chestQ[0], chestQ[1], chestQ[2], chestQ[3]);
    torso.scale.set(1.2, 1 + breath, 0.7 + breath * 2);
    pelvis.position.set(hips[0], hips[1] - 0.02, hips[2] - 0.005);
    place(neck, nk, P("head"));
    [ls, rs].forEach((s, i) => { shoulderBalls[i].position.set(s[0], s[1], s[2]); shoulderBalls[i].scale.setScalar(0.047); });
    (["left", "right"] as const).forEach((s, i) => {
      const a = P(`${s}UpperArm`), b = P(`${s}LowerArm`);
      va.set(a[0], a[1], a[2]); vb.set(b[0], b[1], b[2]); d.subVectors(vb, va); const L = d.length(); d.divideScalar(L);
      sleeves[i].quaternion.setFromUnitVectors(up, d);
      sleeves[i].position.copy(va).addScaledVector(d, L * 0.2); sleeves[i].scale.set(1, L * 0.42, 1);
      elbowBalls[i].position.set(b[0], b[1], b[2]); elbowBalls[i].scale.setScalar(0.037);
    });
    for (const h of palms) {
      const hp = P(`${h.side}Hand`), q = wq[BI[`${h.side}Hand`]];
      h.g.position.set(hp[0], hp[1], hp[2]); h.g.quaternion.set(q[0], q[1], q[2], q[3]);
    }
    const hq = wq[BI.head], hpz = P("head");
    head.position.set(hpz[0], hpz[1], hpz[2]); qa.set(hq[0], hq[1], hq[2], hq[3]); head.quaternion.copy(qa);
    // cara
    const w = pose.face;
    const blinkPhase = still ? 0 : (time % 4.3) / 4.3;
    const blink = blinkPhase > 0.965 ? 0.12 : 1;
    eyes.forEach((e) => { e.scale.set(1, blink, 1); });
    [w.browOuterUp_R ?? 0, w.browOuterUp_L ?? 0].forEach((u, i) => {
      const down = i === 0 ? w.browDown_R ?? 0 : w.browDown_L ?? 0, inner = w.browInnerUp ?? 0;
      brows[i].position.y = 0.071 + 0.011 * Math.max(u, inner * 0.8) - 0.007 * down;
      brows[i].rotation.z = Math.PI / 2 + (i === 0 ? -1 : 1) * (0.18 * inner - 0.15 * down);
    });
    const open = w.jawOpen ?? 0, pucker = Math.max(w.mouthPucker ?? 0, w.mouthFunnel ?? 0), stretch = Math.max(w.mouthStretch_L ?? 0, w.mouthStretch_R ?? 0);
    const smile = ((w.mouthSmile_L ?? 0) + (w.mouthSmile_R ?? 0)) / 2;
    lips.scale.set(1 + 0.35 * stretch + 0.15 * smile - 0.38 * pucker, 0.32 + 1.3 * open + 0.3 * pucker, 1);
    cavity.scale.set(0.015 * (1 - 0.35 * pucker), 0.001 + 0.014 * open, 0.004);
    jaw.position.y = -0.004 - 0.012 * open;
    mouth.position.y = -0.004 - 0.006 * open + 0.002 * smile;
  };
  const dispose = () => { geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); root.remove(fig); };
  return { update, dispose, group: fig };
}

/** huesos usados por el contrato (para comprobar en tests que el maniquí y el GLB comparten nombres) */
export const RIG_BONE_NAMES = BONES.map((b) => b.name);
