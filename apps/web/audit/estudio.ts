/**
 * S3: dibuja los avatares activos con la escena, la luz y la mano suelta de la app. Página local que solo abre laminas.ts con
 * un navegador sin ventana; no forma parte del build.
 */
import * as THREE from "three";
import type { RigPose } from "@signseal/asl-core";
import { createAvatarController } from "@/avatar/controller";
import { loadAslModel } from "@/avatar/load";
import type { BaseHandPlan } from "@/avatar/baseHand";
import { addAslLights, applyRealism, computeFraming, HAIR_AIR, highestHand, lowestHand, setupRenderer, tuneAslLights } from "@/avatar/scene";
import { zoomHandMeshes } from "@/avatar/zoomHand";
import { medirCruces } from "./cruces_dibujo";
import { contarVisibles } from "./visibles_dibujo";

export interface Toma {
  /** dirección del GLB */ url: string;
  /** hasta 9 cuadros seguidos: se dibuja el último y los anteriores cierran el contacto pulgar–dedo */
  poses: RigPose[];
  /** `cara`: la cabeza y lo que la toca; `manos`: las dos manos (T12) */
  vista: "cuerpo" | "mano" | "cara" | "manos"; lado: "left" | "right";
  /** solo la mano, como en Spelling */ sola?: boolean;
  giro?: number; W: number; H: number;
  /** false: sin el arreglo de los antebrazos (D-I8-71) */ brazos?: boolean;
  /** lo nuevo de `?realismo=1` (D-I8-72) */ realismo?: boolean;
  /** alto que abarca la vista de la mano, en largos de palma */ palmas?: number;
}
const FONDO = 0xf1f1ee, canvas = document.getElementById("c") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
setupRenderer(renderer); renderer.setClearColor(FONDO, 1); renderer.setPixelRatio(1);

const listos = new Map<string, Promise<{ scene: THREE.Scene; model: Awaited<ReturnType<typeof loadAslModel>>; ctl: ReturnType<typeof createAvatarController> }>>();
const avatar = (q: string) => {
  if (!listos.has(q)) listos.set(q, (async () => {
    const model = await loadAslModel(renderer, q), scene = new THREE.Scene(), ctl = createAvatarController(model, { log: () => {}, random: () => 0.5 });
    const luces = addAslLights(scene); ctl.setIdle(false); tuneAslLights(luces, model.root); if (model.root.userData.signseal_realismo === 1) applyRealism([renderer], luces, model.root); scene.add(model.root);
    return { scene, model, ctl };
  })());
  return listos.get(q)!;
};

async function foto(t: Toma): Promise<string> {
  const { scene, model, ctl } = await avatar(t.url), P = (n: string) => model.bones.get(n)!.getWorldPosition(new THREE.Vector3());
  ctl.setForearms(t.brazos !== false);
  for (const p of [...Array(8).fill(t.poses[0]), ...t.poses]) { ctl.setSignPose(p); ctl.update(1 / 30); }
  model.root.updateMatrixWorld(true);
  renderer.setSize(t.W, t.H, false);
  const cam = new THREE.PerspectiveCamera(30, t.W / t.H, 0.01, 20), ocultas: THREE.Object3D[] = [];
  let zoom: THREE.SkinnedMesh[] = [];
  if (t.vista === "cuerpo") {
    const f = computeFraming(model, t.W / t.H, t.giro ?? 0, Math.max(P("leftMiddleDistal").y, P("rightMiddleDistal").y) + 0.03, HAIR_AIR[t.url.includes("hombre") ? "man" : "woman"]);
    cam.fov = f.fov; cam.position.copy(f.position); cam.lookAt(f.target);
  } else if (t.vista === "cara") {
    const c = P("head").add(new THREE.Vector3(0, -0.02, 0.06)), g = ((t.giro ?? 0) * Math.PI) / 180, d = 0.3 / Math.tan((15 * Math.PI) / 180);
    cam.position.copy(c).add(new THREE.Vector3(Math.sin(g) * d, 0, Math.cos(g) * d)); cam.lookAt(c);
  } else if (t.vista === "manos") {
    const c = ["leftMiddleProximal", "rightMiddleProximal"].map(P).reduce((a, b) => a.add(b)).multiplyScalar(0.5), g = ((t.giro ?? 0) * Math.PI) / 180, d = 0.2 / Math.tan((15 * Math.PI) / 180);
    cam.position.copy(c).add(new THREE.Vector3(Math.sin(g) * d, 0, Math.cos(g) * d)); cam.lookAt(c);
  } else {
    const w = P(`${t.lado}Hand`), m = P(`${t.lado}MiddleProximal`), L = w.distanceTo(m), c = w.clone().lerp(m, 0.95), g = ((t.giro ?? 0) * Math.PI) / 180;
    const d = ((t.palmas ?? 3.4) * L) / 2 / Math.tan((15 * Math.PI) / 180);
    cam.position.copy(c).add(new THREE.Vector3(Math.sin(g) * d, 0, Math.cos(g) * d)); cam.lookAt(c);
    zoom = t.sola ? zoomHandMeshes(THREE, model.root, t.lado) : [];
    if (zoom.length) {
      model.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) { o.visible = false; ocultas.push(o); } });
      for (const z of zoom) z.visible = true;
    }
  }
  cam.updateProjectionMatrix();
  renderer.render(scene, cam);
  for (const z of zoom) z.visible = false;
  for (const o of ocultas) o.visible = true;
  return canvas.toDataURL("image/png");
}
/** la seña entera, un cuadro de cada `cada`, para la página de revisión (P-22) */
async function pelicula(url: string, poses: RigPose[], cada: number, W: number, H: number): Promise<string[]> {
  const { scene, model, ctl } = await avatar(url), v = new THREE.Vector3(), out: string[] = []; let alto = -Infinity; ctl.fitTravel(poses);
  for (const p of poses) { ctl.setSignPose(p); ctl.update(1 / 30); for (const n of ["leftMiddleDistal", "rightMiddleDistal"]) alto = Math.max(alto, model.bones.get(n)!.getWorldPosition(v).y); }
  const f = computeFraming(model, W / H, 0, alto + 0.03, HAIR_AIR[url.includes("hombre") ? "man" : "woman"]), cam = new THREE.PerspectiveCamera(f.fov, W / H, 0.01, 20); cam.position.copy(f.position); cam.lookAt(f.target);
  renderer.setSize(W, H, false);
  for (let i = 0; i < 8; i++) { ctl.setSignPose(poses[0]); ctl.update(1 / 30); }
  poses.forEach((p, i) => { ctl.setSignPose(p); ctl.update(1 / 30); if (i % cada) return; model.root.updateMatrixWorld(true); renderer.render(scene, cam); out.push(canvas.toDataURL("image/jpeg", 0.88)); });
  return out;
}
/** cuadros sueltos de una seña tocada entera, como en la página: con la mano base, el recorrido y el encuadre de verdad. `cerca`: acerca a los brazos */
async function secuencia(url: string, a: { poses: RigPose[]; base: BaseHandPlan | null }, cuadros: number[], W: number, H: number, giro = 0, cerca = 1): Promise<string[]> {
  const { scene, model, ctl } = await avatar(url), out: string[] = [], b = a.base; ctl.fitTravel(a.poses);
  const f = computeFraming(model, W / H, giro, highestHand(model, ctl, a.poses), HAIR_AIR[url.includes("hombre") ? "man" : "woman"], lowestHand(model, ctl, a.poses)), cam = new THREE.PerspectiveCamera(f.fov / cerca, W / H, 0.01, 20); cam.position.copy(f.position); cam.lookAt(cerca > 1 ? f.target.clone().setY(f.target.y - 0.04) : f.target);
  ctl.setBaseHand(b && { side: "left", at: b.at, shift: b.shift, palm: b.palm, shape: b.shape, dom: b.dom }); renderer.setSize(W, H, false); const van = new Set(cuadros);
  for (let i = 0; i < 8; i++) { ctl.setSignPose(a.poses[0]); ctl.update(1 / 30); }
  a.poses.forEach((p, i) => { if (b) ctl.setBaseProgress(i / Math.max(1, a.poses.length - 1)); ctl.setSignPose(p); ctl.update(1 / 30); if (!van.has(i)) return; model.root.updateMatrixWorld(true); renderer.render(scene, cam); out.push(canvas.toDataURL("image/jpeg", 0.9)); });
  ctl.setBaseHand(null); for (let i = 0; i < 12; i++) ctl.update(1 / 30); return out;
}
/** brillo de las manos, contraste con lo que tienen alrededor y cambio de brillo de un cuadro al siguiente (D-I8-72, 6) */
async function luz(url: string, poses: RigPose[], W: number, H: number): Promise<{ mano: number; contraste: number; cambio: number; parpadeo: number }> {
  const { scene, model, ctl } = await avatar(url), f = computeFraming(model, W / H, 0, -Infinity, HAIR_AIR[url.includes("hombre") ? "man" : "woman"]), cam = new THREE.PerspectiveCamera(f.fov, W / H, 0.01, 20); cam.position.copy(f.position); cam.lookAt(f.target);
  const M: [THREE.Mesh, THREE.Material | THREE.Material[]][] = []; model.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) M.push([m, m.material]); });
  const plano = (c: number) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, toneMapped: false }), si = plano(0xffffff), no = plano(0), gl = renderer.getContext(), px = new Uint8Array(W * H * 4), leer = () => { renderer.render(scene, cam); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  ctl.fitTravel(poses); renderer.setSize(W, H, false); for (let i = 0; i < 8; i++) { ctl.setSignPose(poses[0]); ctl.update(1 / 30); }
  let mano = 0, con = 0, n = 0, cambio = 0, parp = 0, a: Float32Array | null = null, b: Float32Array | null = null;
  for (const p of poses) {
    ctl.setSignPose(p); ctl.update(1 / 30); model.root.updateMatrixWorld(true); leer(); const L = new Float32Array(W * H); for (let i = 0; i < L.length; i++) L[i] = 0.2126 * px[4 * i] + 0.7152 * px[4 * i + 1] + 0.0722 * px[4 * i + 2];
    for (const [m] of M) m.material = /^hand/.test(m.name) || /^hand/.test(m.parent?.name ?? "") ? si : no; renderer.setClearColor(0, 1); leer(); renderer.setClearColor(FONDO, 1); for (const [m, x] of M) m.material = x;
    const dentro = (i: number) => px[4 * i] > 128; let s = 0, k = 0, d = 0, e = 0;
    for (let y = 6; y < H - 6; y++) for (let x = 6; x < W - 6; x++) { const i = y * W + x; if (!dentro(i)) continue; s += L[i]; k++; for (const j of [i + 6, i - 6, i + 6 * W, i - 6 * W]) if (!dentro(j)) { d += Math.abs(L[i] - L[j]); e++; } }
    if (k) { mano += s / k; con += d / Math.max(1, e); n++; }
    if (a) { let c = 0; for (let i = 0; i < L.length; i++) c += Math.abs(L[i] - a[i]); cambio += c / L.length; } if (a && b) { let c = 0; for (let i = 0; i < L.length; i++) c += Math.abs(L[i] - 2 * a[i] + b[i]); parp += c / L.length; } b = a; a = L;
  }
  return { mano: mano / n, contraste: con / n, cambio: cambio / (poses.length - 1), parpadeo: parp / (poses.length - 2) };
}
/** qué se ve de cada mano y dedo en cada cuadro (D-I8-72) */
async function visibles(url: string, a: Parameters<typeof contarVisibles>[2]): Promise<unknown> { const { model, ctl } = await avatar(url); const C = contarVisibles(renderer, { model, ctl, aire: HAIR_AIR[url.includes("hombre") ? "man" : "woman"] }, a); return a.dibujos ? a.dibujos : C; }
/** cruces de brazos (rutina R3) */
async function cruces(url: string, a: Parameters<typeof medirCruces>[2]): Promise<unknown> { const { model, ctl } = await avatar(url); const C = medirCruces(renderer, { model, ctl, aire: HAIR_AIR[url.includes("hombre") ? "man" : "woman"] }, a); return a.dibujos ? a.dibujos : C; }
declare global { interface Window { estudio?: { cruces: typeof cruces; secuencia: typeof secuencia; luz: typeof luz; visibles: typeof visibles; foto: typeof foto; pelicula: typeof pelicula; preparar: (urls: string[]) => Promise<void> } } }
window.estudio = { cruces, secuencia, luz, visibles, foto, pelicula, preparar: async (urls) => { await Promise.all(urls.map(avatar)); } };
