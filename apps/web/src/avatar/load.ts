/** Carga de /models/avatar_asl.glb (+ bone_map.json si existe), con Meshopt, Draco y KTX2 si el GLB los usa. */
import * as THREE from "three";
import { modelFromScene, type AslModel } from "./controller";

export const ASL_MODEL_URL = "/models/avatar_asl.glb";

export async function loadAslModel(renderer: THREE.WebGLRenderer, url = ASL_MODEL_URL, onProgress?: (f: number) => void): Promise<AslModel> {
  const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
  const { MeshoptDecoder } = await import("three/examples/jsm/libs/meshopt_decoder.module.js");
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  // si un GLB los usa, los decodificadores abren workers que no se cierran solos (I8, T18)
  const open: { dispose: () => void }[] = [];
  try {
    const { DRACOLoader } = await import("three/examples/jsm/loaders/DRACOLoader.js");
    const draco = new DRACOLoader().setDecoderPath("/models/draco/"); open.push(draco); loader.setDRACOLoader(draco);
  } catch { /* sin Draco */ }
  try {
    const { KTX2Loader } = await import("three/examples/jsm/loaders/KTX2Loader.js");
    const ktx2 = new KTX2Loader().setTranscoderPath("/avatars/basis/").detectSupport(renderer); open.push(ktx2); loader.setKTX2Loader(ktx2);
  } catch { /* sin KTX2 */ }
  try {
  const head = await fetch(url, { method: "HEAD", cache: "no-cache" }).catch(() => null);
  if (!head || !head.ok || /text\/html/.test(head.headers.get("content-type") ?? "")) throw new Error(`The signer model (${url}) is not available yet.`);
  const mapUrl = url.replace(/[^/]+$/, "bone_map.json");
  const boneMap = await fetch(mapUrl, { cache: "no-cache" }).then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? r.json() : null)).catch(() => null);
  const gltf = await loader.loadAsync(url, (e) => { if (e.total) onProgress?.(e.loaded / e.total); });
  gltf.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.frustumCulled = false; });
  return modelFromScene(gltf.scene, gltf.animations, boneMap as Record<string, string> | null);
  } finally { for (const x of open) x.dispose(); }
}
