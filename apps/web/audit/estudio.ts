/**
 * S3: dibuja los avatares activos con la escena, la luz y la mano suelta de la app. Página local que solo abre laminas.ts con
 * un navegador sin ventana; no forma parte del build.
 */
import * as THREE from "three";
import type { RigPose } from "@signseal/asl-core";
import { createAvatarController } from "@/avatar/controller";
import { loadAslModel } from "@/avatar/load";
import { addAslLights, computeFraming, HAIR_AIR, setupRenderer } from "@/avatar/scene";
import { zoomHandMeshes } from "@/avatar/zoomHand";

export interface Toma {
  /** dirección del GLB */ url: string;
  /** hasta 9 cuadros seguidos: se dibuja el último y los anteriores cierran el contacto pulgar–dedo */
  poses: RigPose[];
  /** `cara`: la cabeza y lo que la toca; `manos`: las dos manos (T12) */
  vista: "cuerpo" | "mano" | "cara" | "manos"; lado: "left" | "right";
  /** solo la mano, como en Spelling */ sola?: boolean;
  giro?: number; W: number; H: number;
  /** alto que abarca la vista de la mano, en largos de palma */ palmas?: number;
}
const FONDO = 0xf1f1ee, canvas = document.getElementById("c") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
setupRenderer(renderer); renderer.setClearColor(FONDO, 1); renderer.setPixelRatio(1);

const listos = new Map<string, Promise<{ scene: THREE.Scene; model: Awaited<ReturnType<typeof loadAslModel>>; ctl: ReturnType<typeof createAvatarController> }>>();
const avatar = (q: string) => {
  if (!listos.has(q)) listos.set(q, (async () => {
    const model = await loadAslModel(renderer, q), scene = new THREE.Scene(), ctl = createAvatarController(model, { log: () => {}, random: () => 0.5 });
    ctl.setIdle(false); addAslLights(scene); scene.add(model.root);
    return { scene, model, ctl };
  })());
  return listos.get(q)!;
};

async function foto(t: Toma): Promise<string> {
  const { scene, model, ctl } = await avatar(t.url), P = (n: string) => model.bones.get(n)!.getWorldPosition(new THREE.Vector3());
  for (const p of [...Array(8).fill(t.poses[0]), ...t.poses]) { ctl.setSignPose(p); ctl.update(1 / 30); }
  model.root.updateMatrixWorld(true);
  renderer.setSize(t.W, t.H, false);
  const cam = new THREE.PerspectiveCamera(30, t.W / t.H, 0.01, 20), ocultas: THREE.Object3D[] = [];
  let zoom: THREE.SkinnedMesh[] = [];
  if (t.vista === "cuerpo") {
    const f = computeFraming(model, t.W / t.H, 0, Math.max(P("leftMiddleDistal").y, P("rightMiddleDistal").y) + 0.03, HAIR_AIR[t.url.includes("hombre") ? "man" : "woman"]);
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
    const nodo = t.sola ? model.root.getObjectByName(`hand_${t.lado}`) : undefined;
    if (nodo) {
      zoom = zoomHandMeshes(THREE, nodo, t.lado);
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
declare global { interface Window { estudio?: { foto: typeof foto; preparar: (urls: string[]) => Promise<void> } } }
window.estudio = { foto, preparar: async (urls) => { await Promise.all(urls.map(avatar)); } };
