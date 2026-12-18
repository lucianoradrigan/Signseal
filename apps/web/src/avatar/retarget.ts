/**
 * Pose del contrato (asl-core, nombres VRM 1.0) → huesos de un GLB. Extraído de glbAvatar.ts (I3/I4) para que el visor
 * I6 y los avatares anteriores usen la misma corrección de reposo. Para cada hueso: rotación de mundo
 * W_b = D_b · C_b⁻¹ · Wr_b. D_b es la rotación de mundo del contrato (fk); C_b, la corrección de reposo (lleva la base
 * dirección + palma del contrato a la del GLB); Wr_b, el reposo del hueso en el GLB. Tronco, cuello y cabeza conservan
 * el reposo del GLB (C = identidad). Solo usa posiciones de articulaciones, así que el "roll" de los huesos no importa.
 */
import * as THREE from "three";
import { BONE_INDEX as BI, BONES, fk, restPose, type RigPose } from "@signseal/asl-core";

export interface Retarget {
  /** escribe las rotaciones locales de todos los huesos del esqueleto según la pose */
  apply(pose: RigPose): void;
  /** reposo del GLB por nombre canónico */
  restLocal: Map<string, THREE.Quaternion>; restW: Map<string, THREE.Quaternion>; restP: Map<string, THREE.Vector3>;
  corrected: number;
}

/** `bones`: nombre canónico (VRM) → hueso real (después de aplicar bone_map.json, si hay) */
export function makeRetarget(root: THREE.Object3D, bones: Map<string, THREE.Bone>): Retarget {
  root.updateMatrixWorld(true);
  const canon = new Map<THREE.Bone, string>();
  for (const [n, b] of bones) canon.set(b, n);
  const order: THREE.Bone[] = [];
  root.traverse((o) => { if ((o as THREE.Bone).isBone) order.push(o as THREE.Bone); });
  const restOwn = new Map<THREE.Bone, THREE.Quaternion>();
  for (const b of order) restOwn.set(b, b.quaternion.clone());
  const restLocal = new Map<string, THREE.Quaternion>(), restW = new Map<string, THREE.Quaternion>(), restP = new Map<string, THREE.Vector3>();
  for (const [n, b] of bones) { restLocal.set(n, b.quaternion.clone()); restW.set(n, b.getWorldQuaternion(new THREE.Quaternion())); restP.set(n, b.getWorldPosition(new THREE.Vector3())); }

  const C = new Map<string, THREE.Quaternion>();
  const contractRest = fk(restPose());
  const V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
  const basisQ = (dir: THREE.Vector3, up: THREE.Vector3) => {
    const x = dir.clone().normalize(), y = up.clone().sub(x.clone().multiplyScalar(up.dot(x))).normalize(), z = new THREE.Vector3().crossVectors(x, y);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  };
  const palmUp = (side: string, P: (n: string) => THREE.Vector3 | undefined) => {
    const w = P(`${side}Hand`), m = P(`${side}MiddleProximal`), i = P(`${side}IndexProximal`), l = P(`${side}LittleProximal`);
    return w && m && i && l ? new THREE.Vector3().crossVectors(m.clone().sub(w), i.clone().sub(l)) : null;
  };
  const Pc = (n: string) => (BI[n] !== undefined ? V(contractRest.pos[BI[n]]) : undefined), Pg = (n: string) => restP.get(n)?.clone();
  for (const n of bones.keys()) {
    const i = BI[n]; if (i === undefined) continue;
    let ci = BONES.findIndex((x) => x.parent === i && !/(Index|Ring|Little)Metacarpal$/.test(x.name));
    if (ci < 0) { const mc = BONES.findIndex((x) => x.parent === i); if (mc >= 0) ci = BONES.findIndex((x) => x.parent === mc); }
    if (ci < 0) continue;
    let cn = BONES[ci].name;
    if (n.endsWith("Hand")) cn = n.replace("Hand", "MiddleProximal");
    if (n === "chest") cn = "neck";
    const dC = V(contractRest.pos[BONES.findIndex((x) => x.name === cn)]).sub(Pc(n)!);
    let dG: THREE.Vector3 | null = null;
    if (bones.has(cn)) dG = Pg(cn)!.sub(Pg(n)!);
    else if (cn.endsWith("Tip")) { const par = BONES[BONES[i].parent].name; if (bones.has(par)) dG = Pg(n)!.sub(Pg(par)!); }
    if (!dG || dG.lengthSq() < 1e-10) continue;
    const side = n.startsWith("left") ? "left" : n.startsWith("right") ? "right" : null;
    if (!side) { C.set(n, new THREE.Quaternion()); continue; }
    const upC = palmUp(side, Pc), upG = palmUp(side, Pg);
    if (!upC || !upG) continue;
    C.set(n, basisQ(dG, upG).multiply(basisQ(dC, upC).invert()));
  }
  const Cinv = new Map<string, THREE.Quaternion>();
  for (const [n, q] of C) Cinv.set(n, q.clone().invert());

  const world = new Map<THREE.Object3D, THREE.Quaternion>();
  const dq = new THREE.Quaternion(), pw = new THREE.Quaternion();
  const apply = (pose: RigPose) => {
    const { wq } = fk(pose);
    world.clear();
    for (const b of order) {
      const par = b.parent;
      if (par && world.has(par)) pw.copy(world.get(par)!); else if (par) par.getWorldQuaternion(pw); else pw.identity();
      const n = canon.get(b), i = n !== undefined ? BI[n] : undefined, ci = n !== undefined ? Cinv.get(n) : undefined;
      let w: THREE.Quaternion;
      if (i !== undefined && ci) {
        const q = wq[i]; dq.set(q[0], q[1], q[2], q[3]);
        w = dq.clone().multiply(ci).multiply(restW.get(n!)!);
        b.quaternion.copy(pw.clone().invert().multiply(w));
      } else {
        b.quaternion.copy(restOwn.get(b)!);
        w = pw.clone().multiply(b.quaternion);
      }
      world.set(b, w);
    }
  };
  return { apply, restLocal, restW, restP, corrected: C.size };
}
