/**
 * Avatares GLB (I3, Woman / Man). Se cargan solo si existen en /avatars/index.json (los produce el pipeline de Blender,
 * tools/avatars). Aplicación del contrato (docs/contrato_animacion.md): el GLB está en la misma pose de reposo en T que el
 * rig de referencia; para cada hueso, rotación de mundo = D_b · Wr_b, donde D_b es la rotación de mundo del contrato
 * (fk) y Wr_b la de reposo del hueso en el GLB; la local es la del padre invertida por la de mundo. Shape keys ARKit
 * por nombre en las mallas con morph targets.
 */
import * as THREE from "three";
import { fk, type RigPose } from "@signseal/asl-core";
import { BONE_INDEX as BI } from "@signseal/asl-core";

export interface AvatarEntry { id: "woman" | "man"; file: string; sha256?: string; bytes?: number }
let indexP: Promise<AvatarEntry[]> | null = null;
/** lista de GLB disponibles (vacía si el pipeline aún no los produjo) */
export function availableAvatars(): Promise<AvatarEntry[]> {
  indexP ??= fetch("/avatars/index.json").then((r) => (r.ok ? r.json() : { avatars: [] })).then((j) => j.avatars ?? []).catch(() => []);
  return indexP;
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
  const bones = new Map<string, THREE.Bone>();
  root.traverse((o) => { if ((o as THREE.Bone).isBone) bones.set(o.name, o as THREE.Bone); });
  const morphs: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.morphTargetDictionary) morphs.push(m); });
  root.updateMatrixWorld(true);
  // reposo: rotación de mundo de cada hueso del contrato presente en el GLB
  const restW = new Map<string, THREE.Quaternion>();
  for (const [n, b] of bones) restW.set(n, b.getWorldQuaternion(new THREE.Quaternion()));
  const parentOf = (b: THREE.Object3D) => b.parent;
  const tmp = new THREE.Quaternion(), dq = new THREE.Quaternion(), pw = new THREE.Quaternion();
  const worldTarget = new Map<string, THREE.Quaternion>();
  const apply = (pose: RigPose) => {
    const { wq } = fk(pose);
    worldTarget.clear();
    for (const [n, b] of bones) {
      const i = BI[n]; if (i === undefined) continue;
      const q = wq[i];
      dq.set(q[0], q[1], q[2], q[3]);
      const w = dq.clone().multiply(restW.get(n)!);
      worldTarget.set(n, w);
      const par = parentOf(b);
      if (par && worldTarget.has(par.name)) pw.copy(worldTarget.get(par.name)!);
      else if (par) par.getWorldQuaternion(pw); else pw.identity();
      tmp.copy(pw).invert().multiply(w);
      b.quaternion.copy(tmp);
    }
    for (const m of morphs) {
      const dict = m.morphTargetDictionary!, inf = m.morphTargetInfluences!;
      for (const k in pose.face) { const j = dict[k]; if (j !== undefined) inf[j] = pose.face[k]; }
    }
  };
  return { root, apply, bones: [...bones.keys()], morphs: morphs.length };
}
