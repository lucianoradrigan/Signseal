/**
 * avatarController (I6): API de animación ASL sobre un esqueleto VRM 1.0 cualquiera (GLB del avatar o esqueleto
 * sintético en los tests). No contiene geometría del personaje.
 *
 * Capas, en este orden (cada una se escribe encima de la anterior):
 *   1. idle: respiración (pecho ±0,6° a 0,25 Hz), parpadeo cada 2–6 s (150 ms, ambos ojos) y microsacadas de mirada.
 *      Se atenúa al 20 % mientras hay una seña o un preset activo y vuelve en 400 ms.
 *   2. seña (cuerpo y manos): clip del GLB, poses del solver de I3 (playSign / setSignPose), IK de brazo y formas de mano.
 *   3. marcadores no manuales (cara y cabeza): presets y setBlendshape.
 * En la cara, el valor final de cada blendshape lo da la capa más alta que lo define: el idle nunca pisa a las otras.
 */
import * as THREE from "three";
import { BONE_INDEX as CBI, FACE_MAP, type FaceTouch, fk, type HandTouch, HEAD_NOSE, restPose, SHOULDER_WIDTH, solveSequence, TEMPLATE_ASPECT, TRUNK_LOW, type RigPose } from "@signseal/asl-core";
import { makeRetarget } from "./retarget";
import { type ArmPlan, type Crossing, planSteps, type PlanFrame } from "./armPlan";
import { type Squash, squashSteps } from "./squash";
import { headFront, trunkFront, trunkFrontSoft } from "./trunk";
import { ARKIT_52, arkitAliases, CAMERA, HAND_SHAPES, LIMITS, parseHeadMotion, PRESETS, REQUIRED_BONES, toArkit, type FingerName, type HandAngles } from "./spec";

export type Side = "left" | "right";
export interface AslModel { root: THREE.Object3D; bones: Map<string, THREE.Bone>; meshes: THREE.Mesh[]; clips: THREE.AnimationClip[]; missingBones: string[] }
/** mano dominante de una seña armada sobre la mano base: forma, dedo que toca, palma y número de toques */
export interface BaseDom { shape: string | HandAngles; finger: FingerName; palm: "up" | "down"; taps: number }
export interface ControllerOpts { armR?: Record<Side, number>; log?: (msg: string) => void; random?: () => number; /** sin corrección de alcance (I7) */ noReach?: boolean; /** las mangas se preparan en `fitSteps`, por trozos, y no al crear el avatar (D-I8-93) */ later?: boolean }

const DEG = Math.PI / 180;
const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
/** vector más corto del segmento `c`–`d` al `a`–`b` corrido `v` */
const between = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, v: THREE.Vector3) => {
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, wx = d.x - c.x, wy = d.y - c.y, wz = d.z - c.z, rx = a.x + v.x - c.x, ry = a.y + v.y - c.y, rz = a.z + v.z - c.z;
  const A = ux * ux + uy * uy + uz * uz, E = wx * wx + wy * wy + wz * wz, F = wx * rx + wy * ry + wz * rz, C = ux * rx + uy * ry + uz * rz, H = ux * wx + uy * wy + uz * wz, den = A * E - H * H;
  let s = den > 1e-12 ? clamp((H * F - C * E) / den, 0, 1) : 0, t = (H * s + F) / Math.max(E, 1e-12);
  if (t < 0) { t = 0; s = clamp(-C / Math.max(A, 1e-12), 0, 1); } else if (t > 1) { t = 1; s = clamp((H - C) / Math.max(A, 1e-12), 0, 1); }
  return { x: rx + ux * s - wx * t, y: ry + uy * s - wy * t, z: rz + uz * s - wz * t };
};
const FINGERS: FingerName[] = ["thumb", "index", "middle", "ring", "little"];
const SEG: Record<FingerName, string[]> = {
  thumb: ["ThumbMetacarpal", "ThumbProximal", "ThumbDistal"], index: ["IndexProximal", "IndexIntermediate", "IndexDistal"],
  middle: ["MiddleProximal", "MiddleIntermediate", "MiddleDistal"], ring: ["RingProximal", "RingIntermediate", "RingDistal"],
  little: ["LittleProximal", "LittleIntermediate", "LittleDistal"],
};
/** nombres canónicos que el visor busca (VRM 1.0 + los del contrato de asl-core) */
const KNOWN = new Set([...REQUIRED_BONES, "leftUpperLeg", "leftLowerLeg", "leftFoot", "leftToes", "rightUpperLeg", "rightLowerLeg", "rightFoot", "rightToes"]);

/** busca cada hueso canónico por su nombre real (bone_map.json: canónico → real; sin mapa, el nombre VRM tal cual) */
export function resolveBones(root: THREE.Object3D, boneMap?: Record<string, string> | null) {
  const byName = new Map<string, THREE.Bone>();
  root.traverse((o) => { if ((o as THREE.Bone).isBone) { byName.set(o.name, o as THREE.Bone); } });
  const bones = new Map<string, THREE.Bone>();
  const names = new Set([...KNOWN, ...Object.keys(boneMap ?? {})]);
  for (const c of names) {
    const real = boneMap?.[c] ?? c;
    const b = byName.get(real) ?? byName.get(THREE.PropertyBinding.sanitizeNodeName(real));
    if (b) bones.set(c, b);
  }
  const missing = REQUIRED_BONES.filter((n) => !bones.has(n));
  return { bones, missing };
}

export function modelFromScene(root: THREE.Object3D, clips: THREE.AnimationClip[] = [], boneMap?: Record<string, string> | null): AslModel {
  const { bones, missing } = resolveBones(root, boneMap);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.morphTargetDictionary) meshes.push(m); });
  return { root, bones, meshes, clips, missingBones: missing };
}

interface Track { from: number; to: number; t: number; dur: number }
const tv = (k: Track) => k.from + (k.to - k.from) * ease(k.dur > 0 ? k.t / k.dur : 1);

/**
 * Lo nuevo de D-I8-72. Solo con los GLB que llevan la marca `signseal_realismo`; con los demás, todo queda como estaba.
 * `travel`: sobre el pecho, la mano subía y bajaba menos que en el video, porque el cuello de los avatares es más corto. `fitTravel` mide lo que cada avatar recorre de verdad en la seña y se añade
 * esta parte de lo que le falta para igualar al video, alrededor de su altura media, que no cambia; si le falta menos de `spare`, nada, y nunca más de `most` del recorrido
 */
/** otros puntos de la mano que tampoco entran en la ropa */
const SOLID = ["ThumbProximal", "ThumbDistal", "IndexIntermediate", "MiddleIntermediate", "RingIntermediate", "LittleIntermediate"];
/** a esta distancia (m del contrato) entre dos puntos cualesquiera, las manos van juntas */
const TOGETHER = { near: 0.12, far: 0.22, at: ["Hand", "IndexProximal", "LittleProximal", "ThumbTip", "IndexTip", "MiddleTip", "LittleTip"] };
export const REALISM = { travel: 1, spare: 0.03, room: 0.04, most: 0.2, aim: 0.96 };

/** grosor de cada antebrazo sin contar la ropa del tronco (m), con el avatar recién cargado. Recorre toda la malla: el reproductor lo pide aparte para no parar la página (D-I8-88) */
export function forearmsOf(model: AslModel): Record<Side, number> {
  const B = (n: string) => model.bones.get(n), wpos = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3()); model.root.updateMatrixWorld(true);
  const thick = (side: Side): number => {
    const la = B(`${side}LowerArm`), hd = B(`${side}Hand`); if (!la || !hd) return 0;
    const a = wpos(la), ax = wpos(hd).sub(a), L = ax.length(), d: number[] = [], v = new THREE.Vector3(), tr = /^(hips|spine|chest|upperChest)$/; ax.normalize();
    model.root.traverse((m) => {
      const sm = m as THREE.SkinnedMesh; if (!sm.isSkinnedMesh) return; const bs = sm.skeleton.bones, si = sm.geometry.getAttribute("skinIndex"), sw = sm.geometry.getAttribute("skinWeight"); if (!si || !sw) return;
      for (let i = 0; i < si.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (tr.test(bs[si.getComponent(i, j)]?.name ?? "")) w += sw.getComponent(i, j); if (w > 0.1) continue; sm.getVertexPosition(i, v).applyMatrix4(sm.matrixWorld).sub(a); const u = v.dot(ax), r = v.addScaledVector(ax, -u).length(); if (u > 0.3 * L && u < 0.9 * L && r < 0.09) d.push(r); }
    });
    return d.length ? d.sort((x, y) => x - y)[Math.floor(d.length * 0.7)] : 0.035;
  };
  return { left: thick("left"), right: thick("right") };
}

export function createAvatarController(model: AslModel, opts: ControllerOpts = {}) {
  const log = opts.log ?? ((m: string) => console.warn(`[avatar] ${m}`));
  const rnd = opts.random ?? Math.random;
  const { root, bones } = model;
  const B = (n: string) => bones.get(n);
  const rt = makeRetarget(root, bones);
  root.updateMatrixWorld(true);

  // ---------------------------------------------------------------- blendshapes
  const slots = new Map<string, [number[], number][]>();        // nombre ARKit → (influencias, índice) en cada malla
  for (const name of ARKIT_52) {
    const s: [number[], number][] = [];
    for (const m of model.meshes) {
      const dict = m.morphTargetDictionary!;
      const key = arkitAliases(name).find((a) => dict[a] !== undefined);
      if (key !== undefined) s.push([m.morphTargetInfluences!, dict[key]]);
    }
    if (s.length) slots.set(name, s);
  }
  const missingBlendshapes = ARKIT_52.filter((n) => !slots.has(n));
  const warned = new Set<string>();
  const known = (name: string) => {
    if (slots.has(name)) return true;
    if (!warned.has(name)) { warned.add(name); log(`blendshape "${name}" ${ARKIT_52.includes(name) ? "is not in this model" : "is not an ARKit name"}; ignored`); }
    return false;
  };
  const nmm = new Map<string, Track>();
  const setTrack = (map: Map<string, Track>, name: string, to: number, ms: number) => {
    const cur = map.get(name);
    map.set(name, { from: cur ? tv(cur) : 0, to: clamp(to, 0, 1), t: 0, dur: Math.max(0, ms) / 1000 });
  };
  let signFace: Record<string, number> = {};

  // ---------------------------------------------------------------- cabeza (preset)
  const head = { pitch: null as Track | null, yaw: null as Track | null, roll: null as Track | null };
  let motion: { fn: (t: number) => { pitch: number; yaw: number; roll: number }; t: number; gain: Track } | null = null;
  const timers: { at: number; fn: () => void }[] = [];
  let clock = 0;
  const L = LIMITS.neck_head_total;

  // ---------------------------------------------------------------- manos (formas de prueba con límites)
  const palm: Record<Side, { n: THREE.Vector3; t: THREE.Vector3 } | null> = { left: null, right: null };
  /** ejes locales de flexión y abducción por hueso de dedo (calculados en el reposo del GLB) */
  const fingerAxes = new Map<string, { flex: THREE.Vector3; abd: THREE.Vector3; abd0: number; flex0: number }>();
  for (const side of ["left", "right"] as Side[]) {
    const P = (n: string) => rt.restP.get(`${side}${n}`);
    const w = P("Hand"), m = P("MiddleProximal"), i = P("IndexProximal"), l = P("LittleProximal");
    if (!w || !m || !i || !l) continue;
    const v1 = m.clone().sub(w), across = i.clone().sub(l).normalize();
    // palma: dedos rectos que se flexionan hacia aquí (izquierda: (dedos × índice-meñique); derecha: el opuesto)
    const n = new THREE.Vector3().crossVectors(v1, across).normalize().multiplyScalar(side === "left" ? 1 : -1);
    palm[side] = { n, t: across };
    // abducción absoluta: 0° = paralelo al dedo medio (el reposo del GLB puede traer los dedos separados)
    const mDir0 = (() => { const a = P("MiddleProximal"), b = P("MiddleIntermediate"); return a && b ? b.clone().sub(a).normalize() : v1.clone().normalize(); })();
    const mDir = mDir0.clone().sub(n.clone().multiplyScalar(mDir0.dot(n))).normalize();
    const perp = new THREE.Vector3().crossVectors(n, mDir).normalize();          // en el plano de la palma, hacia el meñique
    if (perp.dot(across) > 0) perp.negate();
    const abdAxis = new THREE.Vector3().crossVectors(mDir, perp).normalize();   // girar +θ lleva el medio hacia el meñique
    for (const f of FINGERS) {
      const names = SEG[f].map((s) => `${side}${s}`);
      names.forEach((bn, k) => {
        const b = B(bn); if (!b) return;
        const here = rt.restP.get(bn)!;
        const next = k < 2 ? rt.restP.get(names[k + 1]) : undefined;
        const prev = k > 0 ? rt.restP.get(names[k - 1]) : w;
        const d = (next ? next.clone().sub(here) : here.clone().sub(prev!)).normalize();
        const flexW = new THREE.Vector3().crossVectors(d, n).normalize();
        const abdW = f === "thumb" ? new THREE.Vector3().crossVectors(d, across).normalize() : abdAxis.clone();
        const inv = rt.restW.get(bn)!.clone().invert();
        let abd0 = 0, flex0 = 0;
        const pr = (x: THREE.Vector3) => x.clone().sub(n.clone().multiplyScalar(x.dot(n))).normalize();
        if (k === 0 && f !== "thumb") {     // ángulo de reposo hacia el meñique (+) alrededor de la normal de la palma
          const a = pr(mDir), c = pr(d);
          abd0 = Math.atan2(c.dot(perp), c.dot(a)) / DEG;
        }
        if (k === 0 && f === "thumb") {
          // 0° del spec = pulgar junto al índice y en el plano de la palma. Si el GLB trae el pulgar ya separado
          // (p. ej. 38° en el plano y 17° hacia la palma), ese reposo se descuenta, como abd0 en los otros dedos.
          const ip = P("IndexProximal"), ii = P("IndexIntermediate");
          const idx = ip && ii ? pr(ii.clone().sub(ip)) : mDir;
          const c = pr(d), lat = new THREE.Vector3().crossVectors(n, idx).normalize();
          const sgn = lat.dot(across) >= 0 ? 1 : -1;                     // + = hacia afuera del índice (como abdW)
          abd0 = Math.atan2(sgn * c.dot(lat), c.dot(idx)) / DEG;
          flex0 = Math.asin(clamp(d.dot(n), -1, 1)) / DEG;               // + = hacia la palma (como flexW)
        }
        fingerAxes.set(bn, { flex: flexW.applyQuaternion(inv), abd: abdW.applyQuaternion(inv), abd0, flex0 });
      });
    }
  }
  const zeroHand = (): HandAngles => ({ thumb: [0, 0, 0, 0], index: [0, 0, 0, 0], middle: [0, 0, 0, 0], ring: [0, 0, 0, 0], little: [0, 0, 0, 0] });
  const hands: Record<Side, { from: HandAngles; to: HandAngles; t: number; dur: number; on: Track; ct: Track; touch: FingerName | null } | null> = { left: null, right: null };
  /** formas con contacto pulgar–dedo: los ángulos del spec acercan el pulgar y una IK corta (CCD) cierra el contacto */
  const THUMB_TOUCH: Record<string, FingerName> = { F_ok: "index", O_round: "index" };
  const handNow = (side: Side): HandAngles => {
    const h = hands[side]; if (!h) return zeroHand();
    const k = ease(h.dur > 0 ? h.t / h.dur : 1), o = zeroHand();
    for (const f of FINGERS) for (let j = 0; j < 4; j++) o[f][j] = h.from[f][j] + (h.to[f][j] - h.from[f][j]) * k;
    return o;
  };
  /** aplica los límites del spec; devuelve los valores recortados ("index[0]: 120→95") */
  const limitHand = (a: HandAngles) => {
    const out = zeroHand(), clipped: string[] = [];
    const lim = (f: FingerName, j: number): [number, number] => f === "thumb"
      ? [LIMITS.thumb_metacarpal.flexion, LIMITS.thumb_metacarpal.abduction, LIMITS.thumb_proximal.flexion, LIMITS.thumb_distal.flexion][j] as [number, number]
      : [LIMITS.finger_proximal.flexion, LIMITS.finger_intermediate.flexion, LIMITS.finger_distal.flexion, LIMITS.finger_proximal.abduction][j] as [number, number];
    for (const f of FINGERS) for (let j = 0; j < 4; j++) {
      const v = a[f]?.[j] ?? 0, [lo, hi] = lim(f, j), c = clamp(v, lo, hi);
      out[f][j] = c; if (c !== v) clipped.push(`${f}[${j}]: ${v}→${c}`);
    }
    return { angles: out, clipped };
  };
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const applyHand = (side: Side) => {
    const h = hands[side]; if (!h) return;
    const w = tv(h.on); if (w <= 0) return;
    const a = handNow(side);
    for (const f of FINGERS) SEG[f].forEach((s, k) => {
      const bn = `${side}${s}`, b = B(bn), ax = fingerAxes.get(bn); if (!b || !ax) return;
      // pulgar: [flex mc, abd mc, flex prox, flex dist]; dedos: [flex prox, flex int, flex dist, abd prox]
      const flex = f === "thumb" ? [a.thumb[0] - ax.flex0, a.thumb[2], a.thumb[3]][k] : a[f][k];
      const abd = k === 0 ? (f === "thumb" ? a.thumb[1] - ax.abd0 : a[f][3] - ax.abd0) : 0;
      const q = rt.restLocal.get(bn)!.clone().multiply(qa.setFromAxisAngle(ax.abd, abd * DEG)).multiply(qb.setFromAxisAngle(ax.flex, flex * DEG));
      b.quaternion.slerp(q, w);
    });
    const wc = w * tv(h.ct);
    if (h.touch && wc > 1e-3) thumbTouch(side, h.touch, wc);
  };
  /** punta de un dedo: más allá de la última falange, con el largo de reposo de esa falange */
  const tipLen = new Map<string, number>();
  const tip = (side: Side, f: FingerName) => {
    const [, b1, b2] = SEG[f].map((s) => B(`${side}${s}`));
    if (!b1 || !b2) return null;
    const key = `${side}${f}`;
    if (!tipLen.has(key)) { const a = rt.restP.get(`${side}${SEG[f][1]}`)!, c = rt.restP.get(`${side}${SEG[f][2]}`)!; tipLen.set(key, a.distanceTo(c) * 0.8); }
    const p1 = wpos(b1), p2 = wpos(b2);
    return p2.clone().add(p2.clone().sub(p1).normalize().multiplyScalar(tipLen.get(key)!));
  };
  /** CCD de 3 huesos (distal → metacarpiano) que lleva la punta del pulgar a la del dedo; peso w (0..1) */
  const touchW: Record<Side, number> = { left: 0, right: 0 }, touchF: Record<Side, FingerName | null> = { left: null, right: null };
  const thumbTouch = (side: Side, f: FingerName, w: number) => {
    const chain = ["ThumbDistal", "ThumbProximal", "ThumbMetacarpal"].map((s) => B(`${side}${s}`));
    if (chain.some((b) => !b)) return;
    const root_ = B(`${side}Hand`)!; root_.updateMatrixWorld(true);
    const target = tip(side, f); if (!target) return;
    const t0 = tip(side, "thumb"); if (!t0) return;
    // el objetivo se acerca según el peso: a medio camino de la transición, a medio camino del contacto
    const goal = t0.clone().lerp(target, w);
    const qd = new THREE.Quaternion();
    for (let it = 0; it < 10; it++) {
      for (const b of chain) {
        const tp = tip(side, "thumb")!; if (tp.distanceTo(goal) < 0.002) return;
        const jp = wpos(b!), a = tp.sub(jp).normalize(), c = goal.clone().sub(jp).normalize();
        qd.setFromUnitVectors(a, c);
        const ang = 2 * Math.acos(clamp(qd.w, -1, 1)), lim = 20 * DEG;      // pasos cortos: sin saltos raros
        if (ang > lim) qd.slerp(new THREE.Quaternion(), 1 - lim / ang);
        rotW(b!, qd); root_.updateMatrixWorld(true);
      }
    }
  };

  // ---------------------------------------------------------------- brazo: IK de 2 huesos + muñeca (pronación 60/40)
  const arms: Record<Side, { target: THREE.Vector3; palm: THREE.Vector3 | null; on: Track; pole?: THREE.Vector3; fingers?: THREE.Vector3 } | null> = { left: null, right: null };
  const palmLocal: Record<Side, THREE.Vector3 | null> = { left: null, right: null };
  for (const s of ["left", "right"] as Side[]) if (palm[s] && B(`${s}Hand`)) palmLocal[s] = palm[s]!.n.clone().applyQuaternion(rt.restW.get(`${s}Hand`)!.clone().invert());
  const wpos = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
  const wquat = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
  const setWorldQ = (b: THREE.Object3D, w: THREE.Quaternion) => { const p = b.parent!.getWorldQuaternion(new THREE.Quaternion()); b.quaternion.copy(p.invert().multiply(w)); b.updateMatrixWorld(true); };
  const rotW = (b: THREE.Object3D, q: THREE.Quaternion) => setWorldQ(b, q.clone().multiply(wquat(b)));
  const minElbow = Math.PI - LIMITS.lowerArm.flexion[1] * DEG;           // ángulo interior mínimo (flexión máx. 150°)
  const palmWorld = (side: Side) => palmLocal[side]!.clone().applyQuaternion(wquat(B(`${side}Hand`)!)).normalize();
  const solveArm = (side: Side) => {
    const a_ = arms[side]; if (!a_) return null;
    const w = tv(a_.on); if (w <= 0) return null;
    const ua = B(`${side}UpperArm`), la = B(`${side}LowerArm`), hd = B(`${side}Hand`);
    if (!ua || !la || !hd) return null;
    const before = [ua, la, hd].map((b) => b.quaternion.clone());
    const S = wpos(ua), E = wpos(la), W = wpos(hd);
    const a = E.distanceTo(S), b = W.distanceTo(E);
    const dMin = Math.sqrt(Math.max(0, a * a + b * b - 2 * a * b * Math.cos(minElbow)));
    const toT = a_.target.clone().sub(S);
    const d = clamp(toT.length(), Math.max(Math.abs(a - b) + 1e-4, dMin), a + b - 1e-4);
    const u = toT.lengthSq() > 1e-12 ? toT.normalize() : new THREE.Vector3(0, -1, 0);
    // polo atrás-abajo, en los ejes del personaje
    // (la mano base de TOUCH lleva el codo afuera para que el antebrazo cruce delante del cuerpo: a_.pole)
    const pole = (a_.pole ?? new THREE.Vector3(0, -1, -1)).clone().normalize().applyQuaternion(wquat(root));
    let v = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u)));
    if (v.lengthSq() < 1e-8) v = new THREE.Vector3(0, 0, -1).applyQuaternion(wquat(root)).sub(u.clone().multiplyScalar(u.z));
    v.normalize();
    const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    const e = S.clone().add(u.clone().multiplyScalar(a * ca)).add(v.clone().multiplyScalar(a * Math.sqrt(1 - ca * ca)));
    rotW(ua, new THREE.Quaternion().setFromUnitVectors(E.clone().sub(S).normalize(), e.clone().sub(S).normalize()));
    const E2 = wpos(la), W2 = wpos(hd), T = S.clone().add(u.clone().multiplyScalar(d));
    rotW(la, new THREE.Quaternion().setFromUnitVectors(W2.clone().sub(E2).normalize(), T.clone().sub(E2).normalize()));
    let twist = 0;
    if (a_.palm && palmLocal[side]) {
      const f = wpos(hd).sub(wpos(la)).normalize();
      const proj = (x: THREE.Vector3) => x.clone().sub(f.clone().multiplyScalar(x.dot(f))).normalize();
      const c = proj(palmWorld(side)), g = proj(a_.palm);
      twist = Math.atan2(new THREE.Vector3().crossVectors(c, g).dot(f), c.dot(g));
      const lim = LIMITS.lowerArm.pronation_supination[1] * DEG;
      const tf = clamp(0.6 * twist, -lim, lim);
      rotW(la, new THREE.Quaternion().setFromAxisAngle(f, tf));
      rotW(hd, new THREE.Quaternion().setFromAxisAngle(f, twist - tf));
      // resto (inclinación de la palma): en la muñeca, hasta 80°
      const cur = palmWorld(side), want = a_.palm.clone().normalize();
      const sw = new THREE.Quaternion().setFromUnitVectors(cur, want);
      const ang = 2 * Math.acos(clamp(Math.abs(sw.w), 0, 1));
      if (ang > 1e-4) rotW(hd, new THREE.Quaternion().slerp(sw, Math.min(1, (LIMITS.hand.flexion[1] * DEG) / ang)));
      // dirección de los dedos en el plano de la palma (desviación radial/cubital de la muñeca, hasta 35°)
      const mp = B(`${side}MiddleProximal`);
      if (a_.fingers && mp) {
        const nrm = palmWorld(side), fl = (x: THREE.Vector3) => x.clone().sub(nrm.clone().multiplyScalar(x.dot(nrm))).normalize();
        const cf = fl(wpos(mp).sub(wpos(hd))), gf = fl(a_.fingers);
        const yaw = clamp(Math.atan2(new THREE.Vector3().crossVectors(cf, gf).dot(nrm), cf.dot(gf)), -35 * DEG, 35 * DEG);
        rotW(hd, new THREE.Quaternion().setFromAxisAngle(nrm, yaw));
      }
    }
    if (w < 1) [ua, la, hd].forEach((bn, k) => { const ik = bn.quaternion.clone(); bn.quaternion.copy(before[k]).slerp(ik, w); bn.updateMatrixWorld(true); });
    return { twistDeg: twist / DEG, lowerArmShareDeg: (0.6 * twist) / DEG };
  };

  // ---------------------------------------------------------------- alcance (I7)
  // La pose del contrato se copia por rotaciones; en avatares de otras proporciones (cabeza grande, brazos cortos) la
  // mano no llega al mismo lugar del cuerpo (THANK YOU termina en el pecho y no en el mentón). Puntos de la mano (muñeca,
  // yemas) van a la misma posición relativa a la nariz (cerca de la cara) o a los hombros, y se corrige el brazo
  // con IK de dos huesos, conservando la orientación de la mano y el plano del codo.
  const V3 = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
  const noseGlb = (() => {
    const hb = B("head"), nb = B("neck"); if (!hb || !nb) return null;
    const hp = wpos(hb), eyes = ["leftEye", "rightEye"].map((n) => B(n)).filter(Boolean).map((b) => wpos(b!));
    const ey = eyes.length ? eyes.reduce((a, b) => a + b.y, 0) / eyes.length : hp.y + 0.08;
    let best: THREE.Vector3 | null = null; const v = new THREE.Vector3();
    for (const m of model.meshes) {
      const sm = m as THREE.SkinnedMesh; if (!sm.isSkinnedMesh) continue;
      const hi = sm.skeleton.bones.indexOf(hb as THREE.Bone); if (hi < 0) continue;
      const si = sm.geometry.getAttribute("skinIndex"), sw = sm.geometry.getAttribute("skinWeight");
      for (let i = 0; i < si.count; i++) {
        let wh = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hi) wh += sw.getComponent(i, k);
        if (wh < 0.5) continue;
        sm.getVertexPosition(i, v); v.applyMatrix4(sm.matrixWorld);
        if (Math.abs(v.x - hp.x) > 0.012 || v.y > ey || v.y < ey - 0.09) continue;
        if (!best || v.z > best.z) best = v.clone();
      }
    }
    if (best) return best;
    // sin malla de cara: nariz del contrato desde el hueso de la cabeza, escalada por el ancho de hombros
    const l = B("leftUpperArm"), r = B("rightUpperArm"); if (!l || !r) return null;
    return hp.clone().add(new THREE.Vector3(...HEAD_NOSE).multiplyScalar(wpos(l).distanceTo(wpos(r)) / SHOULDER_WIDTH));
  })();
  const restC = fk(restPose());
  const cNose = (f: ReturnType<typeof fk>) => { const q = f.wq[CBI.head]; return V3(f.pos[CBI.head]).add(V3(HEAD_NOSE).applyQuaternion(new THREE.Quaternion(q[0], q[1], q[2], q[3]))); };
  const reachScale = (() => {
    const l = B("leftUpperArm"), r = B("rightUpperArm"), nb = B("neck");
    const body = l && r ? wpos(l).distanceTo(wpos(r)) / SHOULDER_WIDTH : 1;
    const face = noseGlb && nb ? noseGlb.distanceTo(wpos(nb)) / cNose(restC).distanceTo(V3(restC.pos[CBI.neck])) : body;
    return { body, face };
  })();
  // cara del avatar respecto a la nariz (I8, T11): el mentón es lo más bajo de la línea media que aún sale hacia delante. Con `pose.anchor`, una mano en
  // la boca o el mentón de quien seña queda en los del avatar; `reachScale.face` la baja al cuello, porque mide de la nariz al cuello y no la cara
  const faceFit = (() => {
    if (!noseGlb) return null;
    let chin = 0; const v = new THREE.Vector3();
    for (const m of model.meshes) {
      const sm = m as THREE.SkinnedMesh; if (!sm.isSkinnedMesh) continue;
      for (let i = 0, n = sm.geometry.getAttribute("position").count; i < n; i++) {
        sm.getVertexPosition(i, v); v.applyMatrix4(sm.matrixWorld).sub(noseGlb);
        if (Math.abs(v.x) < 0.015 && v.z > -0.055 && v.z < 0.01 && v.y > -0.17 && v.y < chin) chin = v.y;
      }
    }
    if (chin > -0.06) return null;
    const s = reachScale.body, map = (o: THREE.Vector3) => new THREE.Vector3(o.x * FACE_MAP.x, o.y > 0 ? o.y * FACE_MAP.up : o.y > -FACE_MAP.chin ? (o.y * -chin) / FACE_MAP.chin : chin + (o.y + FACE_MAP.chin) * s, o.z * s);
    return Object.assign(map, { chin });
  })();
  // el mentón respecto del hueso de la cabeza (m); los hombros suben al posar los brazos, así que su altura se toma en cada cuadro
  const chinHead = noseGlb && faceFit && B("head") ? noseGlb.y + faceFit.chin - wpos(B("head")!).y : null;
  const real = root.userData.signseal_realismo === 1, planned = root.userData.signseal_brazos === 1;
  // recorrido vertical sobre el tronco (D-I8-72): cuánto añadir en cada seña, por el recorrido del video que lleva (`tall.v`)
  const travel = new Map<string, number>();
  const reachOn = !!noseGlb && ["leftUpperArm", "rightUpperArm", "head"].every((n) => B(n));
  const chestBone = B("chest") ?? B("spine"), front = chestBone ? trunkFront(root, chestBone) : null;   // con el avatar en reposo
  // contacto con la cara (`pose.skin`, I8, T12): medio ancho de la cara a la altura de la nariz y la piel de esta cabeza, delante de cada punto
  const faceSkin = (() => {
    const hb = B("head"); if (!noseGlb || !faceFit || !hb) return null;
    const front = headFront(root, hb, noseGlb.y + faceFit.chin), v = new THREE.Vector3(), out = (x: number) => { const g = front(v.set(noseGlb.x + x, noseGlb.y - 0.02, noseGlb.z)); return g === -Infinity || g < -0.09; };
    let half = 0.05; while (half < 0.12 && !out(half) && !out(-half)) half += 0.005;
    return { front, half, top: 0.16, chin: -faceFit.chin };
  })();
  const TIP_OF: Record<number, FingerName> = { 4: "thumb", 8: "index", 12: "middle", 16: "ring", 20: "little" }, SKIN = { tilt: 20 * DEG, room: 0.01, free: 0.015, give: 0.03 };
  /**
   * Cuánto hay que mover y girar la mano para que sus yemas `s.tips` queden sobre el punto `s.at` de la cara, con el primer punto de la mano apoyado en la piel. Los
   * landmarks casi no traen profundidad y dejan la mano plana junto a la cara, con la muñeca pegada al hombro, más cerca de lo que el codo permite: entonces la
   * mano se inclina sobre la yema, con la muñeca hacia delante, lo justo para que el brazo llegue (hasta `SKIN.tilt`, con `room` metros de sobra). De frente casi no
   * se nota. En el plano de la cara la yema queda donde ya estaba si dista menos de `free` metros de su punto: moverla más solo cambiaba el recorrido de la mano
   */
  const toSkin = (side: Side, s: FaceTouch, nose: THREE.Vector3, S: THREE.Vector3, dMin: number): { d: THREE.Vector3; q: THREE.Quaternion } | null => {
    const F = faceSkin!, W = wpos(B(`${side}Hand`)!), pts: { p: THREE.Vector3; r: number }[] = [], tips: THREE.Vector3[] = [];
    for (const [f, names] of Object.entries(SEG)) {
      const t = tip(side, f as FingerName)?.sub(W); if (t) { pts.push({ p: t, r: 0.006 }); if (s.tips.some((j) => TIP_OF[j] === f)) tips.push(t); }
      for (const n of names) { const b = B(`${side}${n}`); if (b) pts.push({ p: wpos(b).sub(W), r: 0.01 }); }
    }
    if (!tips.length) return null;
    const turn = wquat(B("head")!).multiply(rt.restW.get("head")!.clone().invert()), spot = (x: number, y: number) => nose.clone().add(new THREE.Vector3(x * F.half, y * (y > 0 ? F.top : F.chin), 0).applyQuaternion(turn)), at = spot(s.at[0], s.at[1]);
    const mid = tips.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / tips.length), ax = mid.clone().negate().cross(new THREE.Vector3(0, 0, 1)); ax.lengthSq() < 1e-8 ? ax.set(1, 0, 0) : ax.normalize();
    const off = W.clone().add(mid).sub(at).setZ(0); at.add(off.clampLength(0, SKIN.free));
    // profundidad de la piel donde apoyan las yemas, sin salirse de la cara: debajo del mentón vale la del mentón
    const on = spot(clamp(s.at[0], -0.85, 0.85), clamp(s.at[1], -0.92, 0.95)), skinZ = on.z + F.front(on) + 0.006; if (!Number.isFinite(skinZ)) return null;
    const plan = (g: number) => {
      const q = new THREE.Quaternion().setFromAxisAngle(ax, g), m = mid.clone().applyQuaternion(q), T = at.clone().sub(m), v = new THREE.Vector3(); T.z = skinZ - m.z; let z = 0;
      for (const { p, r } of pts) z = Math.max(z, F.front(v.copy(p).applyQuaternion(q).add(T)) + r);                              // si otra parte de la mano llega antes a la piel, manda ella
      T.z += z; return { d: T.clone().sub(W), q, room: T.distanceTo(S) - dMin };
    };
    let best = plan(0);
    if (best.room < 0) { let lo = 0, hi = SKIN.tilt; best = plan(hi); if (best.room >= 0) for (let i = 0; i < 6; i++) { const g = (lo + hi) / 2, x = plan(g); if (x.room >= 0) { hi = g; best = x; } else lo = g; } }
    // si ni así llega, la mano se separa de la cara hacia delante: acercarla al hombro en línea recta la correría de lado, y el codo saltaría
    if (best.room < 0) { const T = W.clone().add(best.d).sub(S), flat = Math.hypot(T.x, T.y); if (flat < dMin) best.d.z += Math.max(0, Math.sqrt(dMin * dMin - flat * flat) - T.z); }
    return best;
  };
  /**
   * El hombro cede (`pose.shoulder`, I8, T13): si la muñeca tiene que ir más cerca del hombro de lo que deja el codo (`dMin`), la clavícula lo aparta de ahí lo que falta,
   * hasta `most` metros, como hace quien se toca la cara. `delta` se corrige para que la muñeca vaya al mismo punto
   */
  const lend = (side: Side, W: THREE.Vector3, delta: THREE.Vector3, dMin: number, most: number) => {
    const sh = B(`${side}Shoulder`)!, S = wpos(B(`${side}UpperArm`)!), J = wpos(sh), T = W.clone().add(delta), away = S.clone().sub(T), need = clamp(dMin - away.length(), 0, most);
    if (need < 1e-4 || away.lengthSq() < 1e-8) return;
    // la clavícula solo gira: se quita del empuje lo que la estiraría
    const arm = S.clone().sub(J), n = arm.clone().normalize(), side_ = away.normalize().addScaledVector(n, -away.dot(n)); if (side_.lengthSq() < 1e-4) return;
    rotW(sh, new THREE.Quaternion().setFromAxisAngle(n.clone().cross(side_).normalize(), Math.min(need / side_.length(), most) / arm.length()));
    delta.copy(T).sub(wpos(B(`${side}Hand`)!));
  };
  /** mueve la muñeca `delta` metros con IK de dos huesos, en el plano del codo; la mano queda con la orientación `hq`. `turn`: cuánto gira el codo con la dirección hombro–mano */
  const moveHand = (side: Side, delta: THREE.Vector3, hq: THREE.Quaternion, turn: number) => {
    const ua = B(`${side}UpperArm`)!, la = B(`${side}LowerArm`)!, hd = B(`${side}Hand`)!, S = wpos(ua), E = wpos(la), W = wpos(hd), a = E.distanceTo(S), b = W.distanceTo(E);
    const toT = W.clone().add(delta).sub(S), d = clamp(toT.length(), Math.max(Math.abs(a - b) + 1e-4, Math.sqrt(Math.max(0, a * a + b * b - 2 * a * b * Math.cos(minElbow)))), a + b - 1e-4);
    const u = toT.normalize();
    let v = E.clone().sub(S);
    // con la mano junto a la cara, el codo gira con la dirección hombro–mano: si se queda donde estaba, salta de lado cuando ambos casi se alinean (D-I8-31)
    if (turn) v.applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(W.clone().sub(S).normalize(), u), turn));
    v.sub(u.clone().multiplyScalar(v.dot(u)));
    if (v.lengthSq() < 1e-8) v = new THREE.Vector3(0, -1, -1).applyQuaternion(wquat(root)).sub(u.clone().multiplyScalar(u.dot(new THREE.Vector3(0, -1, -1).applyQuaternion(wquat(root)))));
    v.normalize();
    const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    const e = S.clone().add(u.clone().multiplyScalar(a * ca)).add(v.multiplyScalar(a * Math.sqrt(1 - ca * ca)));
    rotW(ua, new THREE.Quaternion().setFromUnitVectors(E.clone().sub(S).normalize(), e.clone().sub(S).normalize()));
    const E2 = wpos(la), W2 = wpos(hd), T2 = S.clone().add(u.clone().multiplyScalar(d));
    rotW(la, new THREE.Quaternion().setFromUnitVectors(W2.clone().sub(E2).normalize(), T2.sub(E2).normalize()));
    setWorldQ(hd, hq);
  };
  /** punto de una mano por su landmark (0–20) */
  const handPoint = (side: Side, j: number): THREE.Vector3 | null => {
    const f = FINGERS[Math.ceil(j / 4) - 1], k = (j - 1) % 4, b = j ? (k < 3 ? B(`${side}${SEG[f][k]}`) : null) : B(`${side}Hand`); return b ? wpos(b) : j && k === 3 ? tip(side, f) : null;
  };
  // huesos de una mano, por landmark, y su grosor en palmas: así se sabe cuándo una piel toca la otra sin recorrer las mallas
  const LINKS: [number, number, number][] = [[0, 5, 0.17], [0, 9, 0.17], [0, 17, 0.17], [5, 17, 0.14], ...[0, 1, 2, 3, 4].flatMap((f) => [1, 2, 3].map((k): [number, number, number] => [f * 4 + k, f * 4 + k + 1, f ? 0.12 - 0.015 * k : 0.15 - 0.02 * k]))];
  const HANDS = { free: 0.015, reach: 0.3, tries: 3 };
  /**
   * Junta las dos manos donde el video las muestra tocándose (`pose.hands`, I8, T12). En el plano, el punto de una queda respecto del de la otra como en el video, medido en
   * palmas, si le faltan más de `free` metros; después se acercan hasta que una piel toca la otra. Cada mano pone la mitad, menos la que ya toca la cara. Orientación y dedos no cambian.
   */
  const joinHands = (pose: RigPose, c: HandTouch) => {
    const f = fk(pose), y = f.pos[CBI.hips][1], up = Math.min(...(["left", "right"] as Side[]).map((s) => clamp((f.pos[CBI[`${s}Hand`]][1] - y - 0.05) / 0.15, 0, 1))), w = c.w * up; if (w < 1e-3) return;
    const P = { left: [] as (THREE.Vector3 | null)[], right: [] as (THREE.Vector3 | null)[] }; for (const s of ["left", "right"] as Side[]) for (let j = 0; j < 21; j++) P[s].push(handPoint(s, j));
    const L = P.left[c.l], R = P.right[c.r], l0 = P.left[0], l9 = P.left[9], r0 = P.right[0], r9 = P.right[9]; if (!L || !R || !l0 || !l9 || !r0 || !r9) return;
    const palm = (l0.distanceTo(l9) + r0.distanceTo(r9)) / 2, v = new THREE.Vector3(c.d[0] * palm - (L.x - R.x), c.d[1] * palm - (L.y - R.y), 0), far = v.length();
    v.multiplyScalar(far > HANDS.free ? Math.min(far - HANDS.free, HANDS.reach) / far : 0);
    // segmentos más cercanos de las dos manos, con la izquierda corrida `v`
    const near = () => { let best = Infinity, o = { x: 0, y: 0, z: 0, flat: 0, r: 0 }; for (const [a, b, r1] of LINKS) for (const [p, q, r2] of LINKS) { const A = P.left[a], A2 = P.left[b], C = P.right[p], C2 = P.right[q]; if (!A || !A2 || !C || !C2) continue; const g = between(A, A2, C, C2, v), r = (r1 + r2) * palm, d = Math.hypot(g.x, g.y, g.z) - r; if (d < best) { best = d; o = { x: g.x, y: g.y, z: g.z, flat: Math.hypot(g.x, g.y), r }; } } return { gap: best, ...o }; };
    for (let k = 0; k < HANDS.tries; k++) {
      const n = near(); if (n.gap < 0.002) break;
      v.z = clamp(v.z + (n.flat < n.r ? Math.sign(n.z) * Math.sqrt(n.r * n.r - n.flat * n.flat) : 0) - n.z, -HANDS.reach, HANDS.reach);
      if (n.flat > n.r) { const s = (n.flat - n.r) / n.flat; v.x -= n.x * s; v.y -= n.y * s; }                                    // no se cruzan: lo que falta, en el plano
    }
    const free = (s: Side) => 1 - (pose.skin?.[s]?.w ?? 0), sum = free("left") + free("right"), kl = sum > 1e-3 ? free("left") / sum : 0.5, D = { left: v.clone().multiplyScalar(kl * w), right: v.clone().multiplyScalar(-(1 - kl) * w) };
    // las dos quedan delante de la ropa
    if (front) { let z = 0; for (const s of ["left", "right"] as Side[]) for (const j of [0, 5, 9, 17, 8, 12, 16, 20]) { const p = P[s][j]; if (p && D[s].z < 0) z = Math.max(z, Math.min(-D[s].z, front(p.clone().add(D[s])) + 0.01)); } D.left.z += z; D.right.z += z; }
    for (const s of ["left", "right"] as Side[]) if (D[s].lengthSq() > 1e-8) moveHand(s, D[s], wquat(B(`${s}Hand`)!), 1);
  };
  /**
   * El antebrazo queda delante de la ropa (D-I8-70). En un avatar más ancho que quien seña, la mano sale delante del vientre y el antebrazo lo atraviesa. Primero se abre el codo,
   * alrededor de la recta hombro–muñeca, y la muñeca avanza solo lo que falte; si las manos están juntas avanzan las dos, para no romper el contacto. Apagado, nada cambia.
   */
  const FOREARM = { swing: 50 * DEG, step: 10 * DEG, most: 0.14, cost: 0.05, soft: 0.006, near: 0.1, far: 0.2, show: -0.3, fade: 0.045, turn: 240 * DEG, speed: 0.75, calm: 1.5, fast: 3 };
  // lo que lleva corregido cada brazo: cambia a `turn` (rad/s) y `speed` (m/s) como mucho, para que ni el codo ni la mano salten de un cuadro a otro.
  // Mientras el codo ya va rápido (de `calm` a `fast` m/s) no cambia: se sumaría a ese movimiento (D-I8-71)
  const eased: Record<Side, { dz: number; phi: number; at: THREE.Vector3 | null; free: number }> = { left: { dz: 0, phi: 0, at: null, free: 1 }, right: { dz: 0, phi: 0, at: null, free: 1 } }; let lapse = 0;
  let forearms = true; const cover = chestBone ? trunkFrontSoft(root, chestBone, FOREARM) : null;
  const armR = opts.armR ?? forearmsOf(model), kept = root.userData.signseal_antebrazo as number[] | undefined, clothR: Record<Side, number> = kept ? { left: kept[0], right: kept[1] } : armR;   // clothR: el de los `_r2`, para apartarse de la ropa lo mismo que ellos
  const clearForearms = (pose: RigPose) => {
    if (!cover) return; const f = fk(pose), y = f.pos[CBI.hips][1], q = new THREE.Vector3(), plan: Partial<Record<Side, { dz: number; phi: number; w: number }>> = {};
    for (const s of ["left", "right"] as Side[]) {
      const ua = B(`${s}UpperArm`), la = B(`${s}LowerArm`), hd = B(`${s}Hand`); if (!ua || !la || !hd) return;
      const o = eased[s], now = wpos(la); o.free = o.at && lapse ? clamp((FOREARM.fast - now.distanceTo(o.at) / lapse) / (FOREARM.fast - FOREARM.calm), 0, 1) : 1; o.at = now;
      const w = clamp((f.pos[CBI[`${s}Hand`]][1] - y - 0.04) / 0.07, 0, 1) * (1 - (pose.skin?.[s]?.w ?? 0)); plan[s] = { dz: 0, phi: 0, w }; if (w < 1e-3) continue;
      const S = wpos(ua), E = wpos(la), W = wpos(hd), a = E.distanceTo(S), b = W.distanceTo(E), e = new THREE.Vector3(), T = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
      // cuánto falta para que el eje pase por delante, con el codo girado `phi` y la muñeca adelantada `dz`; en metros de muñeca
      const need = (phi: number, dz: number) => {
        T.copy(W); T.z += dz; u.copy(T).sub(S); const d = clamp(u.length(), Math.abs(a - b) + 1e-4, a + b - 1e-4); u.normalize();
        v.copy(E).sub(S); v.addScaledVector(u, -v.dot(u)); if (v.lengthSq() < 1e-8) return 0; v.normalize().applyAxisAngle(u, phi);
        const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1); e.copy(S).addScaledVector(u, a * ca).addScaledVector(v, a * Math.sqrt(1 - ca * ca));
        let m = 0; for (let t = 0.2; t <= 1.001; t += 0.1) m = Math.max(m, (cover(q.lerpVectors(e, T, t)) + clothR[s] * FOREARM.show * (1.05 - 0.35 * t)) / Math.max(t, 0.45)); return m;
      };
      const push = (phi: number) => { let dz = 0; for (let k = 0; k < 4; k++) { const n = need(phi, dz); if (n < 5e-4) break; dz = Math.min(dz + n, FOREARM.most); if (dz === FOREARM.most) { dz += need(phi, dz); break; } } return dz; };
      const z0 = push(0); if (z0 < 5e-4) continue;
      // el codo que menos obliga a mover la mano; el promedio suave evita que salte de una solución a otra entre cuadros
      let sum = 0, phi = 0; for (let g = -FOREARM.swing; g <= FOREARM.swing + 1e-6; g += FOREARM.step) { const k = Math.exp(-(push(g) + FOREARM.cost * Math.abs(g) - z0) / FOREARM.soft); sum += k; phi += k * g; }
      phi *= clamp(z0 / 0.02, 0, 1) / sum; plan[s] = { dz: Math.min(push(phi), FOREARM.most), phi, w };
    }
    const L = plan.left!, R = plan.right!, mid = (s: Side) => wpos(B(`${s}MiddleProximal`) ?? B(`${s}Hand`)!), near = clamp((FOREARM.far - mid("left").distanceTo(mid("right"))) / (FOREARM.far - FOREARM.near), 0, 1);
    // juntas, avanzan lo mismo; una que toca la cara o cuelga no se arrastra
    const zl = L.dz * L.w, zr = R.dz * R.w, both = Math.max(zl, zr); L.dz = zl + (both - zl) * near * (L.w > 0 ? 1 : 0); R.dz = zr + (both - zr) * near * (R.w > 0 ? 1 : 0);
    for (const s of ["left", "right"] as Side[]) {
      const x = plan[s]!, o = eased[s]; o.dz += clamp(x.dz - o.dz, -FOREARM.speed * lapse * o.free, FOREARM.speed * lapse * o.free); o.phi += clamp(x.phi * x.w - o.phi, -FOREARM.turn * lapse * o.free, FOREARM.turn * lapse * o.free); x.dz = o.dz; x.phi = o.phi;
      if (x.dz < 5e-4 && Math.abs(x.phi) < 1e-3) continue; const ua = B(`${s}UpperArm`)!, hd = B(`${s}Hand`)!, hq = wquat(hd);
      moveHand(s, new THREE.Vector3(0, 0, x.dz), hq, 0); const ax = wpos(hd).sub(wpos(ua)).normalize(); rotW(ua, new THREE.Quaternion().setFromAxisAngle(ax, x.phi)); setWorldQ(hd, hq);
    }
  };
  /**
   * Codo (D-I8-75): los huesos de apoyo de los avatares de realismo (`codo`, en avatar_r1.py). Brazo, antebrazo y mano ya están en su sitio y no cambian; aquí se decide cómo los acompaña la manga.
   * Un codo solo dobla en un plano, y el antebrazo se tuerce a lo largo, no en la articulación: el brazo gira sobre su eje hasta que ese plano mira adonde va el antebrazo (`from` a `full`: con
   * el brazo casi recto el plano no se distingue), el codo lleva la mitad del
   * doblez y la torsión que queda entra poco a poco hacia la muñeca
   */
  const ELBOW = { from: 15 * DEG, full: 60 * DEG };
  const elbows = (["left", "right"] as Side[]).flatMap((s) => {
    const ua = B(`${s}UpperArm`), la = B(`${s}LowerArm`), h = ["UpperArmRoll", "Elbow", "LowerArmRoll"].map((n) => root.getObjectByName(`${s}${n}`)); if (!ua || !la || h.some((x) => !x)) return [];
    const axis = la.position.clone().normalize(), front = new THREE.Vector3(0, 0, 1).applyQuaternion(wquat(root)).applyQuaternion(rt.restW.get(`${s}UpperArm`)!.clone().invert());
    front.addScaledVector(axis, -front.dot(axis)).normalize(); return [{ s, la, h: h as THREE.Object3D[], rest: rt.restLocal.get(`${s}LowerArm`)!.clone(), axis, front, side: axis.clone().cross(front) }];
  });
  /** hacia dónde dobla el codo, en el mundo, cuando lo dice el plan */
  const bendTo: Record<Side, THREE.Vector3 | null> = { left: null, right: null };
  /** la manga de `mangas` (avatar_r3.py): con el codo doblado, la punta sale por fuera y la tela se recoge por dentro */
  const sleeve = root.getObjectByName("sleeves") as THREE.Mesh | undefined, CREASE = { from: 15 * DEG, full: 110 * DEG };
  /** las mangas ceden donde chocan (D-I8-86): solo con la marca de los `_r4`; con 2, los `_r4b` (D-I8-87) */
  const mangas = (root.userData.signseal_mangas as number | undefined) ?? 0, making = mangas > 0 && (sleeve as THREE.SkinnedMesh | undefined)?.isSkinnedMesh ? squashSteps(sleeve as THREE.SkinnedMesh, root.getObjectByName("body") as THREE.SkinnedMesh | undefined, { left: root.getObjectByName("hand_left") as THREE.SkinnedMesh, right: root.getObjectByName("hand_right") as THREE.SkinnedMesh }, B, mangas === 2) : null;
  let squash: Squash | null = null;
  /** los huesos y los pliegues como están ahora, que es como los necesita la preparación de las mangas, aunque se termine después (D-I8-93) */
  const bind = making ? (() => { const w: [THREE.Object3D, THREE.Matrix4, number[] | undefined][] = []; root.traverse((o) => w.push([o, o.matrixWorld.clone(), (o as THREE.Mesh).morphTargetInfluences?.slice()])); return w; })() : [];
  const asBound = () => { const now = bind.map(([o, m, f]) => { const x = o.matrixWorld.clone(), g = (o as THREE.Mesh).morphTargetInfluences, y = g?.slice(); o.matrixWorld.copy(m); f?.forEach((v, k) => { g![k] = v; }); return [o, x, y] as const; }); return () => { for (const [o, x, y] of now) { o.matrixWorld.copy(x); y?.forEach((v, k) => { (o as THREE.Mesh).morphTargetInfluences![k] = v; }); } }; };
  const sew = function* (): Generator<void, void, void> { if (!making || squash) return; const undo = asBound(); for (;;) { const r = making.next(); if (r.done) { squash ??= r.value ?? null; break; } yield; } undo(); };
  const sewn = () => { if (making && !squash) { const g = sew(); while (!g.next().done); } return squash; };
  if (!opts.later) sewn();
  const bendElbows = () => {
    for (const e of elbows) {
      const slot = sleeve?.morphTargetDictionary?.[e.s === "left" ? "elbowLeft" : "elbowRight"];
      if (slot !== undefined) { const a = e.axis.clone().applyQuaternion(e.la.quaternion.clone().multiply(e.rest.clone().invert())).angleTo(e.axis), k = clamp((a - CREASE.from) / (CREASE.full - CREASE.from), 0, 1); sleeve!.morphTargetInfluences![slot] = k * k * (3 - 2 * k); }
      const to = bendTo[e.s];
      if (to) {   // con plan, la tela gira siempre con el plano del codo, también con el brazo casi recto: el plan ya lo lleva sin saltos
        const d = e.axis.clone().applyQuaternion(e.la.quaternion.clone().multiply(e.rest.clone().invert())), f = to.clone().applyQuaternion(wquat(e.la.parent!).invert());
        const roll = new THREE.Quaternion().setFromAxisAngle(e.axis, Math.atan2(f.dot(e.side), f.dot(e.front))), fold = new THREE.Quaternion().setFromUnitVectors(e.axis, d.applyQuaternion(roll.clone().invert())); bendTo[e.s] = null;
        e.h[0].quaternion.copy(roll); e.h[1].quaternion.copy(roll).multiply(new THREE.Quaternion().slerp(fold, 0.5)).multiply(e.rest); e.h[2].quaternion.copy(roll).multiply(fold).multiply(e.rest); continue;
      }
      const d = e.axis.clone().applyQuaternion(e.la.quaternion.clone().multiply(e.rest.clone().invert())), bend = clamp((d.angleTo(e.axis) - ELBOW.from) / (ELBOW.full - ELBOW.from), 0, 1);
      const roll = new THREE.Quaternion().setFromAxisAngle(e.axis, Math.atan2(d.dot(e.side), d.dot(e.front)) * bend * bend * (3 - 2 * bend));
      const fold = new THREE.Quaternion().setFromUnitVectors(e.axis, d.applyQuaternion(roll.clone().invert()));
      e.h[0].quaternion.copy(roll); e.h[1].quaternion.copy(roll).multiply(new THREE.Quaternion().slerp(fold, 0.5)).multiply(e.rest); e.h[2].quaternion.copy(roll).multiply(fold).multiply(e.rest);
    }
  };
  const reachDbg: Record<Side, { dx: number; cTip?: number[]; gTip?: number[] | null; lift?: number } | null> = { left: null, right: null };
  const reach = (pose: RigPose) => {
    if (!reachOn) return;
    const f = fk(pose);
    // nariz del avatar con la cabeza actual (la cabeza conserva el reposo del GLB salvo marcadores no manuales)
    const hb = B("head")!; root.updateMatrixWorld(true);
    const noseNow = noseGlb!.clone().sub(rt.restP.get("head")!).applyQuaternion(rt.restW.get("head")!.clone().invert()).applyQuaternion(wquat(hb)).add(wpos(hb));
    const cn = cNose(f);
    const cSh = V3(f.pos[CBI.leftUpperArm]).add(V3(f.pos[CBI.rightUpperArm])).multiplyScalar(0.5), gSh = wpos(B("leftUpperArm")!).add(wpos(B("rightUpperArm")!)).multiplyScalar(0.5);
    // manos juntas (0 a 1): si la ropa empuja solo a una, dejan de tocarse
    const near = real ? clamp((TOGETHER.far - Math.min(...TOGETHER.at.flatMap((a) => TOGETHER.at.map((b) => V3(f.pos[CBI[`left${a}`]]).distanceTo(V3(f.pos[CBI[`right${b}`]])))))) / (TOGETHER.far - TOGETHER.near), 0, 1) : 0;
    for (const side of ["left", "right"] as Side[]) {
      const ua = B(`${side}UpperArm`), la = B(`${side}LowerArm`), hd = B(`${side}Hand`); if (!ua || !la || !hd) continue;
      // puntos de la mano (contrato ↔ avatar); pesan más los cercanos a la cara, donde el contacto importa
      const pts: [string, THREE.Vector3 | null][] = [["Hand", wpos(hd)], ["IndexTip", tip(side, "index")], ["MiddleTip", tip(side, "middle")], ["ThumbTip", tip(side, "thumb")]];
      const delta = new THREE.Vector3(); let ws = 0;
      for (const [n, g] of pts) {
        const ci = CBI[`${side}${n}`]; if (ci === undefined || !g) continue;
        const c = V3(f.pos[ci]);
        // cerca de la cara: relativo a la nariz (vertical con la escala de la cabeza; lateral y profundidad con la del
        // cuerpo); lejos: relativo al punto medio de los hombros. Mezcla como en I4 (D-I4-11)
        const o = c.clone().sub(cn);
        const tFace = noseNow.clone().add(new THREE.Vector3(o.x * reachScale.body, o.y * reachScale.face, o.z * reachScale.body));
        if (pose.anchor && faceFit) tFace.lerp(noseNow.clone().add(faceFit(o)), pose.anchor);
        const tBody = gSh.clone().add(c.clone().sub(cSh).multiplyScalar(reachScale.body));
        const wf = clamp(1 - (o.length() - 0.15) / 0.2, 0, 1);
        const at = tBody.lerp(tFace, wf);
        const w = 1 / (c.distanceToSquared(cn) + 0.03 * 0.03);
        delta.add(at.sub(g).multiplyScalar(w)); ws += w;
      }
      if (!ws) continue;
      delta.multiplyScalar(1 / ws);
      const hq = wquat(hd), S = wpos(ua), E = wpos(la), W = wpos(hd), a = E.distanceTo(S), b = W.distanceTo(E), dMin = Math.max(Math.abs(a - b) + 1e-4, Math.sqrt(Math.max(0, a * a + b * b - 2 * a * b * Math.cos(minElbow))));
      const sk = pose.skin?.[side], give = sk && B(`${side}Shoulder`) ? SKIN.give * (pose.shoulder ?? 0) : 0, ds = sk && sk.w > 1e-3 && faceSkin ? toSkin(side, sk, noseNow, S, dMin + SKIN.room - give) : null, turnW = Math.max(pose.anchor ?? 0, ds ? sk!.w : 0);
      // sobre el tronco, a la misma altura que en el video entre el vientre y el mentón (`pose.high`, I8, T12)
      const hg = chinHead === null ? undefined : pose.high?.[side], low = gSh.y - TRUNK_LOW * SHOULDER_WIDTH * reachScale.body; if (hg && hg.w > 1e-3) delta.y += (low + hg.u * (wpos(hb).y + chinHead! - low) - W.y - delta.y) * hg.w;
      const tl = pose.tall?.[side], more = real && tl?.v ? travel.get(`${tl.v}`) ?? 0 : 0;
      if (tl && more) {
        let dy = tl.u * tl.w * (1 - Math.max(hg?.w ?? 0, sk?.w ?? 0)) * more * SHOULDER_WIDTH * reachScale.body;
        // si al bajar o subir la mano se metería en la ropa, no se mueve de más
        const palm = B(`${side}MiddleProximal`); if (front && palm && dy) { const q = wpos(palm).add(delta), a = front(q.clone()), b = front(q.setY(q.y + dy)); if (b > a) dy *= 1 - clamp((b + REALISM.room) / REALISM.room, 0, 1); }
        delta.y += dy;
      }
      if (ds) { delta.lerp(ds.d, sk!.w); hq.premultiply(new THREE.Quaternion().slerp(ds.q, sk!.w)); }
      // mano base activa: el recorrido de la mano dominante se lleva sobre ella (desplazamiento del contrato)
      if (base && base.side !== side) { const a_ = arms[base.side]; if (a_) delta.add(base.shift.clone().multiplyScalar(reachScale.body * tv(a_.on))); }
      // solo la mano levantada: la que cuelga junto a la cadera (mano de apoyo ausente en el clip) queda como está
      const lift = V3(f.pos[CBI[`${side}Hand`]]).y - V3(f.pos[CBI.hips]).y;
      const up = clamp((lift - 0.05) / 0.15, 0, 1); delta.multiplyScalar(up);
      // una mano sobre el pecho o el vientre queda delante de la ropa del avatar, no dentro (`pose.anchor`, I8, T11)
      const topW = Math.max(turnW, hg?.w ?? 0, real ? 1 - near : 0);   // con los de realismo, en todas las señas (D-I8-72)
      if (topW && front) {
        let z = 0;
        for (const p of [...["Hand", "IndexProximal", "MiddleProximal", "LittleProximal"].map((n) => B(`${side}${n}`)).map((b) => b && wpos(b)), ...(["index", "middle", "ring", "little"] as const).map((n) => tip(side, n))]) if (p) z = Math.max(z, front(p.add(delta)) + 0.01);
        if (real && !sk) { let y = z; for (const n of SOLID) { const b = B(`${side}${n}`); if (b) y = Math.max(y, front(wpos(b).add(delta)) + 0.01); } z += (y - z) * (1 - near); }
        delta.z += Math.min(z, 0.12) * topW * up;
      }
      { const mt = tip(side, "middle"), cm = V3(f.pos[CBI[`${side}MiddleTip`]]); const r3 = (v: THREE.Vector3) => [v.x, v.y, v.z].map((x) => +x.toFixed(3));
        reachDbg[side] = { dx: +delta.length().toFixed(3), cTip: r3(cm.clone().sub(cn)), gTip: mt ? r3(mt.clone().sub(noseNow)) : null, lift: +lift.toFixed(3) }; }
      if (give && ds) lend(side, W, delta, dMin + SKIN.room, give * sk!.w);
      if (delta.lengthSq() < 1e-8) continue;
      moveHand(side, delta, hq, turnW);
    }
    if (pose.hands && pose.hands.w > 1e-3 && !base) joinHands(pose, pose.hands);
    if (measuring) for (const s of ["left", "right"] as Side[]) before[s].copy(wpos(B(`${s}Hand`)!));
    if (forearms && !(planned && plan && pose.plan)) clearForearms(pose);
    if (measuring) for (const s of ["left", "right"] as Side[]) before[s].subVectors(wpos(B(`${s}Hand`)!), before[s]);
  };
  // ---------------------------------------------------------------- plan de brazos (rutina R3, armPlan.ts)
  let plan: Record<Side, ArmPlan> | null = null, crossings: Crossing[] = [];
  /** la cámara de la página, aproximada: una mano que se acerca a ella no cambia de sitio en la pantalla */
  const eye = (() => { const h = B("head"), p = B("hips"); if (!h || !p) return new THREE.Vector3(0, 1.3, 3); const a = wpos(p).y - 0.2, b = wpos(h).y + 0.28; return new THREE.Vector3(wpos(h).x, (a + b) / 2, (b - a) / 2 / Math.tan((CAMERA.fov_deg * DEG) / 2)); })();
  const before: Record<Side, THREE.Vector3> = { left: new THREE.Vector3(), right: new THREE.Vector3() }, swing = new THREE.Vector3(), ax_ = new THREE.Vector3();
  /** lleva cada brazo a lo que dice el plan: la muñeca avanza hacia la cámara, el codo mira adonde toca y la tela del brazo gira con él. La mano conserva su orientación */
  const followPlan = (k: number, mirrored: boolean) => {
    for (const s of ["left", "right"] as Side[]) {
      const ua = B(`${s}UpperArm`), la = B(`${s}LowerArm`), hd = B(`${s}Hand`), P = plan![mirrored ? (s === "left" ? "right" : "left") : s]; if (!ua || !la || !hd) return;
      const i = clamp(Math.floor(k), 0, P.v.length - 1), j = Math.min(i + 1, P.v.length - 1), t = clamp(k - i, 0, 1), dz = P.dz[i] + (P.dz[j] - P.dz[i]) * t, hq = wquat(hd), v = swing.lerpVectors(P.v[i], P.v[j], t).clone(); if (mirrored) v.x = -v.x;
      const S = wpos(ua), E = wpos(la), W = wpos(hd), a = E.distanceTo(S), b = W.distanceTo(E), T = W.clone().add(P.off[i].clone().lerp(P.off[j], t)), near = T.distanceTo(S), g = dz / Math.max(0.5, eye.z - W.z); if (dz) T.add(new THREE.Vector3((eye.x - W.x) * g, (eye.y - W.y) * g, dz));
      // el límite del codo no mueve una mano que ya estaba ahí
      const d0 = T.distanceTo(S), d = clamp(d0, Math.min(near, Math.max(Math.abs(a - b) + 1e-4, Math.sqrt(Math.max(0, a * a + b * b - 2 * a * b * Math.cos(minElbow))))), a + b - 1e-5), u = T.sub(S).multiplyScalar(1 / Math.max(d0, 1e-6)); v.addScaledVector(u, -v.dot(u)); if (v.lengthSq() < 1e-8) continue; v.normalize();
      const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), e = S.clone().addScaledVector(u, a * ca).addScaledVector(v, a * Math.sqrt(1 - ca * ca)), w = S.clone().addScaledVector(u, d);
      // el hueso del brazo va de su reposo a su dirección por el camino más corto, sin torcerse; lo que gira la tela lo ponen los huesos de apoyo (bendElbows)
      const chest = ua.parent!, rest = wquat(chest).multiply(rt.restLocal.get(`${s}UpperArm`)!), ax = ax_.copy(la.position).normalize().applyQuaternion(rest);
      setWorldQ(ua, new THREE.Quaternion().setFromUnitVectors(ax, e.clone().sub(S).normalize()).multiply(rest));
      const E2 = wpos(la), W2 = wpos(hd); rotW(la, new THREE.Quaternion().setFromUnitVectors(W2.sub(E2).normalize(), w.sub(E2).normalize())); setWorldQ(hd, hq);
      bendTo[s] = v.negate();
    }
  };

  // ---------------------------------------------------------------- mano base (I7)
  // señas sobre la otra mano: el reproductor da el punto del contrato (centro de la palma base) y la orientación; aquí
  // se lleva al avatar respecto de los hombros y se resuelve con el IK de brazo (setArmTarget) y una forma de mano
  let base: { side: Side; at: THREE.Vector3; palm: "up" | "down" | "in"; shift: THREE.Vector3; dom: BaseDom | null } | null = null;
  let baseU = 0, domOff: THREE.Vector3 | null = null;   // domOff: yema − muñeca de la mano dominante en el frame anterior (ya resuelto)                                          // avance de la seña (0..1), para los toques de la mano dominante
  const baseUpdate = (pose: RigPose | null) => {
    if (!base) return;
    const a_ = arms[base.side]; if (!a_ || a_.on.to === 0) return;
    const l = B("leftUpperArm"), r = B("rightUpperArm"), hd = B(`${base.side}Hand`), mp = B(`${base.side}MiddleProximal`);
    if (!l || !r || !hd) return;
    const f = pose ? fk(pose) : restC;
    const cSh = V3(f.pos[CBI.leftUpperArm]).add(V3(f.pos[CBI.rightUpperArm])).multiplyScalar(0.5);
    const gSh = wpos(l).add(wpos(r)).multiplyScalar(0.5);
    const rq = wquat(root);
    const palmC = gSh.add(base.at.clone().sub(cSh).multiplyScalar(reachScale.body));
    const toMid = new THREE.Vector3(base.side === "left" ? -1 : 1, 0, 0).applyQuaternion(rq);
    const n = base.palm === "up" ? new THREE.Vector3(0, 1, 0) : base.palm === "down" ? new THREE.Vector3(0, -1, 0) : toMid.clone();
    // dedos hacia delante y al centro; en las señas armadas (TOUCH) cruzan delante del cuerpo, con el codo afuera.
    // La muñeca queda detrás del centro de la palma, en la dirección contraria a los dedos
    const dir = base.dom ? new THREE.Vector3(0, 0, 0.25).applyQuaternion(rq).add(toMid).normalize()
      : new THREE.Vector3(0, 0, 0.8).applyQuaternion(rq).add(toMid.clone().multiplyScalar(0.6)).normalize();
    a_.fingers = dir.clone();
    a_.pole = base.dom ? new THREE.Vector3(base.side === "left" ? 1 : -1, -0.5, -0.35) : undefined;
    const palmLen = mp ? rt.restP.get(`${base.side}Hand`)!.distanceTo(rt.restP.get(`${base.side}MiddleProximal`)!) * 0.6 : 0.05;
    const center = palmC.clone();
    a_.target.copy(palmC.sub(dir.multiplyScalar(palmLen)));
    a_.palm = n.normalize();
    // seña armada: la yema del dedo de contacto de la mano dominante va a la superficie de la mano base (dorso si la
    // palma base mira abajo), con `taps` toques; la muñeca se corrige con lo que mide la mano en este momento
    const dm = base.dom, ds: Side = base.side === "left" ? "right" : "left", ad = arms[ds];
    if (dm && ad && ad.on.to > 0) {
      const env = clamp(baseU / 0.2, 0, 1) * clamp((1 - baseU) / 0.15, 0, 1);
      const tapU = clamp((baseU - 0.2) / 0.6, 0, 1);
      // un toque: se acerca, toca y se queda (env); varios: rebota entre toques
      const lift = 0.003 + (1 - env) * 0.08 + (dm.taps > 1 ? 0.035 * (1 - Math.cos(2 * Math.PI * dm.taps * tapU)) / 2 : 0);
      const contact = center.clone().addScaledVector(n, -(0.014 + lift));   // dorso ≈ 1 cm sobre el hueso; yema ≈ 0,5 cm
      const wr = B(`${ds}Hand`), tipNow = tip(ds, dm.finger);
      const off = domOff ?? (tipNow && wr ? tipNow.sub(wpos(wr)) : null);
      if (off) ad.target.copy(contact.sub(off));
      ad.palm = new THREE.Vector3(0, dm.palm === "down" ? -1 : 1, 0).applyQuaternion(rq);
    }
  };

  // ---------------------------------------------------------------- seña
  let mixer: THREE.AnimationMixer | null = null;
  let seq: { poses: RigPose[]; t: number; fps: number; done: () => void } | null = null;
  let clipDone: (() => void) | null = null;
  let extPose: RigPose | null = null;
  let curPose: RigPose | null = null;

  // ---------------------------------------------------------------- idle
  let idleOn = true, idleW = 1;
  let nextBlink = 2 + 4 * rnd(), blinkT = -1;
  let sacc = { yaw: 0, pitch: 0, next: 0.6 + 1.4 * rnd() };

  const nmmActive = () => [...nmm.values()].some((k) => tv(k) > 1e-3 || k.to > 0) || !!motion || [head.pitch, head.yaw, head.roll].some((k) => k && (Math.abs(tv(k)) > 1e-3 || k.to !== 0));
  const signActive = () => !!seq || !!clipDone || !!extPose || (["left", "right"] as Side[]).some((s) => (arms[s] && arms[s]!.on.to > 0) || (hands[s] && hands[s]!.on.to > 0));

  /** el recorrido vertical de D-I8-72: lo que cada avatar recorre de verdad en la seña y lo que se le añade */
  const fitHeight = function* (poses: RigPose[]): Generator<void, void, void> {
    const l = B("leftUpperArm")!, r = B("rightUpperArm")!, rango = (v: number[]) => { v.sort((a, b) => a - b); return v[Math.floor(0.95 * (v.length - 1))] - v[Math.floor(0.05 * (v.length - 1))]; };
    /** recorrido de cada mano, a lo ancho y a lo alto, en anchos de hombro, junto al del video */
    const recorre = function* () {
      const R = new Map<string, Record<Side, [number, number][]>>();
      for (const p of poses) {
        if (!p.tall?.left?.on && !p.tall?.right?.on) continue; yield; extPose = p; api.update(0, true); root.updateMatrixWorld(true); const L = wpos(l), D = wpos(r), W = L.distanceTo(D), c = L.add(D).multiplyScalar(0.5);
        for (const s of ["left", "right"] as Side[]) { const t = p.tall[s]; if (!t?.v || !t.on) continue; const k = `${t.v}`, h = wpos(B(`${s}Hand`)!); if (!R.has(k)) R.set(k, { left: [], right: [] }); R.get(k)![s].push([(h.x - c.x) / W, (h.y - c.y) / W]); }
      }
      return new Map([...R].map(([k, m]) => {
        const v = k.split(",").map(Number);
        return [k, (["left", "right"] as Side[]).flatMap((s, i) => { const x = m[s], o = v.length > 2 ? 2 * i : 0; return x.length > 5 ? [{ ax: rango(x.map((q) => q[0])), ay: rango(x.map((q) => q[1])), V: Math.hypot(v[o], v[o + 1]), vy: Math.max(v[o + 1], 0.05) }] : []; })] as const;
      }));
    };
    const antes = yield* recorre();
    // solo la altura que falta: el ancho perdido no se compensa con altura. Si van juntas, la corrección es la misma para las dos: la menor, para que ninguna se pase
    for (const [k, H] of antes) { const g = Math.min(...H.map(({ ax, ay, V, vy }) => (Math.hypot(ax, ay) < (REALISM.aim - REALISM.spare) * V ? clamp((Math.min(vy, Math.sqrt(Math.max(0, (REALISM.aim * V) ** 2 - ax * ax))) - ay) / vy, 0, REALISM.most) : 0))); if (H.length && g > 0) travel.set(k, g * REALISM.travel); }
    // se vuelve a medir: si con lo añadido alguna se pasa del video, se añade menos
    if (travel.size) for (const [k, H] of yield* recorre()) { const g = travel.get(k); if (!g) continue; travel.set(k, g * Math.min(1, ...H.map((h, i) => { const h0 = Math.hypot(antes.get(k)![i].ax, antes.get(k)![i].ay), h1 = Math.hypot(h.ax, h.ay); return h1 > REALISM.aim * h.V ? clamp((REALISM.aim * h.V - h0) / Math.max(1e-6, h1 - h0), 0, 1) : 1; }))); }
  };
  let measuring = false, plain = false;   // `plain`: esta seña va con la manga firme y los brazos de los `_r3` (PLAIN, en playerPoses.ts)
  const who = root.userData.signseal_quien as "woman" | "man" | undefined;
  /** el plan de brazos de estas poses: se tocan una vez con la cuenta de siempre, se mira la seña entera y se numeran para poder seguirlo */
  const planClip = function* (poses: RigPose[]): Generator<void, void, void> {
    const F: PlanFrame[] = [], chests: THREE.Matrix4[] = []; if (!chestBone) return; measuring = true; for (const s of ["left", "right"] as Side[]) Object.assign(eased[s], { dz: 0, phi: 0, at: null, free: 1 });
    const one = (p: RigPose) => { extPose = p; api.update(0); root.updateMatrixWorld(true); }; for (let i = 0; i < 8; i++) one(poses[0]);
    for (const p of poses) {
      yield; one(p); const f = fk(p), y = f.pos[CBI.hips][1];
      const arm = (s: Side) => ({ S: wpos(B(`${s}UpperArm`)!), E: wpos(B(`${s}LowerArm`)!), W: wpos(B(`${s}Hand`)!), H: Array.from({ length: 21 }, (_, j) => handPoint(s, j) ?? wpos(B(`${s}Hand`)!)), off: arms[s] && tv(arms[s]!.on) > 0 ? new THREE.Vector3() : before[s].clone(), up: clamp((f.pos[CBI[`${s}Hand`]][1] - y - 0.04) / 0.07, 0, 1), skin: p.skin?.[s]?.w ?? 0, face: faceSkin ? Math.min(Infinity, ...(Object.keys(SEG) as FingerName[]).map((k) => { const t = tip(s, k); if (!t) return Infinity; const hb = wpos(B("head")!), d = Math.hypot(hb.x - t.x, hb.y - t.y) || 1, z = [0, 0.015].map((g) => faceSkin.front(t.clone().setX(t.x + ((hb.x - t.x) / d) * g).setY(t.y + ((hb.y - t.y) / d) * g))).filter(Number.isFinite); return Math.min(Infinity, ...z.map(Math.abs)); })) : undefined, seen: p.seen?.[s] });
      F.push({ left: arm("left"), right: arm("right"), hands: p.hands?.w ?? 0, front: p.front }); chests.push(chestBone.matrixWorld.clone());
    }
    let at = -1; const r = yield* planSteps(F, { radius: armR, soft: making && !plain ? mangas : 0, eye, cover: cover && ((i, q) => { if (i !== at) { chestBone.matrixWorld.copy(chests[i]); at = i; } return cover(q); }) });
    plan = r.plan; crossings = r.crossings; measuring = false; for (const s of ["left", "right"] as Side[]) Object.assign(eased[s], { dz: 0, phi: 0, at: null, free: 1 });
    poses.forEach((p, k) => { poses[k] = { ...p, plan: { k } }; });
  };

  const api = {
    model, missingBlendshapes, missingBones: model.missingBones,
    availableBlendshapes: ARKIT_52.filter((n) => slots.has(n)),
    /** interpolado; nombre ARKit exacto (si el modelo no lo tiene, se ignora y se registra una vez) */
    setBlendshape(name: string, weight: number, o: { ms?: number } = {}) {
      if (!known(name)) return false;
      setTrack(nmm, name, weight, o.ms ?? 120); return true;
    },
    setBlendshapes(map: Record<string, number>, o: { ms?: number } = {}) {
      return Object.entries(map).map(([k, v]) => api.setBlendshape(k, v, o)).every(Boolean);
    },
    /** presets asl_presets del spec: blendshapes + cabeza (+ movimiento). holdMs: después, vuelve al neutro en `ms` */
    applyPreset(name: string, o: { ms?: number; holdMs?: number } = {}) {
      const p = PRESETS[name]; if (!p) { log(`unknown preset "${name}"`); return false; }
      const ms = o.ms ?? 150;
      timers.length = 0;
      for (const k of nmm.keys()) if (!(k in p.blend)) setTrack(nmm, k, 0, ms);
      for (const [k, v] of Object.entries(p.blend)) if (known(k)) setTrack(nmm, k, v, ms);
      const hd = p.head ?? {};
      const ht = (cur: Track | null, to: number, lim: number[]) => ({ from: cur ? tv(cur) : 0, to: clamp(to, lim[0], lim[1]), t: 0, dur: ms / 1000 });
      head.pitch = ht(head.pitch, hd.pitch ?? 0, L.pitch); head.yaw = ht(head.yaw, hd.yaw ?? 0, L.yaw); head.roll = ht(head.roll, hd.roll ?? 0, L.roll);
      const fn = parseHeadMotion(p.head_motion);
      motion = fn ? { fn, t: 0, gain: { from: 0, to: 1, t: 0, dur: ms / 1000 } } : null;
      if (p.then_after_ms && p.blend_release) {
        const rel = p.blend_release;
        timers.push({ at: clock + p.then_after_ms / 1000, fn: () => {
          for (const k of nmm.keys()) if (!(k in rel)) setTrack(nmm, k, 0, ms);
          for (const [k, v] of Object.entries(rel)) if (known(k)) setTrack(nmm, k, v, ms);
        } });
      }
      if (o.holdMs !== undefined) timers.push({ at: clock + o.holdMs / 1000 + (p.then_after_ms ?? 0) / 1000, fn: () => api.clearPreset({ ms }) });
      return true;
    },
    clearPreset(o: { ms?: number } = {}) {
      const ms = o.ms ?? 150;
      for (const k of nmm.keys()) setTrack(nmm, k, 0, ms);
      for (const ax of ["pitch", "yaw", "roll"] as const) { const c = head[ax]; head[ax] = { from: c ? tv(c) : 0, to: 0, t: 0, dur: ms / 1000 }; }
      if (motion) motion.gain = { from: tv(motion.gain), to: 0, t: 0, dur: ms / 1000 };
    },
    /** forma de mano (nombre de hand_test_shapes o ángulos); null la suelta. Devuelve los ángulos recortados por límites */
    setHandShape(side: Side, shape: string | HandAngles | null, o: { ms?: number } = {}) {
      const ms = o.ms ?? 200;
      if (shape === null) { const h = hands[side]; if (h) h.on = { from: tv(h.on), to: 0, t: 0, dur: ms / 1000 }; return { clipped: [] as string[] }; }
      const src = typeof shape === "string" ? HAND_SHAPES[shape] : shape;
      if (!src) { log(`unknown hand shape "${String(shape)}"`); return { clipped: [] as string[] }; }
      const { angles, clipped } = limitHand(src);
      if (clipped.length) log(`hand ${side}: clamped to joint limits (${clipped.join(", ")})`);
      const h = hands[side];
      const touch = (typeof shape === "string" ? THUMB_TOUCH[shape] : (shape as HandAngles & { thumbTo?: FingerName }).thumbTo) ?? null;
      hands[side] = { from: handNow(side), to: angles, t: 0, dur: ms / 1000, on: { from: h ? tv(h.on) : 0, to: 1, t: 0, dur: (h && h.on.to > 0 ? 0 : ms) / 1000 },
        ct: { from: h ? tv(h.ct) : 0, to: touch ? 1 : 0, t: 0, dur: ms / 1000 }, touch: touch ?? h?.touch ?? null };
      return { clipped };
    },
    /** IK: la muñeca va a `worldPos`; palmNormal (mundo) orienta la palma (60 % antebrazo, 40 % muñeca). null suelta */
    setArmTarget(side: Side, worldPos: THREE.Vector3 | null, o: { palmNormal?: THREE.Vector3; ms?: number } = {}) {
      const ms = o.ms ?? 250, cur = arms[side];
      if (!worldPos) { if (cur) cur.on = { from: tv(cur.on), to: 0, t: 0, dur: ms / 1000 }; return; }
      arms[side] = { target: worldPos.clone(), palm: o.palmNormal ? o.palmNormal.clone().normalize() : null, on: { from: cur ? tv(cur.on) : 0, to: 1, t: 0, dur: ms / 1000 } };
    },
    /** mano base de las señas sobre la otra mano: `at` = centro de la palma en el contrato; null la suelta */
    setBaseHand(o: { side: Side; at: [number, number, number]; palm: "up" | "down" | "in"; shape: string | HandAngles; shift?: [number, number, number]; dom?: BaseDom } | null, ms = 250) {
      const other = (s_: Side): Side => (s_ === "left" ? "right" : "left");
      const release = () => {
        if (!base) return;
        api.setArmTarget(base.side, null, { ms }); api.setHandShape(base.side, null, { ms });
        if (base.dom) { api.setArmTarget(other(base.side), null, { ms }); api.setHandShape(other(base.side), null, { ms }); }
      };
      if (!o) { release(); base = null; return; }
      if (base && (base.side !== o.side || (base.dom && !o.dom))) release();
      const keep = base?.side === o.side;
      base = { side: o.side, at: V3(o.at), palm: o.palm, shift: V3(o.shift ?? [0, 0, 0]), dom: o.dom ?? null };
      if (!keep || !arms[o.side] || arms[o.side]!.on.to === 0) api.setArmTarget(o.side, new THREE.Vector3(), { ms });
      api.setHandShape(o.side, o.shape, { ms });
      if (o.dom) {
        const ds = other(o.side);
        if (!arms[ds] || arms[ds]!.on.to === 0) api.setArmTarget(ds, new THREE.Vector3(), { ms });
        api.setHandShape(ds, o.dom.shape, { ms });
      }
    },
    /** avance (0..1) de la seña con mano base armada: entrada, toques y salida */
    setBaseProgress(u: number) { baseU = clamp(u, 0, 1); },
    get baseHand() { return base ? { side: base.side, palm: base.palm, target: arms[base.side]?.target.clone() ?? null } : null; },
    reach: { on: reachOn, nose: noseGlb, scale: reachScale, face: faceFit, last: reachDbg },
    lastArm: { left: null as null | { twistDeg: number; lowerArmShareDeg: number }, right: null as null | { twistDeg: number; lowerArmShareDeg: number } },
    /** (a) AnimationClip del GLB, (b) landmarks de las plantillas (solver de I3) o (c) poses del rig ya resueltas */
    playSign(input: THREE.AnimationClip | Float32Array | RigPose[], o: { fps?: number; aspect?: number } = {}): Promise<void> {
      api.stopSign();
      if (input instanceof THREE.AnimationClip) {
        mixer ??= new THREE.AnimationMixer(root);
        const act = mixer.clipAction(input); act.reset(); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; act.play();
        return new Promise((res) => {
          clipDone = () => { clipDone = null; res(); };
          const onF = (e: { action: THREE.AnimationAction }) => { if (e.action === act) { mixer!.removeEventListener("finished", onF); act.stop(); clipDone?.(); } };
          mixer!.addEventListener("finished", onF);
        });
      }
      const poses = input instanceof Float32Array ? solveSequence(input, o.aspect ?? TEMPLATE_ASPECT) : input;
      if (!poses.length) return Promise.resolve();
      return new Promise((res) => { seq = { poses, t: 0, fps: o.fps ?? 30, done: () => { seq = null; res(); } }; });
    },
    stopSign() { if (seq) seq.done(); if (clipDone) { mixer?.stopAllAction(); clipDone(); } },
    /** pose del rig de este frame (el reproductor de Look up la entrega ya interpolada); null: sin seña */
    setSignPose(p: RigPose | null) { extPose = p; },
    setIdle(on: boolean) { idleOn = on; },
    /** mide el recorrido de estas poses y ajusta el que se añade (D-I8-72). Una vez por seña o lista de señas; sin la marca del GLB no hace nada */
    fitTravel(poses: RigPose[]) { const g = api.fitSteps(poses); while (!g.next().done); },
    /** lo mismo en pasos cortos, para no parar la página al abrir una seña (D-I8-88): hasta el último no se usa este avatar */
    *fitSteps(poses: RigPose[]): Generator<void, void, void> {
      yield* sew(); travel.clear(); plan = null; crossings = []; if (!real) return; plain = !!who && poses.filter((p) => p.plain?.includes(who)).length > 0.8 * poses.length;
      const tall = poses.some((p) => p.tall), arms_ = planned && poses.length > 1; if (tall) yield* fitHeight(poses); if (arms_) yield* planClip(poses); if (tall || arms_) extPose = null;
    },
    /** los antebrazos pasan por delante de la ropa (D-I8-70) */
    setForearms(on: boolean) { forearms = on; for (const s of ["left", "right"] as Side[]) Object.assign(eased[s], { dz: 0, phi: 0, at: null, free: 1 }); },
    /** los cruces de brazos de la seña y quién va delante (rutina R3) */
    get crossings() { return crossings; },
    get forearmSize() { return armR; },
    get idleWeight() { return idleW; },
    /** avanza `dt` segundos y escribe huesos y blendshapes. `bare`: solo los huesos, sin calcular cómo cede la tela, para quien mide y no dibuja (D-I8-93) */
    update(dt: number, bare = false) {
      dt = clamp(dt, 0, 0.1); clock += dt; lapse = measuring ? 1 / 30 : dt;
      for (const k of [...timers]) if (clock >= k.at) { timers.splice(timers.indexOf(k), 1); k.fn(); }
      for (const k of nmm.values()) k.t += dt;
      for (const ax of ["pitch", "yaw", "roll"] as const) if (head[ax]) head[ax]!.t += dt;
      if (motion) { motion.t += dt; motion.gain.t += dt; if (motion.gain.to === 0 && motion.gain.t >= motion.gain.dur) motion = null; }
      for (const s of ["left", "right"] as Side[]) { const h = hands[s]; if (h) { h.t += dt; h.on.t += dt; h.ct.t += dt; if (h.on.to === 0 && h.on.t >= h.on.dur) hands[s] = null; } const a = arms[s]; if (a) { a.on.t += dt; if (a.on.to === 0 && a.on.t >= a.on.dur) arms[s] = null; } }
      // idle: 20 % con seña o preset, 100 % sin; 400 ms para el cambio
      const want = !idleOn ? 0 : signActive() || nmmActive() ? 0.2 : 1;
      idleW += clamp(want - idleW, -dt / 0.4, dt / 0.4);

      // 2. seña: pose del cuerpo
      let pose: RigPose | null = extPose;
      if (seq) {
        seq.t += dt * seq.fps;
        const i = Math.min(seq.poses.length - 1, Math.floor(seq.t));
        pose = seq.poses[i];
        if (seq.t >= seq.poses.length) seq.done();
      }
      curPose = pose;
      if (pose) rt.apply(pose);
      else { for (const [n, b] of bones) b.quaternion.copy(rt.restLocal.get(n)!); }
      if (mixer) mixer.update(dt);
      // 1. idle (aditivo, bajo la seña manual: el IK compensa la respiración)
      const chest = B("upperChest") ?? B("chest");
      if (chest && idleW > 0) {
        const a = Math.sin(clock * 2 * Math.PI * 0.25) * 0.6 * DEG * idleW;
        const ax = new THREE.Vector3(1, 0, 0).applyQuaternion(wquat(root));
        root.updateMatrixWorld(true); rotW(chest, new THREE.Quaternion().setFromAxisAngle(ax, a));
      }
      sacc.next -= dt;
      if (sacc.next <= 0) { sacc = { yaw: (rnd() * 2 - 1) * 2, pitch: (rnd() * 2 - 1) * 1.2, next: 0.6 + 1.4 * rnd() }; }
      for (const e of ["leftEye", "rightEye"]) {
        const b = B(e); if (!b) continue;
        root.updateMatrixWorld(true);
        rotW(b, new THREE.Quaternion().setFromEuler(new THREE.Euler(sacc.pitch * DEG * idleW, sacc.yaw * DEG * idleW, 0)).premultiply(wquat(root)).multiply(wquat(root).invert()));
      }
      // 2a. alcance: la mano llega al mismo lugar del cuerpo que en el contrato
      if (pose && !opts.noReach) { root.updateMatrixWorld(true); reach(pose); }
      // 2b. seña manual: IK de brazo y formas de mano
      root.updateMatrixWorld(true);
      baseUpdate(pose);
      api.lastArm.left = solveArm("left"); api.lastArm.right = solveArm("right");
      applyHand("left"); applyHand("right");
      // contacto pulgar–yema marcado por el solver (O, F, EAT…): se cierra con el mismo IK de las formas O/F, suavizado
      for (const sd of ["left", "right"] as Side[]) {
        const f = pose?.touch?.[sd];
        touchW[sd] = clamp(touchW[sd] + (f ? 1 : -1) * dt * 8, 0, 1);
        if (f) touchF[sd] = f;
        if (touchW[sd] > 1e-3 && touchF[sd] && !hands[sd]?.touch) { root.updateMatrixWorld(true); thumbTouch(sd, touchF[sd]!, touchW[sd]); }
      }
      if (base?.dom) { root.updateMatrixWorld(true); const ds: Side = base.side === "left" ? "right" : "left", t_ = tip(ds, base.dom.finger), w_ = B(`${ds}Hand`); const nw = t_ && w_ ? t_.sub(wpos(w_)) : null;
        // suavizado: la muñeca se corrige con lo que midió la mano en el frame anterior; sin filtro, el lazo oscila
        domOff = nw && domOff && nw.distanceTo(domOff) < 0.25 ? domOff.lerp(nw, 0.15) : nw; } else domOff = null;
      if (planned && plan && pose?.plan && !measuring) { root.updateMatrixWorld(true); followPlan(pose.plan.k, !!pose.plan.m); }
      bendElbows();
      // 3. marcadores no manuales: cabeza
      const hb = B("head");
      if (hb) {
        let p = head.pitch ? tv(head.pitch) : 0, y = head.yaw ? tv(head.yaw) : 0, r = head.roll ? tv(head.roll) : 0;
        if (motion) { const m = motion.fn(motion.t), g = tv(motion.gain); p += m.pitch * g; y += m.yaw * g; r += m.roll * g; }
        p = clamp(p, L.pitch[0], L.pitch[1]); y = clamp(y, L.yaw[0], L.yaw[1]); r = clamp(r, L.roll[0], L.roll[1]);
        if (p || y || r) {
          const rq = wquat(root);
          const dq = new THREE.Quaternion().setFromEuler(new THREE.Euler(p * DEG, y * DEG, r * DEG, "YXZ"));
          root.updateMatrixWorld(true); rotW(hb, rq.clone().multiply(dq).multiply(rq.clone().invert()));
        }
      }
      // cara: nmm > seña > idle
      signFace = {};
      if (curPose) for (const [k, v] of Object.entries(curPose.face)) signFace[toArkit(k)] = v;
      if (blinkT >= 0) blinkT += dt; else { nextBlink -= dt; if (nextBlink <= 0) { nextBlink = 2 + 4 * rnd(); if (idleW >= 0.5) blinkT = 0; } }
      const blink = blinkT >= 0 && blinkT < 0.15 ? Math.sin((blinkT / 0.15) * Math.PI) : 0;
      if (blinkT >= 0.15) blinkT = -1;
      for (const [name, s] of slots) {
        const n = nmm.get(name);
        let v: number;
        if (n && (n.to > 0 || tv(n) > 1e-4)) v = tv(n);
        else if (name in signFace) v = signFace[name];
        else v = name === "eyeBlinkLeft" || name === "eyeBlinkRight" ? blink * (idleOn ? 1 : 0) : 0;
        for (const [inf, j] of s) inf[j] = clamp(v, 0, 1);
      }
      for (const [k, n] of [...nmm]) if (n.to === 0 && n.t >= n.dur) nmm.delete(k);
      root.updateMatrixWorld(true); if (making && !measuring && !bare) { const q = sewn()!; if (plain) q.rest(); else q.update(); }
    },
    /** valor actual de un blendshape (primera malla que lo tiene) */
    blendshape(name: string) { const s = slots.get(name); return s ? s[0][0][s[0][1]] : undefined; },
  };
  return api;
}
export type AvatarController = ReturnType<typeof createAvatarController>;
