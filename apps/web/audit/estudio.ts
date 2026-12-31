/**
 * S3: dibuja los avatares activos con la escena, la luz y la mano suelta de la app. Página local que solo abre laminas.ts con
 * un navegador sin ventana; no forma parte del build.
 */
import * as THREE from "three";
import type { RigPose } from "@signseal/asl-core";
import { createAvatarController } from "@/avatar/controller";
import { loadAslModel } from "@/avatar/load";
import { addAslLights, applyRealism, computeFraming, HAIR_AIR, setupRenderer, tuneAslLights } from "@/avatar/scene";
import { zoomHandMeshes } from "@/avatar/zoomHand";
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
  const { scene, model, ctl } = await avatar(url), v = new THREE.Vector3(), out: string[] = []; let alto = -Infinity;
  for (const p of poses) { ctl.setSignPose(p); ctl.update(1 / 30); for (const n of ["leftMiddleDistal", "rightMiddleDistal"]) alto = Math.max(alto, model.bones.get(n)!.getWorldPosition(v).y); }
  const f = computeFraming(model, W / H, 0, alto + 0.03, HAIR_AIR[url.includes("hombre") ? "man" : "woman"]), cam = new THREE.PerspectiveCamera(f.fov, W / H, 0.01, 20); cam.position.copy(f.position); cam.lookAt(f.target);
  renderer.setSize(W, H, false);
  for (let i = 0; i < 8; i++) { ctl.setSignPose(poses[0]); ctl.update(1 / 30); }
  poses.forEach((p, i) => { ctl.setSignPose(p); ctl.update(1 / 30); if (i % cada) return; model.root.updateMatrixWorld(true); renderer.render(scene, cam); out.push(canvas.toDataURL("image/jpeg", 0.88)); });
  return out;
}
/** qué se ve de cada mano y dedo en cada cuadro (D-I8-72) */
async function visibles(url: string, a: Parameters<typeof contarVisibles>[2]): Promise<unknown> { const { model, ctl } = await avatar(url); const C = contarVisibles(renderer, { model, ctl, aire: HAIR_AIR[url.includes("hombre") ? "man" : "woman"] }, a); return a.dibujos ? a.dibujos : C; }
declare global { interface Window { estudio?: { visibles: typeof visibles; foto: typeof foto; pelicula: typeof pelicula; preparar: (urls: string[]) => Promise<void> } } }
window.estudio = { visibles, foto, pelicula, preparar: async (urls) => { await Promise.all(urls.map(avatar)); } };
