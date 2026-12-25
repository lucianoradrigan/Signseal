/**
 * T15: dibuja los avatares activos para auditar la malla (criterios en D-I8-66). Dos cámaras: el zoom de manos de la app, con sus luces, su contorno y la
 * mano suelta, y una cámara libre alrededor del cuerpo. Con `reves` no se dibuja el color: gris si se ve la cara de fuera de un triángulo y magenta si se
 * ve el revés, que solo pasa por un hueco o un triángulo dado vuelta. Página local que abre auditoria_malla.ts; no forma parte del build.
 */
import * as THREE from "three";
import { OutlineEffect } from "three/examples/jsm/effects/OutlineEffect.js";
import type { RigPose } from "@signseal/asl-core";
import { createAvatarController } from "@/avatar/controller";
import { createHandCamera, handReader } from "@/avatar/handCamera";
import { loadAslModel } from "@/avatar/load";
import { addAslLights, setupRenderer, tuneAslLights } from "@/avatar/scene";
import { zoomHandMeshes } from "@/avatar/zoomHand";
import { autoView, type HandViewName, NEAR, type Side } from "@/lib/handView";

export type Camara =
  | { tipo: "zoom"; vista: HandViewName; lado: Side; /** 1 = el encuadre de la app */ acerca?: number }
  | { tipo: "libre"; /** hueso en el centro del cuadro */ hueso: string; sube?: number; /** alto que abarca, en metros */ alto: number; /** grados: 0 de frente, 90 desde su izquierda, 180 por detrás */ giro: number; /** grados: + desde arriba */ altura?: number };
export interface TomaMalla {
  url: string; poses: RigPose[]; camara: Camara; W: number; H: number; reves?: boolean;
  /** expresiones ARKit */ cara?: Record<string, number>;
  /** no dibuja esta malla, para saber de quién es lo que se ve */ sin?: "body" | "head";
  /** errores a propósito, para probar la medida */ romper?: "vuelta" | "hueco";
}
/** mancha de píxeles del revés: tamaño, centro, y la malla y el hueso que hay ahí */
export interface Mancha { px: number; x: number; y: number; malla: string; hueso: string; /** ¿el triángulo mira al revés que sus normales? (dado vuelta, no hueco) */ vuelta: boolean }
export interface FotoMalla { png: string; manchas: Mancha[]; /** píxeles del avatar */ silueta: number }

const canvas = document.getElementById("c") as HTMLCanvasElement, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
setupRenderer(renderer); renderer.setPixelRatio(1);
const contorno = new OutlineEffect(renderer, { defaultThickness: 0.007, defaultColor: [0.24, 0.12, 0.08], defaultAlpha: 1 });   // el del reproductor
const REVES = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
REVES.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "outgoingLight = gl_FrontFacing ? vec3(0.45) : vec3(1.0, 0.0, 1.0);\n#include <opaque_fragment>"); };

type Listo = { scene: THREE.Scene; model: Awaited<ReturnType<typeof loadAslModel>>; ctl: ReturnType<typeof createAvatarController>; manos: ReturnType<typeof handReader>; luces: THREE.Group; cam: ReturnType<typeof createHandCamera> };
const listos = new Map<string, Promise<Listo>>();
/** triángulos grandes y a la vista de frente: el centro del pecho. `vuelta` los invierte y `hueco` los quita */
function rompe(root: THREE.Object3D, como: "vuelta" | "hueco") {
  const body = root.getObjectByName("body") as THREE.SkinnedMesh, g = (body.isMesh ? body : (body.children[0] as THREE.SkinnedMesh)).geometry, P = g.getAttribute("position"), I = Array.from(g.getIndex()!.array), out: number[] = [];
  g.computeBoundingBox(); const y = g.boundingBox!.min.y + 0.8 * (g.boundingBox!.max.y - g.boundingBox!.min.y);
  for (let t = 0; t < I.length; t += 3) {
    const v = I.slice(t, t + 3), c = [0, 1, 2].map((k) => v.reduce((s, i) => s + P.getComponent(i, k), 0) / 3), cerca = Math.hypot(c[0], c[1] - y) < 0.03 && c[2] > 0;
    if (!cerca) out.push(...v); else if (como === "vuelta") out.push(v[0], v[2], v[1]);
  }
  g.setIndex(out);
}
const avatar = (q: string, romper?: "vuelta" | "hueco") => {
  const k = `${q}|${romper ?? ""}`;
  if (!listos.has(k)) listos.set(k, (async () => {
    const model = await loadAslModel(renderer, q), scene = new THREE.Scene(), ctl = createAvatarController(model, { log: () => {}, random: () => 0.5 });
    if (romper) rompe(model.root, romper);
    ctl.setIdle(false); tuneAslLights(addAslLights(scene), model.root); scene.add(model.root);
    // luces propias del recuadro de la mano, como en SignPlayer
    const cam = createHandCamera(), luces = new THREE.Group();
    for (const [c, i, x, y, z] of [[0xfff1e6, 0.9, -0.35, 0.45, 0.6], [0xe8eeff, 0.25, 0.5, -0.1, 0.4], [0xffffff, 0.7, 0.1, 0.5, -0.8]] as const) { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); l.target.position.set(0, 0, -1); luces.add(l, l.target); }
    cam.camera.add(luces); scene.add(cam.camera); luces.visible = false;
    return { scene, model, ctl, manos: handReader(model.root), luces, cam };
  })());
  return listos.get(k)!;
};

function manchas(W: number, H: number, cam: THREE.Camera, objetos: THREE.Object3D[]): { manchas: Mancha[]; silueta: number } {
  const gl = renderer.getContext(), px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const m = new Uint8Array(W * H), out: Mancha[] = []; let silueta = 0;
  for (let i = 0; i < W * H; i++) { const [r, g, b] = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]; if (!(r > 235 && g > 235 && b > 230)) silueta++; if (r > 200 && b > 200 && g < 90) m[i] = 1; }
  const rayo = new THREE.Raycaster();
  for (let i = 0; i < m.length; i++) {
    if (m[i] !== 1) continue;
    const pila = [i], ids: number[] = []; m[i] = 2;
    while (pila.length) { const j = pila.pop()!, x = j % W; ids.push(j); for (const k of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) if (k >= 0 && k < m.length && m[k] === 1) { m[k] = 2; pila.push(k); } }
    if (ids.length < 25) continue;
    // el píxel de la mancha más cercano a su centro: el centro mismo puede caer fuera si es un arco
    const cx = ids.reduce((s, j) => s + (j % W), 0) / ids.length, cy = ids.reduce((s, j) => s + Math.floor(j / W), 0) / ids.length, j = ids.reduce((a, b) => (Math.hypot((a % W) - cx, Math.floor(a / W) - cy) <= Math.hypot((b % W) - cx, Math.floor(b / W) - cy) ? a : b));
    const x = j % W, y = Math.floor(j / W); rayo.setFromCamera(new THREE.Vector2(((x + 0.5) / W) * 2 - 1, ((y + 0.5) / H) * 2 - 1), cam);
    const h = rayo.intersectObjects(objetos, false)[0]; let hueso = "", malla = "", vuelta = false;
    if (h?.face) {
      const s = h.object as THREE.SkinnedMesh, g = s.geometry, si = g.getAttribute("skinIndex"), sw = g.getAttribute("skinWeight"), N = g.getAttribute("normal"), P = g.getAttribute("position"), v = (at: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, n: number) => new THREE.Vector3().fromBufferAttribute(at as THREE.BufferAttribute, n);
      const k = [0, 1, 2, 3].reduce((a, b) => (sw.getComponent(h.face!.a, b) > sw.getComponent(h.face!.a, a) ? b : a)); hueso = s.skeleton.bones[si.getComponent(h.face.a, k)].name; malla = s.name;
      const [a, b, c] = [h.face.a, h.face.b, h.face.c].map((n) => v(P, n)); vuelta = b.sub(a).cross(c.sub(a)).dot(v(N, h.face.a).add(v(N, h.face.b)).add(v(N, h.face.c))) < 0;
    }
    out.push({ px: ids.length, x: Math.round(cx), y: Math.round(H - 1 - cy), malla, hueso, vuelta });
  }
  return { manchas: out.sort((a, b) => b.px - a.px), silueta };
}

async function foto(t: TomaMalla): Promise<FotoMalla> {
  const { scene, model, ctl, manos, luces, cam } = await avatar(t.url, t.romper), c = t.camara;
  ctl.setBlendshapes({ jawOpen: 0, eyeBlinkLeft: 0, eyeBlinkRight: 0, ...t.cara });
  for (const p of [...Array(8).fill(t.poses[0]), ...t.poses]) { ctl.setSignPose(p); ctl.update(1 / 30); }
  model.root.updateMatrixWorld(true); renderer.setSize(t.W, t.H, false); renderer.setClearColor(t.reves ? 0xffffff : 0xf1f1ee, 1);
  let camera: THREE.PerspectiveCamera, zoom: THREE.SkinnedMesh[] = []; const ocultas: THREE.Object3D[] = [];
  if (c.tipo === "zoom") {
    cam.cut(); cam.update({ hands: [manos(c.lado)!], view: { ...autoView(c.vista), zoom: c.acerca ?? 1 }, aspect: t.W / t.H, near: NEAR.alone, follow: () => 1 }); camera = cam.camera;
    zoom = zoomHandMeshes(THREE, model.root, c.lado);
    model.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) { o.visible = false; ocultas.push(o); } });
    for (const z of zoom) z.visible = true;
  } else {
    const o = model.bones.get(c.hueso)!.getWorldPosition(new THREE.Vector3()), g = (c.giro * Math.PI) / 180, a = ((c.altura ?? 0) * Math.PI) / 180, d = c.alto / 2 / Math.tan((15 * Math.PI) / 180); o.y += c.sube ?? 0;
    camera = new THREE.PerspectiveCamera(30, t.W / t.H, 0.01, 20); camera.position.copy(o).add(new THREE.Vector3(Math.sin(g) * Math.cos(a) * d, Math.sin(a) * d, Math.cos(g) * Math.cos(a) * d)); camera.lookAt(o); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  }
  if (t.sin) model.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible && (o.name.startsWith(t.sin!) || o.parent?.name === t.sin)) { o.visible = false; ocultas.push(o); } });
  let r = { manchas: [] as Mancha[], silueta: 0 };
  renderer.autoClear = true; renderer.clear();              // OutlineEffect dibuja sin limpiar, y con preserveDrawingBuffer quedaba debajo la mano de la foto anterior
  if (t.reves) {
    scene.overrideMaterial = REVES; renderer.render(scene, camera); scene.overrideMaterial = null;
    const vis: THREE.Object3D[] = []; model.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) vis.push(o); });
    r = manchas(t.W, t.H, camera, vis);
  } else if (zoom.length) { luces.visible = true; contorno.render(scene, camera); luces.visible = false; } else renderer.render(scene, camera);
  const png = canvas.toDataURL("image/png");
  for (const z of zoom) z.visible = false;
  for (const o of ocultas) o.visible = true;
  return { png, ...r };
}
declare global { interface Window { malla?: { foto: typeof foto; preparar: (urls: string[]) => Promise<void> } } }
window.malla = { foto, preparar: async (urls) => { await Promise.all(urls.map((u) => avatar(u))); } };
