/**
 * Esqueleto sintético VRM 1.0 en memoria (sin malla) para probar la API del visor sin un modelo descargado (I6).
 * Proporciones del contrato de asl-core; opcionalmente en A-pose (brazos a ~45°) como el GLB de I7, para comprobar
 * la corrección de reposo. Incluye upperChest, jaw y ojos; las mallas de prueba solo tienen morph targets.
 */
import * as THREE from "three";
import { BONES } from "@signseal/asl-core";
import { modelFromScene, type AslModel } from "./controller";

export function syntheticSkeleton(o: { apose?: boolean; names?: (canonical: string) => string; morphs?: string[] } = {}) {
  const root = new THREE.Group(); root.name = "synthetic";
  const nm = o.names ?? ((c: string) => c);
  const made = new Map<string, THREE.Bone>();
  const mk = (name: string, parent: THREE.Object3D, off: number[]) => { const b = new THREE.Bone(); b.name = nm(name); b.position.set(off[0], off[1], off[2]); parent.add(b); made.set(name, b); return b; };
  for (const b of BONES) {
    if (/(Index|Ring|Little)Metacarpal$|Tip$/.test(b.name)) continue;       // no existen en un GLB VRM
    let parentName = b.parent >= 0 ? BONES[b.parent].name : null;
    if (parentName && /(Index|Ring|Little)Metacarpal$/.test(parentName)) parentName = BONES[BONES[b.parent].parent].name;
    let off = [...b.offset];
    if (b.name === "neck") {                                                  // upperChest entre chest y neck
      const uc = mk("upperChest", made.get("chest")!, [0, off[1] * 0.45, 0]);
      mk("neck", uc, [0, off[1] * 0.55, 0]); continue;
    }
    if (parentName === "chest" && /Shoulder$/.test(b.name)) { off = [off[0], off[1] - BONES[BONES.findIndex((x) => x.name === "neck")].offset[1] * 0.45, off[2]]; mk(b.name, made.get("upperChest")!, off); continue; }
    mk(b.name, parentName ? made.get(parentName)! : root, off);
  }
  const head = made.get("head")!;
  mk("jaw", head, [0, -0.03, 0.03]); mk("leftEye", head, [0.032, 0.05, 0.08]); mk("rightEye", head, [-0.032, 0.05, 0.08]);
  if (o.apose) for (const [s, sx] of [["leftUpperArm", 1], ["rightUpperArm", -1]] as const) made.get(s)!.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -sx * Math.PI / 4);
  const meshes: THREE.Mesh[] = [];
  if (o.morphs?.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0], 3));
    g.morphAttributes.position = o.morphs.map(() => new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
    m.name = "face"; root.add(m); m.updateMorphTargets();
    const dict: Record<string, number> = {}; o.morphs.forEach((n, i) => (dict[n] = i));
    m.morphTargetDictionary = dict; m.morphTargetInfluences = o.morphs.map(() => 0);
    meshes.push(m);
  }
  root.updateMatrixWorld(true);
  return { root, made, meshes };
}

export function syntheticModel(o: Parameters<typeof syntheticSkeleton>[0] & { boneMap?: Record<string, string> } = {}): AslModel {
  const { root } = syntheticSkeleton(o);
  return modelFromScene(root, [], o.boneMap);
}
