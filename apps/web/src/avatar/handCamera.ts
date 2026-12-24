/**
 * Cámara del zoom de manos (I8, T17; criterios en D-I8-61). Cada cuadro recibe los puntos de las manos que hay que ver y calcula desde dónde
 * mirarlas: la vista sale de la orientación real de la mano que seña y la distancia, de proyectar todos los puntos. Sigue a la mano con calma,
 * para no anular el trazo de una seña, pero nunca deja un punto fuera del cuadro mientras el encuadre es automático.
 */
import * as THREE from "three";
import type { HandView, HandViewName, Side } from "@/lib/handView";

const FINGERS = ["Thumb", "Index", "Middle", "Ring", "Little"] as const;
const SEG = { Thumb: ["Metacarpal", "Proximal", "Distal"], other: ["Proximal", "Intermediate", "Distal"] } as const;
/** 21 puntos en metros, en el orden de MediaPipe: muñeca y, del pulgar al meñique, cuatro por dedo hasta la yema */
export interface HandPoints { side: Side; pts: THREE.Vector3[] }

/**
 * Lee los puntos de las manos de un GLB. Los GLB no traen hueso de punta: la yema se saca una vez de la piel, donde termina la última falange.
 * null si faltan huesos de esa mano.
 */
export function handReader(root: THREE.Object3D): (side: Side) => HandPoints | null {
  const bones = new Map<string, THREE.Object3D>(), skins: THREE.SkinnedMesh[] = [];
  root.traverse((o) => { if ((o as THREE.Bone).isBone) bones.set(o.name, o); if ((o as THREE.SkinnedMesh).isSkinnedMesh && !/_(outline|zoom)$/.test(o.name)) skins.push(o as THREE.SkinnedMesh); });
  const read = (side: Side) => {
    const wrist = bones.get(`${side}Hand`), chain = FINGERS.map((f) => (f === "Thumb" ? SEG.Thumb : SEG.other).map((s) => bones.get(`${side}${f}${s}`)));
    if (!wrist || chain.flat().some((b) => !b)) return null;
    const tips = chain.map((c) => {
      const b = c[2] as THREE.Bone, a = c[1] as THREE.Bone, v = new THREE.Vector3(), dir = new THREE.Vector3(); let far = 0, len = 0;
      for (const m of skins) {
        const ib = m.skeleton.bones.indexOf(b), ia = m.skeleton.bones.indexOf(a); if (ib < 0 || ia < 0) continue;
        const si = m.geometry.getAttribute("skinIndex"), sw = m.geometry.getAttribute("skinWeight"), pos = m.geometry.getAttribute("position"); if (!si || !sw) continue;
        const inv = m.skeleton.boneInverses[ib], toBone = inv.clone().multiply(m.bindMatrix);
        // de la articulación anterior a esta, visto desde el hueso en la pose de enlace
        v.setFromMatrixPosition(m.skeleton.boneInverses[ia].clone().invert()).applyMatrix4(inv); len = v.length(); dir.copy(v).negate().normalize();
        for (let i = 0; i < pos.count; i++) for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === ib && sw.getComponent(i, k) > 0.5) far = Math.max(far, v.fromBufferAttribute(pos as THREE.BufferAttribute, i).applyMatrix4(toBone).dot(dir));
      }
      return { bone: b, at: dir.clone().multiplyScalar(far || len * 0.8) };
    });
    return { wrist, chain: chain as THREE.Object3D[][], tips };
  };
  const hands = { left: read("left"), right: read("right") }, at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  return (side) => { const h = hands[side]; return h && { side, pts: [at(h.wrist), ...h.chain.flatMap((c, i) => [...c.map(at), h.tips[i].at.clone().applyMatrix4(h.tips[i].bone.matrixWorld)])] }; };
}

/** ejes de la mano: hacia los dedos, hacia donde mira la palma y hacia el lado del pulgar; perpendiculares entre sí */
export function handAxes({ side, pts }: HandPoints) {
  const fingers = pts[9].clone().sub(pts[0]).normalize(), across = pts[5].clone().sub(pts[17]);
  const palm = across.clone().cross(fingers).normalize().multiplyScalar(side === "right" ? 1 : -1);
  return { fingers, palm, thumb: across.addScaledVector(fingers, -across.dot(fingers)).normalize() };
}

const UP = new THREE.Vector3(0, 1, 0);
/** orientación de la cámara en una vista, antes de lo que gire la persona. Arriba es arriba del mundo, salvo si se mira casi en vertical */
export function viewRotation(view: HandViewName, lead: HandPoints): THREE.Quaternion {
  const a = handAxes(lead), dir = { front: new THREE.Vector3(0, 0, 1), side: a.thumb, palm: a.palm, back: a.palm.clone().negate(), top: a.fingers }[view];
  const other = view === "top" ? a.palm.clone().negate() : a.fingers, up = UP.clone().addScaledVector(dir, -UP.dot(dir)), s = up.length(), w = Math.min(1, Math.max(0, (0.5 - s) / 0.3));
  if (w > 0) { up.multiplyScalar((1 - w) / Math.max(s, 1e-6)).addScaledVector(other, w); if (up.length() < 0.1) up.copy(other); }
  const x = up.cross(dir).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, dir.clone().cross(x), dir));
}

/** ángulo de visión, grosor de la piel alrededor de los puntos y de la muñeca (m) y parte del cuadro que se usa: el resto es margen */
export const HAND_CAM = { fov: 30, skin: 0.01, wrist: 0.03, fill: 0.94 } as const;
export interface HandCamInput {
  /** manos que entran en el cuadro; la primera es la que seña */ hands: HandPoints[];
  view: HandView; aspect: number;
  /** distancia mínima (m): una mano sola no llena el cuadro y se nota si se mueve */ near: number;
  /** letras repetidas: lo que la mano se ha corrido ya y lo que llegará a correrse. La cámara no lo sigue: deja el sitio */ slide?: THREE.Vector3; room?: THREE.Vector3;
  /** fracción de la distancia que recorre la cámara en este cuadro; 1 en pausa */ follow: (d: number) => number;
}

export function createHandCamera() {
  const camera = new THREE.PerspectiveCamera(HAND_CAM.fov, 1, 0.01, 20), target = new THREE.Vector3(), base = new THREE.Quaternion();
  let dist = 0, first = true, last: HandViewName | null = null;
  const tan = Math.tan((HAND_CAM.fov * Math.PI) / 360) * HAND_CAM.fill;
  const q = new THREE.Quaternion(), turnQ = new THREE.Quaternion(), euler = new THREE.Euler(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const box = new THREE.Box3(), center = new THREE.Vector3(), goal = new THREE.Vector3(), r = [0, 0, 0, 0];
  /** en ejes de cámara y desde `from`, un punto cabe si |x| ≤ (d − z)·tan: con los extremos de ±x + z·tan sale la distancia justa para que quepan todos */
  const span = (hands: HandPoints[], from: THREE.Vector3, tx: number) => {
    r.fill(-Infinity);
    for (const h of hands) for (const p of h.pts) {
      const s = p === h.pts[0] ? HAND_CAM.wrist : HAND_CAM.skin, a = p.x - from.x, b = p.y - from.y, c = p.z - from.z, x = a * X.x + b * X.y + c * X.z, y = a * Y.x + b * Y.y + c * Y.z, z = a * Z.x + b * Z.y + c * Z.z;
      r[0] = Math.max(r[0], x + s + z * tx); r[1] = Math.max(r[1], s - x + z * tx); r[2] = Math.max(r[2], y + s + z * tan); r[3] = Math.max(r[3], s - y + z * tan);
    }
    return Math.max((r[0] + r[1]) / (2 * tx), (r[2] + r[3]) / (2 * tan));
  };
  /** lo que hay que correr la cámara, y no más, para que los dos bordes opuestos entren a distancia `d` */
  const into = (a: number, b: number, d: number) => Math.min(Math.max(0, a - d), d - b);
  return {
    camera,
    /** el próximo cuadro se encuadra de una vez, sin seguir desde donde estaba */
    cut() { first = true; },
    update({ hands, view, aspect, near, slide, room, follow }: HandCamInput) {
      if (!hands.length) return;
      // la mano donde está, donde estaría sin correrse y donde acabará: con las tres dentro, el cuadro no cambia de una letra a la siguiente
      const ends = slide && room && slide.lengthSq() + room.lengthSq() > 0 ? [slide.clone().negate(), room.clone().sub(slide)] : [];
      const all = ends.length ? [...hands, ...ends.flatMap((e) => hands.map((h) => ({ side: h.side, pts: h.pts.map((p) => p.clone().add(e)) })))] : hands;
      const tx = tan * aspect, want = viewRotation(view.view, hands[0]);
      box.makeEmpty(); for (const h of all) for (const p of h.pts) box.expandByPoint(p);
      box.getCenter(center); goal.copy(center);
      const k = first ? 1 : follow(target.distanceTo(goal));
      if (first || k === 1 || last !== view.view) base.copy(want); else base.slerp(want, Math.max(k, 0.2));
      last = view.view;
      q.copy(base).multiply(turnQ.setFromEuler(euler.set(-view.pitch, view.yaw, 0, "YXZ")));
      X.set(1, 0, 0).applyQuaternion(q); Y.set(0, 1, 0).applyQuaternion(q); Z.set(0, 0, 1).applyQuaternion(q);
      let need = span(all, center, tx);
      goal.addScaledVector(X, (r[0] - r[1]) / 2).addScaledVector(Y, (r[2] - r[3]) / 2);
      target.lerp(goal, k); dist += (Math.max(near, need) - dist) * k; first = false;
      // con la cámara ya movida: si algo queda fuera, se aleja y se corre solo lo que falte
      need = span(all, target, tx); dist = Math.max(dist, need);
      const dx = into(r[0], r[1], dist * tx), dy = into(r[2], r[3], dist * tan), tall = (2 * dist * tan) / HAND_CAM.fill;
      target.addScaledVector(X, dx).addScaledVector(Y, dy);
      camera.aspect = aspect; camera.zoom = view.zoom; camera.quaternion.copy(q);
      camera.position.copy(target).addScaledVector(Z, dist).addScaledVector(X, view.panX * tall).addScaledVector(Y, view.panY * tall);
      camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    },
  };
}
