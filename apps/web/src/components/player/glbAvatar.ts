/**
 * Avatares GLB (I3, Woman / Man). Se cargan solo si existen en /avatars/index.json (los produce el pipeline de Blender,
 * tools/avatars). Aplicación del contrato (docs/contrato_animacion.md): el GLB conserva su pose de reposo (A de MakeHuman);
 * para cada hueso, rotación de mundo = D_b · C_b⁻¹ · Wr_b: D_b, rotación de mundo del contrato (fk); C_b, corrección de
 * reposo (base dirección+palma del contrato → la del GLB); Wr_b, reposo del hueso en el GLB. Shape keys ARKit
 * por nombre en las mallas con morph targets.
 */
import * as THREE from "three";
import { BONE_INDEX as BI, BONES, fk, restPose, RIG_CFG, type RigPose } from "@signseal/asl-core";

/** intensidad de las shape keys en los GLB: los pesos derivados de landmarks son ruidosos; atenuar evita gestos exagerados */
const FACE_GAIN = 0.6;
export interface AvatarEntry {
  id: string; file: string; sha256?: string; bytes?: number;
  /** I4: "comic" (por defecto en la interfaz) o "legacy" (I3, solo ?debug=1 como woman_i3 / man_i3) */
  style?: "comic" | "legacy";
  proportions?: { head: number; hand: number };
  toon?: import("./toon").ToonCfg;
}
let indexP: Promise<AvatarEntry[]> | null = null;
/** lista de GLB disponibles (vacía si el pipeline aún no los produjo) */
export function availableAvatars(): Promise<AvatarEntry[]> {
  indexP ??= fetch("/avatars/index.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : { avatars: [] })).then((j) => j.avatars ?? []).catch(() => []);
  // una lista vacía (red caída, 404) no se recuerda: "Retry" vuelve a pedirla
  return indexP.then((a: AvatarEntry[]) => { if (!a.length) indexP = null; return a; });
}

export async function loadGlb(entry: AvatarEntry, renderer: THREE.WebGLRenderer, onProgress?: (f: number) => void) {
  const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
  const { MeshoptDecoder } = await import("three/examples/jsm/libs/meshopt_decoder.module.js");
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  try {
    const { KTX2Loader } = await import("three/examples/jsm/loaders/KTX2Loader.js");
    const ktx2 = new KTX2Loader().setTranscoderPath("/avatars/basis/").detectSupport(renderer);
    loader.setKTX2Loader(ktx2);
  } catch { /* sin KTX2: texturas PNG/JPEG */ }
  const gltf = await loader.loadAsync(`/avatars/${entry.file}`, (e) => { if (e.total) onProgress?.(e.loaded / e.total); });
  const root = gltf.scene;
  const comic = entry.style === "comic" && !!entry.toon;
  if (comic) {
    const { toonMaterial, addOutline } = await import("./toon");
    const meshes: THREE.SkinnedMesh[] = [];
    root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
    for (const m of meshes) {
      const src = m.material as THREE.MeshStandardMaterial;
      m.material = toonMaterial(src, entry.toon!);
      m.frustumCulled = false;
      // contorno en todo menos lo que tiene alfa (pelo, cejas, pestañas) y los ojos
      if (!src.map && !/eye/i.test(src.name) && !/eye/i.test(m.name)) {
        const fb = new Set<number>(), hb = new Set<number>();
        m.skeleton.bones.forEach((b, i) => { if (/(Thumb|Index|Middle|Ring|Little)/.test(b.name)) fb.add(i); else if (/^(head|neck)$/.test(b.name)) hb.add(i); });
        addOutline(m, entry.toon!, fb, hb);
      }
    }
  }
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.frustumCulled = false;                                            // el bound de la pose de reposo no sirve animado
    const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
    // piel y ropa opacas (el exportador las marca BLEND); cejas, pestañas y pelo conservan la transparencia con recorte
    for (const mt of mats) {
      if (comic) continue;
      if (/\.body$|^shirt|^pants/i.test(mt.name)) { mt.transparent = false; mt.depthWrite = true; mt.alphaTest = 0; }
      else if (mt.transparent) { mt.alphaTest = 0.35; mt.depthWrite = /hair|ponytail|short0/i.test(mt.name); }
    }
  });
  const bones = new Map<string, THREE.Bone>();
  root.traverse((o) => { if ((o as THREE.Bone).isBone) bones.set(o.name, o as THREE.Bone); });
  const morphs: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.morphTargetDictionary) morphs.push(m); });
  root.updateMatrixWorld(true);
  const restLocal = new Map<string, THREE.Quaternion>(), restW = new Map<string, THREE.Quaternion>(), restP = new Map<string, THREE.Vector3>();
  for (const [n, b] of bones) { restLocal.set(n, b.quaternion.clone()); restW.set(n, b.getWorldQuaternion(new THREE.Quaternion())); restP.set(n, b.getWorldPosition(new THREE.Vector3())); }
  // corrección de reposo C_b: lleva la base (dirección, "arriba") del contrato a la del GLB; W = D · C⁻¹ · Wr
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
    if (!side) { C.set(n, new THREE.Quaternion()); continue; }          // tronco, cuello y cabeza: se respeta el reposo del GLB
    const upC = side ? palmUp(side, Pc) : new THREE.Vector3(0, 0, 1), upG = side ? palmUp(side, Pg) : new THREE.Vector3(0, 0, 1);
    if (!upC || !upG) continue;
    C.set(n, basisQ(dG, upG).multiply(basisQ(dC, upC).invert()));
  }
  const order: THREE.Bone[] = [];
  root.traverse((o) => { if ((o as THREE.Bone).isBone) order.push(o as THREE.Bone); });
  const world = new Map<THREE.Object3D, THREE.Quaternion>();
  const dq = new THREE.Quaternion(), pw = new THREE.Quaternion();
  const handBones = order.filter((b) => b.name === "leftHand" || b.name === "rightHand");
  const headBone = order.find((b) => b.name === "head");
  // I4: los clips del cómic traen pesos de cara curados (sin atenuar); el solver en vivo (I3) se atenúa
  const faceGain = comic ? 1 : FACE_GAIN;
  const apply = (pose: RigPose) => {
    const { wq } = fk(pose);
    world.clear();
    for (const b of order) {
      const par = b.parent;
      if (par && world.has(par)) pw.copy(world.get(par)!); else if (par) par.getWorldQuaternion(pw); else pw.identity();
      const i = BI[b.name], c = C.get(b.name);
      let w: THREE.Quaternion;
      if (i !== undefined && c) {
        const q = wq[i]; dq.set(q[0], q[1], q[2], q[3]);
        w = dq.clone().multiply(c.clone().invert()).multiply(restW.get(b.name)!);
        b.quaternion.copy(pw.clone().invert().multiply(w));
      } else {
        b.quaternion.copy(restLocal.get(b.name)!);
        w = pw.clone().multiply(b.quaternion);
      }
      world.set(b, w);
    }
    // I3.1 Fase 4 (D-I3.1-07): tamaño de la mano (1 = anatómico); escala el hueso de la mano y, con él, los dedos
    for (const b of handBones) b.scale.setScalar(RIG_CFG.handScale * (entry.proportions?.hand ?? 1));
    if (headBone && entry.proportions) headBone.scale.setScalar(entry.proportions.head);
    for (const m of morphs) {
      const dict = m.morphTargetDictionary!, inf = m.morphTargetInfluences!;
      for (const k in pose.face) { const j = dict[k]; if (j !== undefined) inf[j] = Math.min(1, pose.face[k] * faceGain); }
    }
  };
  return { root, apply, bones: [...bones.keys()], morphs: morphs.length, corrected: C.size, comic };
}
