/**
 * Avatares GLB (I3, Woman / Man). Se cargan solo si existen en /avatars/index.json (los produce el pipeline de Blender,
 * tools/avatars). Aplicación del contrato (docs/contrato_animacion.md): el GLB conserva su pose de reposo (A de MakeHuman);
 * para cada hueso, rotación de mundo = D_b · C_b⁻¹ · Wr_b: D_b, rotación de mundo del contrato (fk); C_b, corrección de
 * reposo (base dirección+palma del contrato → la del GLB); Wr_b, reposo del hueso en el GLB. Shape keys ARKit
 * por nombre en las mallas con morph targets.
 */
import * as THREE from "three";
import { BONE_INDEX as BI, BONES, fk, HEAD_NOSE, restPose, RIG_CFG, type RigPose } from "@signseal/asl-core";

/** intensidad de las shape keys en los GLB: los pesos derivados de landmarks son ruidosos; atenuar evita gestos exagerados */
const FACE_GAIN = 0.6;
export interface AvatarEntry {
  id: string; file: string; sha256?: string; bytes?: number;
  /** I4: "comic" (por defecto en la interfaz) o "legacy" (I3, solo ?debug=1 como woman_i3 / man_i3) */
  style?: "comic" | "legacy";
  proportions?: { head: number; hand: number };
  toon?: import("./toon").ToonCfg;
  /** I5: contorno también en mallas con textura (los personajes generados son una sola malla texturada) */
  outline_textured?: boolean;
}
let indexP: Promise<AvatarEntry[]> | null = null;
/** lista de GLB disponibles (vacía si el pipeline aún no los produjo) */
export function availableAvatars(): Promise<AvatarEntry[]> {
  const get = (u: string) => fetch(u, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : { avatars: [] })).then((j) => (j.avatars ?? []) as AvatarEntry[]).catch(() => [] as AvatarEntry[]);
  // I5: /avatars/private/index.json (fuera de git, solo en esta máquina) se suma si existe
  indexP ??= Promise.all([get("/avatars/index.json"), get("/avatars/private/index.json")]).then(([a, b]) => [...a, ...b]);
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
      if ((!src.map || entry.outline_textured) && !/eye|mouth/i.test(src.name) && !/eye|mouth/i.test(m.name)) {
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
  // I4 (D-I4-11): contactos. El GLB no tiene las proporciones del contrato; copiar solo rotaciones deja la mano lejos de
  // la cara (THANK YOU en el pecho). IK de dos huesos: la muñeca del GLB va al punto equivalente respecto de la cara
  // (si en el contrato está cerca de ella) o del pecho, escalado por el ancho de hombros; la orientación de la mano se conserva.
  const B = (n: string) => bones.get(n);
  const cRest = contractRest.pos;
  const cSW = Math.hypot(...([0, 1, 2].map((k) => cRest[BI.leftUpperArm][k] - cRest[BI.rightUpperArm][k]) as [number, number, number]));
  const gSW = B("leftUpperArm") && B("rightUpperArm") ? restP.get("leftUpperArm")!.distanceTo(restP.get("rightUpperArm")!) : cSW;
  const kS = gSW / cSW;
  const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  const wpos = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3());
  const wquat = (b: THREE.Object3D) => b.getWorldQuaternion(new THREE.Quaternion());
  const setWorldQ = (b: THREE.Object3D, w: THREE.Quaternion) => { b.parent!.getWorldQuaternion(tmpQ); b.quaternion.copy(tmpQ.invert().multiply(w)); b.updateMatrixWorld(true); };
  const reach = (side: "left" | "right", F: { pos: number[][]; wq: number[][] }) => {
    const ua = B(`${side}UpperArm`), la = B(`${side}LowerArm`), hd = B(`${side}Hand`), head = B("head");
    if (!ua || !la || !hd || !head || !B("leftUpperArm") || !B("rightUpperArm")) return;
    const cW = V(F.pos[BI[`${side}Hand`]]);
    const hq = F.wq[BI.head];
    const cFace = V(F.pos[BI.head]).add(new THREE.Vector3(...HEAD_NOSE).applyQuaternion(new THREE.Quaternion(hq[0], hq[1], hq[2], hq[3])));
    // ancla del cuerpo: punto medio de los hombros (upperChest del GLB está ~20 cm más abajo que el del contrato)
    const cChest = V(F.pos[BI.leftUpperArm]).add(V(F.pos[BI.rightUpperArm])).multiplyScalar(0.5);
    const gHeadQ = wquat(head), gFace = wpos(head).add(new THREE.Vector3(...HEAD_NOSE).multiplyScalar(kS * (entry.proportions?.head ?? 1)).applyQuaternion(gHeadQ));
    const gChest = wpos(B("leftUpperArm")!).add(wpos(B("rightUpperArm")!)).multiplyScalar(0.5);
    const w = THREE.MathUtils.clamp(1 - (cW.distanceTo(cFace) - 0.15) / 0.2, 0, 1);
    const T = gChest.clone().add(cW.clone().sub(cChest).multiplyScalar(kS)).lerp(gFace.clone().add(cW.clone().sub(cFace).multiplyScalar(kS)), w);
    const handW = wquat(hd);
    const S = wpos(ua), E = wpos(la), Wp = wpos(hd);
    const a = E.distanceTo(S), b = Wp.distanceTo(E);
    const d = THREE.MathUtils.clamp(T.distanceTo(S), Math.abs(a - b) + 1e-3, a + b - 1e-3);
    // codo: ángulo interior deseado por ley de cosenos, alrededor de la bisagra actual
    let n = tmpV.crossVectors(E.clone().sub(S), Wp.clone().sub(E));
    if (n.lengthSq() < 1e-10) n = new THREE.Vector3(0, side === "left" ? 1 : -1, 0).cross(E.clone().sub(S));
    n.normalize();
    const cur = E.clone().sub(S).normalize().angleTo(Wp.clone().sub(E).normalize());
    const want = Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
    setWorldQ(la, new THREE.Quaternion().setFromAxisAngle(n, want - cur).multiply(wquat(la)));
    const W2 = wpos(hd);
    setWorldQ(ua, new THREE.Quaternion().setFromUnitVectors(W2.sub(S).normalize(), T.clone().sub(S).normalize()).multiply(wquat(ua)));
    setWorldQ(hd, handW);
  };
  const apply = (pose: RigPose) => {
    const F0 = fk(pose);
    const { wq } = F0;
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
    if (comic) { root.updateMatrixWorld(true); reach("left", F0); reach("right", F0); }
    for (const m of morphs) {
      const dict = m.morphTargetDictionary!, inf = m.morphTargetInfluences!;
      for (const k in pose.face) { const j = dict[k]; if (j !== undefined) inf[j] = Math.min(1, pose.face[k] * faceGain); }
    }
  };
  return { root, apply, bones: [...bones.keys()], morphs: morphs.length, corrected: C.size, comic };
}
