/**
 * Escena y encuadre del visor ASL (spec camera_asl y lighting). El encuadre se calcula con las cajas de los huesos
 * head y hips (más la malla, si hay), no con números fijos: sirve para cualquier modelo con esqueleto VRM.
 */
import * as THREE from "three";
import { CAMERA } from "./spec";
import type { RigPose } from "@signseal/asl-core";
import type { AslModel, AvatarController } from "./controller";

export function setupRenderer(renderer: THREE.WebGLRenderer) {
  renderer.setClearColor(0x000000, 0);                       // fondo transparente (alpha)
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;                       // piel sin quemarse
  renderer.outputColorSpace = THREE.SRGBColorSpace;
}

/** key frontal difusa a 30°, fill opuesta al 40 % y contraluz cálida (rim) */
export function addAslLights(scene: THREE.Object3D) {
  const g = new THREE.Group(); g.name = "asl-lights";
  const keyI = 2.4, el = 30 * Math.PI / 180;
  const key = new THREE.DirectionalLight(0xfff4ea, keyI); key.position.set(0.9, Math.sin(el) * 3, Math.cos(el) * 3);
  const fill = new THREE.DirectionalLight(0xeef2ff, keyI * 0.4); fill.position.set(-1.6, 1.0, 2.2);
  const rim = new THREE.DirectionalLight(0xffc89a, 1.6); rim.position.set(0.4, 2.2, -2.6);
  const amb = new THREE.HemisphereLight(0xffffff, 0xd9d2c8, 0.45);
  const back = new THREE.HemisphereLight(0xfff1e4, 0x000000, 0); back.position.set(0, 0.3, -1);   // sin brillo: una direccional desde atrás hacía destellar el costado de la ropa
  g.add(key, fill, rim, amb, back);
  scene.add(g);
  return g;
}
/**
 * Luces según el modelo que se carga (I8, T16). Los GLB con `signseal_luces: 1` en los extras de su escena piden las suaves: contraluz menos naranja y un
 * relleno por detrás, porque de lado y de espaldas los dedos quedaban casi negros. Los que no traen la marca se ven como siempre. Ninguna proyecta sombra, salvo con `applyRealism`.
 */
export function tuneAslLights(g: THREE.Group, root: THREE.Object3D) {
  const [key, fill, rim, amb, back] = g.children as THREE.Light[], soft = root.userData.signseal_luces === 1;
  const I = soft ? [2.4, 0.96, 1.2, 0.45, 1] : [2.4, 2.4 * 0.4, 1.6, 0.45, 0];
  [key, fill, rim, amb, back].forEach((l, i) => { l.intensity = I[i]; });
  rim.color.set(soft ? 0xffe6cf : 0xffc89a);
}

/**
 * Sombra y nitidez de los avatares de realismo (D-I8-72); con los demás no hace nada. Solo las manos proyectan sombra, y solo sobre la ropa, el cuello y la cara: ayuda a ver a qué
 * distancia están y las separa de lo que tienen detrás. No la reciben, porque una sombra sobre los dedos los taparía. La luz no se mueve: no parpadea. `anisotropy` afina la ropa vista de lado
 */
/** la principal viene casi de frente y su sombra quedaba tapada por la propia mano: casi toda pasa a otra luz más alta (`top`), que es la que da sombra, y el relleno baja para no borrarla. En conjunto, la misma luz de antes */
export const SHADOW = { strength: 0.65, top: 3.1, key: 0.3, fill: 0.55, from: [0.35, 1.9, 1.9], map: 1024, radius: 5, half: 0.75 } as const;
export function applyRealism(renderers: (THREE.WebGLRenderer | null)[], g: THREE.Group, root: THREE.Object3D) {
  if (root.userData.signseal_realismo !== 1) return;
  const key = g.children[0] as THREE.DirectionalLight, fine = Math.min(8, ...renderers.flatMap((r) => (r ? [r.capabilities.getMaxAnisotropy()] : [])));
  for (const r of renderers) if (r) { r.shadowMap.enabled = true; r.shadowMap.type = THREE.VSMShadowMap; }
  let top = g.getObjectByName("asl-shadow") as THREE.DirectionalLight | undefined;
  if (!top) { top = new THREE.DirectionalLight(key.color); top.name = "asl-shadow"; top.target.position.set(0, 1.2, 0); g.add(top, top.target); }
  top.intensity = SHADOW.top; key.intensity = SHADOW.key; (g.children[1] as THREE.Light).intensity = SHADOW.fill; top.position.set(SHADOW.from[0], SHADOW.from[1] + 1.2, SHADOW.from[2]); top.castShadow = true;
  const s = top.shadow, c = s.camera; s.mapSize.set(SHADOW.map, SHADOW.map); s.radius = SHADOW.radius; s.intensity = SHADOW.strength; s.blurSamples = 12; s.bias = -0.004; s.normalBias = 0.012;
  c.left = c.bottom = -SHADOW.half; c.right = c.top = SHADOW.half; c.near = 1; c.far = 5; c.updateProjectionMatrix();
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const hand = /^hand_(left|right)/.test(m.name) || /^hand_(left|right)/.test(m.parent?.name ?? ""); m.castShadow = hand; m.receiveShadow = !hand;
    for (const x of [m.material].flat() as THREE.MeshStandardMaterial[]) for (const t of [x.map, x.normalMap, x.roughnessMap]) if (t && t.anisotropy !== fine) { t.anisotropy = fine; t.needsUpdate = true; }
  });
}

/** dibuja solo `only` en un píxel del lienzo: deja listas sus formas y su sombra sin que se vea */
function onePixel(r: THREE.WebGLRenderer, root: THREE.Object3D, all: THREE.Mesh[], only: THREE.Mesh[], scene: THREE.Scene, camera: THREE.Camera) {
  const was = all.map((m) => [m.layers.mask, m.frustumCulled] as const), box = r.getScissor(new THREE.Vector4()), test = r.getScissorTest(), auto = r.shadowMap.autoUpdate, top = root.parent, seen = top?.visible;
  all.forEach((m) => { if (only.includes(m)) m.frustumCulled = false; else m.layers.disableAll(); }); if (top) top.visible = true;
  r.shadowMap.autoUpdate = only.some((m) => m.castShadow); r.setScissor(0, 0, 1, 1); r.setScissorTest(true);
  try { r.render(scene, camera); } finally { all.forEach((m, i) => { m.layers.mask = was[i][0]; m.frustumCulled = was[i][1]; }); if (top) top.visible = seen!; r.shadowMap.autoUpdate = auto; r.setScissor(box); r.setScissorTest(test); }
}

/** prepara sombreadores y texturas antes del primer dibujo, una cosa cada vez: todo junto paraba la página más de medio segundo (D-I8-88). `pause` deja pasar lo pendiente y dice si sigue haciendo falta */
export async function warmUp(renderers: (THREE.WebGLRenderer | null)[], root: THREE.Object3D, scene: THREE.Scene, camera: THREE.Camera, pause: () => Promise<boolean>): Promise<boolean> {
  const maps = new Set<THREE.Texture>(), meshes: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) meshes.push(m); if (m.isMesh) for (const x of [m.material].flat()) for (const t of Object.values(x)) if (t instanceof THREE.Texture) maps.add(t); });
  for (const r of renderers) {
    if (!r) continue; await r.compileAsync(root, camera, scene); if (!(await pause())) return false;
    for (const t of maps) { r.initTexture(t); if (!(await pause())) return false; }
    // las formas de la cara y la sombra de las manos solo se preparan al dibujar: se dibujan en un píxel que no se nota
    for (const ms of [...meshes.filter((m) => m.morphTargetInfluences?.length).map((m) => [m]), meshes.filter((m) => m.castShadow)]) { if (ms.length) onePixel(r, root, meshes, ms, scene, camera); if (!(await pause())) return false; }
  }
  return true;
}

/** aire sobre el pelo, en fracción del alto del cuadro. Man lleva menos: con 12 % ocupaba el 25,1 % del lienzo y D-I8-08 pide más de 25 % (P-29, T14) */
export const HAIR_AIR = { woman: 0.12, man: 0.11 } as const;

export interface Framing { position: THREE.Vector3; target: THREE.Vector3; fov: number; top: number; bottom: number; halfWidth: number }

/**
 * Desde la cintura (hips) hasta `air` por encima del pelo (12 %), ancho para los codos extendidos, fov 32°. `yawDeg`: vista ¾.
 * Arriba del pelo: la caja de la malla si hay; si no, la cabeza + 1,3 × (cabeza − cuello).
 * `handLow`: hasta dónde bajan las que señan (`lowestHand`); el cuadro baja con ellas, como mucho 20 cm bajo la cadera.
 * `handTop`: altura máxima de las manos en lo que se va a mostrar; si pasa del pelo, el cuadro se abre para no cortarlas.
 */
export function computeFraming(model: AslModel, aspect: number, yawDeg = 0, handTop = -Infinity, air: number = HAIR_AIR.woman, handLow = Infinity): Framing {
  const { root, bones } = model;
  root.updateMatrixWorld(true);
  const P = (n: string) => bones.get(n)?.getWorldPosition(new THREE.Vector3());
  const hips = P("hips") ?? new THREE.Vector3(0, 0.95, 0), headP = P("head") ?? hips.clone().add(new THREE.Vector3(0, 0.6, 0));
  const neck = P("neck") ?? headP.clone().add(new THREE.Vector3(0, -0.1, 0));
  let top = headP.y + 1.3 * Math.max(0.08, headP.y - neck.y);
  const box = new THREE.Box3();
  let any = false;
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh || !m.geometry) return;
    // con esqueleto, la caja de la geometría no es lo que se ve: en los avatares activos queda 14 cm por encima del pelo
    const own = m.isSkinnedMesh ? m : m.geometry;
    own.computeBoundingBox();
    box.union(own.boundingBox!.clone().applyMatrix4(m.matrixWorld)); any = true;
  });
  if (any && box.max.y > headP.y && box.max.y < headP.y + 0.6) top = box.max.y;
  const bottom = Math.min(hips.y + 0.02, Math.max(handLow, hips.y - 0.2));
  const l = P("leftUpperArm"), r = P("rightUpperArm"), le = P("leftLowerArm"), lh = P("leftHand");
  const shoulderHalf = l && r ? l.distanceTo(r) / 2 : 0.18;
  const reach = le && l && lh ? l.distanceTo(le) + 0.55 * le.distanceTo(lh) : 0.42;
  const halfWidth = shoulderHalf + reach * 0.75;               // codos extendidos hacia los lados (espacio de señas)
  const H = Math.max((top - bottom) / (1 - air), (handTop - bottom) / (1 - 0.04));   // `air` sobre el pelo, 4 % sobre la mano
  const fov = CAMERA.fov_deg;
  const t = Math.tan((fov * Math.PI) / 360);
  const dist = Math.max(H / 2 / t, halfWidth / (t * aspect));
  const sternum = (P("upperChest") ?? P("chest") ?? hips).clone().lerp(neck, 0.6);
  const target = new THREE.Vector3(sternum.x, bottom + H / 2, sternum.z);
  const yaw = (yawDeg * Math.PI) / 180;
  const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));
  // cámara a la altura del esternón alto, mirando al centro del cuadro
  const position = target.clone().addScaledVector(fwd, dist); position.y = sternum.y;
  return { position, target, fov, top, bottom, halfWidth };
}

/** altura máxima que alcanzan las manos del modelo a lo largo de `poses` (una de cada tres); deja puesta la última */
export function highestHand(model: AslModel, ctl: Pick<AvatarController, "setSignPose" | "update">, poses: RigPose[]): number {
  const tips = [...model.bones].filter(([n]) => /^(left|right)(Hand|(Thumb|Index|Middle|Ring|Little)Distal)$/.test(n)).map(([, b]) => b);
  const v = new THREE.Vector3();
  let top = -Infinity;
  for (let i = 0; i < poses.length; i += 3) {
    ctl.setSignPose(poses[i]); ctl.update(0, true);
    for (const b of tips) top = Math.max(top, b.getWorldPosition(v).y);
  }
  return top + 0.03;                                           // del último hueso a la punta del dedo
}

/**
 * Hasta dónde bajan las manos que señan, solo en los avatares de realismo (D-I8-72): con la mano junto a la cadera, el borde de abajo la cortaba. La que cuelga con el brazo estirado no cuenta
 */
export function lowestHand(model: AslModel, ctl: Pick<AvatarController, "setSignPose" | "update">, poses: RigPose[]): number {
  if (model.root.userData.signseal_realismo !== 1) return Infinity;
  const v = new THREE.Vector3(), P = (n: string) => model.bones.get(n)!.getWorldPosition(v).clone(); let low = Infinity;
  for (let i = 0; i < poses.length; i += 3) {
    ctl.setSignPose(poses[i]); ctl.update(0, true);
    for (const s of ["left", "right"]) { const S = P(`${s}UpperArm`), E = P(`${s}LowerArm`), W = P(`${s}Hand`); if (S.distanceTo(W) < 0.93 * (S.distanceTo(E) + E.distanceTo(W))) for (const f of ["Hand", "ThumbDistal", "MiddleDistal", "LittleDistal"]) low = Math.min(low, P(`${s}${f}`).y); }
  }
  return low - 0.045;
}
