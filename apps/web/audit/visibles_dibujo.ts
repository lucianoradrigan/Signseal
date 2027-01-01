/**
 * Qué se ve de cada mano y de cada dedo en cada cuadro (D-I8-72). Dibuja el avatar con un color liso por parte, sin luz ni bordes suaves, tres veces: entero, solo la mano
 * izquierda y solo la derecha. Donde la mano sola tiene un píxel y el avatar entero muestra otra cosa, esa otra cosa la tapa. Parte de la página del estudio, fuera del build.
 */
import * as THREE from "three";
import type { RigPose } from "@signseal/asl-core";
import type { BaseHandPlan } from "@/avatar/baseHand";
import type { AslModel, AvatarController } from "@/avatar/controller";
import { computeFraming, highestHand, lowestHand } from "@/avatar/scene";

/** 1–6 mano izquierda (palma, pulgar…meñique), 7–12 derecha, 20 tronco, 21 cabeza, 22 y 23 brazo y antebrazo izquierdos, 24 y 25 derechos */
export const PARTES = 26;
export interface Conteo {
  /** por mano: píxeles de cada parte con la mano sola y con todo el avatar */ sola: number[][]; vista: number[][];
  /** por mano: qué tapa lo que falta: tronco, cabeza, su brazo, el otro brazo, la otra mano */ tapa: number[][];
  /** por mano y dedo (índice…meñique): largo proyectado, en píxeles */ largo: number[][];
  /** por mano: puntos fuera del lienzo, de 21 */ fuera: number[];
  /** píxeles en que se ve la cara de dentro de la ropa, la piel o la cabeza: un hueco de la malla. En el tronco, la cabeza, los brazos y los antebrazos */ hueco: number[];
}
const W = 480, H = 346, DEDOS = ["Thumb", "Index", "Middle", "Ring", "Little"];
const material = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false,
  vertexShader: `attribute float parte; flat varying float vP;\n#include <common>\n#include <skinning_pars_vertex>\n#include <morphtarget_pars_vertex>\nvoid main() { vP = parte;\n#include <begin_vertex>\n#include <morphtarget_vertex>\n#include <skinbase_vertex>\n#include <skinning_vertex>\n#include <project_vertex>\n}`,
  fragmentShader: `flat varying float vP; void main() { gl_FragColor = vec4(vP / 255.0, gl_FrontFacing ? 0.0 : 1.0, 0.0, 1.0); }` });
const clase = (n: string): number => {
  const l = n.startsWith("left") ? 0 : n.startsWith("right") ? 1 : -1, r = n.replace(/^(left|right)/, "");
  if (l >= 0) { if (r.startsWith("UpperArm")) return 22 + 2 * l; if (r.startsWith("LowerArm") || r === "Elbow") return 23 + 2 * l; const d = DEDOS.findIndex((x) => r.startsWith(x)); if (d >= 0) return 2 + d + 6 * l; if (r === "Hand") return 1 + 6 * l; }
  return /^(head|jaw|leftEye|rightEye)$/.test(n) ? 21 : 20;
};
interface Listo { escena: THREE.Scene; manos: THREE.Object3D[]; todas: THREE.Mesh[]; destino: THREE.WebGLRenderTarget; px: Uint8Array }
const listos = new WeakMap<AslModel, Listo>();
function preparar(model: AslModel): Listo {
  const escena = new THREE.Scene(), mat = material(), todas: THREE.Mesh[] = [], manos: THREE.Object3D[] = [];
  const nombre = new Map([...model.bones].map(([n, b]) => [b as THREE.Object3D, n]));
  model.root.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh || m.userData.audit || /^zoom/.test(m.name)) return;
    const si = m.geometry.getAttribute("skinIndex"), sw = m.geometry.getAttribute("skinWeight"), P = new Float32Array(si.count), cl = m.skeleton.bones.map((b) => clase(nombre.get(b) ?? b.name));
    for (let i = 0; i < si.count; i++) { let w = -1; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > w) { w = sw.getComponent(i, k); P[i] = cl[si.getComponent(i, k)]; } }
    const g = new THREE.BufferGeometry(); for (const k of ["position", "skinIndex", "skinWeight"]) g.setAttribute(k, m.geometry.getAttribute(k)); g.setIndex(m.geometry.getIndex()); g.setAttribute("parte", new THREE.BufferAttribute(P, 1));
    if (m.geometry.morphAttributes.position) { g.morphAttributes.position = m.geometry.morphAttributes.position; g.morphTargetsRelative = m.geometry.morphTargetsRelative; }
    const c = new THREE.SkinnedMesh(g, mat); c.bind(m.skeleton, m.bindMatrix); c.morphTargetInfluences = m.morphTargetInfluences; c.frustumCulled = false; c.matrixAutoUpdate = false; c.userData = { de: m, lado: /hand_left/.test(m.name) ? 0 : /hand_right/.test(m.name) ? 1 : -1 };
    escena.add(c); todas.push(c); if (c.userData.lado >= 0) manos[c.userData.lado as number] = c;
  });
  return { escena, manos, todas, destino: new THREE.WebGLRenderTarget(3 * W, H, { colorSpace: THREE.NoColorSpace }), px: new Uint8Array(3 * W * H * 4) };
}
export interface Pedido { poses: RigPose[]; base: BaseHandPlan | null; /** cuadros que se cuentan */ cuadros: number[]; giro?: number; /** devuelve además el dibujo por partes de cada cuadro, con los huecos en blanco */ dibujos?: string[] }
export function contarVisibles(renderer: THREE.WebGLRenderer, { model, ctl, aire }: { model: AslModel; ctl: AvatarController; aire: number }, a: Pedido): Conteo[] {
  ctl.fitTravel(a.poses); const L = listos.get(model) ?? listos.set(model, preparar(model)).get(model)!, f = computeFraming(model, W / H, a.giro ?? 0, highestHand(model, ctl, a.poses), aire, lowestHand(model, ctl, a.poses)), cam = new THREE.PerspectiveCamera(f.fov, W / H, 0.01, 20);
  cam.position.copy(f.position); cam.lookAt(f.target); cam.updateMatrixWorld(true);
  const b = a.base; ctl.setBaseHand(b && { side: "left", at: b.at, shift: b.shift, palm: b.palm, shape: b.shape, dom: b.dom });
  for (let i = 0; i < 8; i++) { ctl.setSignPose(a.poses[0]); ctl.update(1 / 30); }
  const van = new Set(a.cuadros), out: Conteo[] = [], v = new THREE.Vector3(), px32 = new Uint32Array(L.px.buffer);
  const pantalla = (hueso: string) => { model.bones.get(hueso)!.getWorldPosition(v).project(cam); return [((v.x + 1) * W) / 2, ((v.y + 1) * H) / 2]; };
  const fondo = renderer.getClearColor(new THREE.Color()), alfa = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.setRenderTarget(L.destino); L.destino.scissorTest = false;
  a.poses.forEach((p, i) => {
    if (b) ctl.setBaseProgress(i / Math.max(1, a.poses.length - 1)); ctl.setSignPose(p); ctl.update(1 / 30); if (!van.has(i)) return;
    model.root.updateMatrixWorld(true); for (const m of L.todas) { m.matrix.copy((m.userData.de as THREE.Mesh).matrixWorld); }
    renderer.autoClear = false; renderer.clear();
    for (let k = 0; k < 3; k++) { for (const m of L.todas) m.visible = !k || m.userData.lado === k - 1; L.destino.viewport.set(k * W, 0, W, H); renderer.setRenderTarget(L.destino); renderer.render(L.escena, cam); }
    L.destino.viewport.set(0, 0, 3 * W, H); renderer.setRenderTarget(L.destino); renderer.autoClear = true; renderer.readRenderTargetPixels(L.destino, 0, 0, 3 * W, H, L.px);
    const c: Conteo = { sola: [Array(6).fill(0), Array(6).fill(0)], vista: [Array(6).fill(0), Array(6).fill(0)], tapa: [Array(5).fill(0), Array(5).fill(0)], largo: [], fuera: [0, 0], hueco: [0, 0, 0, 0] };
    for (let y = 0; y < H; y++) for (let x = 0, o = y * 3 * W; x < W; x++, o++) {
      const q = px32[o] & 255, back = (px32[o] >> 8) & 255; if (back && q >= 20) c.hueco[q === 20 ? 0 : q === 21 ? 1 : q % 2 ? 3 : 2]++;
      if (q >= 1 && q <= 12) c.vista[q > 6 ? 1 : 0][(q - 1) % 6]++;
      for (let h = 0; h < 2; h++) { const s = px32[o + (h + 1) * W] & 255; if (s < 1 || s > 12) continue; c.sola[h][(s - 1) % 6]++; if (q === s || (q >= 1 && q <= 12 && (q > 6 ? 1 : 0) === h)) continue; c.tapa[h][q === 20 ? 0 : q === 21 ? 1 : q >= 22 ? ((q - 22) >> 1 === h ? 2 : 3) : 4]++; }
    }
    if (a.dibujos) {
      const cv = document.createElement("canvas"), g = cv.getContext("2d")!; cv.width = W; cv.height = H; const im = g.createImageData(W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = px32[y * 3 * W + x], id = q & 255, j = ((H - 1 - y) * W + x) * 4, z = (q >> 8) & 255; im.data.set(z ? [255, 255, 255, 255] : id ? [(id * 67) % 200, (id * 131) % 200, (id * 29) % 200, 255] : [20, 20, 20, 255], j); }
      g.putImageData(im, 0, 0); a.dibujos.push(cv.toDataURL("image/png"));
    }
    for (const [h, lado] of ["left", "right"].entries()) {
      const pts = [`${lado}Hand`, ...DEDOS.flatMap((d) => (d === "Thumb" ? ["Metacarpal", "Proximal", "Distal"] : ["Proximal", "Intermediate", "Distal"]).map((s) => `${lado}${d}${s}`))].map(pantalla);
      c.fuera[h] = pts.filter(([x, y]) => x < 0 || y < 0 || x > W || y > H).length;
      c.largo[h] = [4, 7, 10, 13].map((k) => 1.35 * (Math.hypot(pts[k][0] - pts[k + 1][0], pts[k][1] - pts[k + 1][1]) + Math.hypot(pts[k + 1][0] - pts[k + 2][0], pts[k + 1][1] - pts[k + 2][1])));
    }
    out.push(c);
  });
  renderer.setRenderTarget(null); renderer.setClearColor(fondo, alfa); ctl.setBaseHand(null); for (let i = 0; i < 12; i++) ctl.update(1 / 30);
  return out;
}
