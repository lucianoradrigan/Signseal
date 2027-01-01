/**
 * Cruces de brazos, cuadro a cuadro (rutina R3). Parte de la página del estudio, fuera del build.
 * Dibuja el avatar por partes con su profundidad: entero y cada parte sola. De ahí sale cuánto se ve de cada mano, antebrazo y brazo, qué lo tapa y quién va
 * delante. Cuánto entra una parte en otra se mide aparte, en milímetros y sobre la malla ya doblada: los puntos de una contra la sección de la otra.
 */
import * as THREE from "three";
import type { RigPose } from "@signseal/asl-core";
import type { BaseHandPlan } from "@/avatar/baseHand";
import type { AslModel, AvatarController } from "@/avatar/controller";
import { computeFraming, highestHand, lowestHand } from "@/avatar/scene";

/** 1 mano, 2 antebrazo, 3 brazo del lado izquierdo; 4, 5 y 6, del derecho; 7 tronco, 8 cabeza */
export const NOMBRES = ["", "mano izq", "antebrazo izq", "brazo izq", "mano der", "antebrazo der", "brazo der", "tronco", "cabeza"] as const;
/** pares que se miden, como [parte que entra, parte en la que entra]; en el último, las dos manos */
export const PARES = ["antebrazo-antebrazo", "mano-antebrazo", "mano-brazo", "antebrazo-brazo", "brazo-brazo", "mano-mano"] as const;
export interface Cuadro {
  /** por parte (1 a 6): píxeles sola y píxeles vista */ sola: number[]; vista: number[];
  /** por parte, lo que la tapa: [su propio brazo, el otro brazo, la otra mano, tronco, cabeza] */ tapa: number[][];
  /** píxeles de la pantalla en que los dos lados coinciden (sin los brazos altos) y en cuántos va delante el izquierdo */ cruce: number; izq: number;
  /** lo mismo, solo entre las dos manos */ manos: [number, number];
  /** milímetros que entra cada par de PARES */ mm: number[];
  /** píxeles con el revés de la tela a la vista, en brazos y antebrazos */ reves: number;
}
export type Romper = "atraviesa" | "invertido" | "manga" | undefined;
const W = 320, H = 231, V = 7, DEDOS = /Thumb|Index|Middle|Ring|Little/;
const clase = (n: string): number => {
  const l = n.startsWith("left") ? 0 : n.startsWith("right") ? 3 : -1, r = n.replace(/^(left|right)/, "");
  if (l >= 0) { if (r.startsWith("UpperArm")) return 3 + l; if (r.startsWith("LowerArm") || r === "Elbow") return 2 + l; if (r === "Hand" || DEDOS.test(r)) return 1 + l; }
  return /^(head|jaw|leftEye|rightEye)$/.test(n) ? 8 : 7;
};
const material = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, uniforms: { solo: { value: 0 }, sin: { value: 0 } },
  vertexShader: `attribute float parte; flat varying float vP; varying float vD;\n#include <common>\n#include <skinning_pars_vertex>\n#include <morphtarget_pars_vertex>\nvoid main() { vP = parte;\n#include <begin_vertex>\n#include <morphtarget_vertex>\n#include <skinbase_vertex>\n#include <skinning_vertex>\n#include <project_vertex>\nvD = -mvPosition.z; }`,
  fragmentShader: `uniform float solo; uniform float sin; flat varying float vP; varying float vD; void main() { if (solo > 0.5 ? abs(vP - solo) > 0.5 : abs(vP - sin) < 0.5) discard; float d = clamp((vD - 1.0) / 6.0, 0.0, 0.9999) * 255.0; gl_FragColor = vec4(vP / 255.0, gl_FrontFacing ? 0.0 : 1.0, floor(d) / 255.0, fract(d)); }` });
interface Tubo { a: THREE.Object3D; b: THREE.Object3D }
interface Listo { escena: THREE.Scene; todas: THREE.Mesh[]; mat: ReturnType<typeof material>; destino: THREE.WebGLRenderTarget; px: Uint8Array; puntos: { m: THREE.SkinnedMesh; i: number[] }[][]; tubos: (Tubo | null)[] }
const listos = new WeakMap<AslModel, Listo>();
function preparar(model: AslModel): Listo {
  const escena = new THREE.Scene(), mat = material(), todas: THREE.Mesh[] = [], nombre = new Map([...model.bones].map(([n, b]) => [b as THREE.Object3D, n])), puntos: Listo["puntos"] = Array.from({ length: 7 }, () => []);
  model.root.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh || m.userData.audit || /^zoom/.test(m.name)) return;
    const si = m.geometry.getAttribute("skinIndex"), sw = m.geometry.getAttribute("skinWeight"), P = new Float32Array(si.count), cl = m.skeleton.bones.map((b) => clase(nombre.get(b) ?? b.name)), de: number[][] = Array.from({ length: 9 }, () => []);
    for (let i = 0; i < si.count; i++) { let w = -1; for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > w) { w = sw.getComponent(i, k); P[i] = cl[si.getComponent(i, k)]; } de[P[i]].push(i); }
    for (let p = 1; p <= 6; p++) if (de[p].length) puntos[p].push({ m, i: de[p].filter((_, k) => k % Math.max(1, Math.floor(de[p].length / 900)) === 0) });
    const g = new THREE.BufferGeometry(); for (const k of ["position", "skinIndex", "skinWeight"]) g.setAttribute(k, m.geometry.getAttribute(k)); g.setIndex(m.geometry.getIndex()); g.setAttribute("parte", new THREE.BufferAttribute(P, 1));
    if (m.geometry.morphAttributes.position) { g.morphAttributes.position = m.geometry.morphAttributes.position; g.morphTargetsRelative = m.geometry.morphTargetsRelative; }
    const c = new THREE.SkinnedMesh(g, mat); c.bind(m.skeleton, m.bindMatrix); c.morphTargetInfluences = m.morphTargetInfluences; c.frustumCulled = false; c.matrixAutoUpdate = false; c.userData = { de: m }; escena.add(c); todas.push(c);
  });
  const H_ = (n: string) => model.bones.get(n)!, t = (s: string): (Tubo | null)[] => [null, { a: H_(`${s}LowerArm`), b: H_(`${s}Hand`) }, { a: H_(`${s}UpperArm`), b: H_(`${s}LowerArm`) }];
  return { escena, todas, mat, destino: new THREE.WebGLRenderTarget(V * W, H, { colorSpace: THREE.NoColorSpace, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), px: new Uint8Array(V * W * H * 4), puntos, tubos: [null, ...t("left"), ...t("right")] };
}
const v3 = () => new THREE.Vector3();
/** la sección de un antebrazo o un brazo tal como está doblado ahora: radio por altura y dirección */
function seccion(t: Tubo, P: Float32Array) {
  const a = t.a.getWorldPosition(v3()), ax = t.b.getWorldPosition(v3()).sub(a), L = ax.length(); ax.normalize();
  const e = new THREE.Vector3(0, 0, 1).addScaledVector(ax, -ax.z); if (e.lengthSq() < 1e-4) e.set(1, 0, 0).addScaledVector(ax, -ax.x); e.normalize(); const f = ax.clone().cross(e), NU = 10, NA = 12, B: number[][] = Array.from({ length: NU * NA }, () => []);
  const donde = (x: number, y: number, z: number) => { x -= a.x; y -= a.y; z -= a.z; const u = (x * ax.x + y * ax.y + z * ax.z) / L, p = x * e.x + y * e.y + z * e.z, q = x * f.x + y * f.y + z * f.z; return [u, Math.hypot(p, q), Math.atan2(q, p)]; };
  const cel = (u: number, g: number) => Math.min(NU - 1, Math.max(0, Math.floor(u * NU))) * NA + (Math.floor(((g + Math.PI) / (2 * Math.PI)) * NA) % NA);
  for (let i = 0; i < P.length; i += 3) { const [u, r, g] = donde(P[i], P[i + 1], P[i + 2]); if (u > -0.02 && u < 1.02 && r < 0.13) B[cel(u, g)].push(r); }
  const R = B.map((x) => (x.length ? x.sort((p, q) => p - q)[Math.floor(0.6 * (x.length - 1))] : 0));
  return { /** metros que un punto queda por dentro */ dentro: (x: number, y: number, z: number) => { const [u, r, g] = donde(x, y, z); return u > 0.04 && u < 0.96 ? R[cel(u, g)] - r : -1; } };
}
/** lo que entra de verdad: el tercer punto más hundido, para que uno suelto no cuente */
const hondo = (P: Float32Array, s: ReturnType<typeof seccion>) => { let a = 0, b = 0, c = 0; for (let i = 0; i < P.length; i += 3) { const d = s.dentro(P[i], P[i + 1], P[i + 2]); if (d > c) { if (d > a) { c = b; b = a; a = d; } else if (d > b) { c = b; b = d; } else c = d; } } return c; };
const SEGS: [string, string, number][] = [["Hand", "IndexProximal", 0.014], ["Hand", "MiddleProximal", 0.014], ["Hand", "LittleProximal", 0.014], ["Hand", "ThumbProximal", 0.012], ["ThumbProximal", "ThumbDistal", 0.009], ...["Index", "Middle", "Ring", "Little"].flatMap((d): [string, string, number][] => [[`${d}Proximal`, `${d}Intermediate`, 0.008], [`${d}Intermediate`, `${d}Distal`, 0.007]])];
export interface PedidoCruce { poses: RigPose[]; base: BaseHandPlan | null; cuadros: number[]; giro?: number; romper?: Romper; /** devuelve el dibujo por partes */ dibujos?: string[] }
export function medirCruces(renderer: THREE.WebGLRenderer, { model, ctl, aire }: { model: AslModel; ctl: AvatarController; aire: number }, a: PedidoCruce): Cuadro[] {
  ctl.fitTravel(a.poses); const L = listos.get(model) ?? listos.set(model, preparar(model)).get(model)!, f = computeFraming(model, W / H, a.giro ?? 0, highestHand(model, ctl, a.poses), aire, lowestHand(model, ctl, a.poses)), cam = new THREE.PerspectiveCamera(f.fov, W / H, 0.01, 20);
  cam.position.copy(f.position); cam.lookAt(f.target); cam.updateMatrixWorld(true);
  const b = a.base; ctl.setBaseHand(b && { side: "left", at: b.at, shift: b.shift, palm: b.palm, shape: b.shape, dom: b.dom }); for (let i = 0; i < 8; i++) { ctl.setSignPose(a.poses[0]); ctl.update(1 / 30); }
  const van = new Set(a.cuadros), out: Cuadro[] = [], q = v3(), fondo = renderer.getClearColor(new THREE.Color()), alfa = renderer.getClearAlpha(), hombro = model.bones.get("rightUpperArm")!, hz = hombro.position.clone(); renderer.setClearColor(0, 0);
  const pts = (p: number) => { let n = 0; for (const x of L.puntos[p]) n += x.i.length; const P = new Float32Array(3 * n); let o = 0; for (const { m, i } of L.puntos[p]) { m.skeleton.update(); for (const k of i) { m.getVertexPosition(k, q).applyMatrix4(m.matrixWorld); P[o++] = q.x; P[o++] = q.y; P[o++] = q.z; } } return P; };
  a.poses.forEach((p, i) => {
    if (b) ctl.setBaseProgress(i / Math.max(1, a.poses.length - 1)); ctl.setSignPose(p); ctl.update(1 / 30); if (!van.has(i)) return;
    if (a.romper === "atraviesa" || a.romper === "invertido") {   // el brazo derecho entero hacia el izquierdo: a su misma profundidad, o a 14 cm al otro lado
      // donde las dos siluetas se cruzan vistas de frente: ahí se iguala la profundidad (atraviesa) o se lleva el derecho al otro lado, a 14 cm (invertido)
      const J = (n: string) => model.bones.get(n)!.getWorldPosition(v3()), X = ["left", "right"].map((l) => [J(`${l}LowerArm`), J(`${l}Hand`), J(`${l}MiddleDistal`)]), P = X.map((e) => Array.from({ length: 21 }, (_, k) => (k < 13 ? e[0].clone().lerp(e[1], k / 12) : e[1].clone().lerp(e[2], (k - 12) / 8)))); let m = Infinity, d = 0;
      for (const u of P[0]) for (const w of P[1]) { const x = Math.hypot(u.x - w.x, u.y - w.y); if (x < m) { m = x; d = u.z - w.z; } }
      hombro.position.add(hombro.parent!.worldToLocal(hombro.getWorldPosition(v3()).add(new THREE.Vector3(0, 0, a.romper === "atraviesa" ? d : d + (d < 0 ? -0.14 : 0.14)))).sub(hombro.position));
    }
    model.root.updateMatrixWorld(true); for (const m of L.todas) m.matrix.copy((m.userData.de as THREE.Mesh).matrixWorld);
    L.destino.scissorTest = false; L.destino.viewport.set(0, 0, V * W, H); renderer.setRenderTarget(L.destino); renderer.autoClear = false; renderer.clear();
    for (let k = 0; k < V; k++) {
      const M = L.mat; M.uniforms.solo.value = k; M.uniforms.sin.value = !k && a.romper === "manga" ? 2 : 0; M.uniformsNeedUpdate = true;
      L.destino.viewport.set(k * W, 0, W, H); L.destino.scissor.set(k * W, 0, W, H); L.destino.scissorTest = true; renderer.setRenderTarget(L.destino); renderer.render(L.escena, cam);
    }
    L.destino.scissorTest = false; renderer.autoClear = true; renderer.readRenderTargetPixels(L.destino, 0, 0, V * W, H, L.px); const px = L.px;
    const c: Cuadro = { sola: Array(7).fill(0), vista: Array(7).fill(0), tapa: Array.from({ length: 7 }, () => Array(5).fill(0)), cruce: 0, izq: 0, manos: [0, 0], mm: Array(6).fill(0), reves: 0 }, prof = (o: number) => px[o + 2] + px[o + 3] / 255;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = (y * V * W + x) * 4, t = px[o]; if (!t && a.romper !== "manga") continue; if (px[o + 1] && t >= 2 && t <= 6 && t !== 4) c.reves++; if (t >= 1 && t <= 6) c.vista[t]++;
      let l = 0, r = 0, zl = 1e9, zr = 1e9;
      for (let k = 1; k <= 6; k++) {
        const s = o + k * W * 4; if (!px[s]) continue; c.sola[k]++; if (k !== 3 && k !== 6) { const z = prof(s); if (k < 4) { if (z < zl) { zl = z; l = k; } } else if (z < zr) { zr = z; r = k; } }
        if (t !== k) { const mio = k <= 3 ? 0 : 3; c.tapa[k][t === 7 ? 3 : t === 8 ? 4 : t > mio && t <= mio + 3 ? 0 : t === 1 || t === 4 ? 2 : 1]++; }
      }
      if (l && r) { c.cruce++; if (zl < zr) c.izq++; if (l === 1 && r === 4) { c.manos[0]++; if (zl < zr) c.manos[1]++; } }
    }
    // milímetros: solo si los dos brazos están cerca
    const J = (n: string) => model.bones.get(n)!.getWorldPosition(v3()), eje = (s: string) => [J(`${s}UpperArm`), J(`${s}LowerArm`), J(`${s}Hand`), J(`${s}MiddleDistal`)], A = eje("left"), B = eje("right"); let cerca = Infinity;
    for (let m = 0; m < 3; m++) for (let n = 0; n < 3; n++) for (let u = 0; u <= 1; u += 0.25) for (let w = 0; w <= 1; w += 0.25) cerca = Math.min(cerca, A[m].clone().lerp(A[m + 1], u).distanceTo(B[n].clone().lerp(B[n + 1], w)));
    if (cerca < 0.16) {
      const P = [null, ...[1, 2, 3, 4, 5, 6].map(pts)] as Float32Array[], S = [2, 3, 5, 6].reduce((o, k) => { o[k] = seccion(L.tubos[k]!, P[k]); return o; }, {} as Record<number, ReturnType<typeof seccion>>), h = (p: number, s: number) => 1000 * hondo(P[p], S[s]);
      c.mm = [Math.max(h(2, 5), h(5, 2)), Math.max(h(1, 5), h(4, 2)), Math.max(h(1, 6), h(4, 3)), Math.max(h(2, 6), h(5, 3), h(3, 5), h(6, 2)), Math.max(h(3, 6), h(6, 3)), 0].map((x) => Math.round(x * 10) / 10);
      const seg = (s: string) => SEGS.map(([m, n, r]) => [J(s + m), J(s + n), r] as const), SL = seg("left"), SR = seg("right"), la = new THREE.Line3(); let mm = 0;
      for (const [x, y, r] of SL) for (const [u, w, s] of SR) for (let k = 0; k <= 4; k++) { const d = la.set(x, y).closestPointToPoint(u.clone().lerp(w, k / 4), true, q).distanceTo(u.clone().lerp(w, k / 4)); mm = Math.max(mm, r + s - d); } c.mm[5] = Math.round(mm * 1e4) / 10;
    }
    if (a.dibujos) { const cv = document.createElement("canvas"), g = cv.getContext("2d")!; cv.width = W; cv.height = H; const im = g.createImageData(W, H), C = [[241, 241, 238], [255, 190, 120], [230, 90, 40], [150, 40, 20], [140, 220, 255], [40, 130, 230], [20, 50, 140], [190, 190, 185], [150, 150, 145]]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * V * W + x) * 4, j = ((H - 1 - y) * W + x) * 4; im.data.set([...(px[o + 1] && px[o] < 8 ? [255, 0, 255] : C[px[o]] ?? C[0]), 255], j); } g.putImageData(im, 0, 0); a.dibujos.push(cv.toDataURL("image/png")); }
    hombro.position.copy(hz); out.push(c);
  });
  renderer.setRenderTarget(null); renderer.setClearColor(fondo, alfa); ctl.setBaseHand(null); for (let i = 0; i < 12; i++) ctl.update(1 / 30);
  return out;
}
