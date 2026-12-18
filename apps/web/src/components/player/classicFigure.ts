/**
 * Vistas de I2 conservadas (D-I3-04): "classic" (maniquí de primitivas sobre las posiciones de los landmarks) y
 * "skeleton" (segmentos entre landmarks crudos). Código movido sin cambios de comportamiento desde SignPlayer.tsx (I2.2).
 */
import * as THREE from "three";
import { HAND_BONES } from "@signseal/asl-core";

const ARMS: [number, number][] = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [23, 24], [11, 23], [12, 24]];
const LIP_UP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], LIP_LO = [0, 11, 12, 13, 14, 15, 16, 17, 18, 19, 10];

/** posición 3D de un punto (null si falta). x,y de imagen; profundidad acotada por parte (I2). */
function makePos(f: Float32Array, mirror: boolean) {
  const ok = (k: number) => f[k * 4] === f[k * 4];
  const zref = ok(53) && ok(54) ? (f[53 * 4 + 2] + f[54 * 4 + 2]) / 2 : 0;
  const poseZ = (k: number) => -(f[k * 4 + 2] - zref) * 0.25;
  return (k: number): [number, number, number] | null => {
    if (!ok(k)) return null;
    const x = (f[k * 4] - 0.5) * (mirror ? -1 : 1), y = -(f[k * 4 + 1] - 0.5);
    let z: number;
    if (k < 42) {
      const wristPose = k < 21 ? 42 + 15 : 42 + 16, w0 = k < 21 ? 0 : 21;
      z = (ok(wristPose) ? poseZ(wristPose) : 0.05) - (f[k * 4 + 2] - f[w0 * 4 + 2]);
    } else if (k < 67) z = poseZ(k);
    else z = 0;
    return [x, y, z];
  };
}

/** Crea las vistas classic/skeleton en `root`. Las coordenadas van en "unidades de imagen" centradas en (0, 0). */
export function createClassic(root: THREE.Group) {
  const M = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
  const mats = { skin: M(0xd9b48f), body: M(0x5b2dc4), left: M(0xc2771f), right: M(0x3d1d86), head: M(0xe5c4a1), brow: M(0x3a2a20), lip: M(0xa8434f) };
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 12), sph = new THREE.SphereGeometry(1, 16, 12);
  const torsoGeo = new THREE.CylinderGeometry(1, 0.85, 1, 20);
  const group = new THREE.Group(); root.add(group);
  const pool: Record<string, THREE.Mesh[]> = {};
  const take = (key: string, i: number, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const arr = (pool[key] ??= []);
    if (!arr[i]) { arr[i] = new THREE.Mesh(geo, mat); group.add(arr[i]); }
    arr[i].visible = true; return arr[i];
  };
  const up = new THREE.Vector3(0, 1, 0), va = new THREE.Vector3(), vb = new THREE.Vector3(), dir = new THREE.Vector3();
  const bone = (key: string, i: number, a: number[] | null, b: number[] | null, r: number, mat: THREE.Material) => {
    if (!a || !b) return;
    va.set(a[0], a[1], a[2]); vb.set(b[0], b[1], b[2]); dir.subVectors(vb, va);
    const len = dir.length(); if (len < 1e-5) return;
    const m = take(key, i, cyl, mat);
    m.position.addVectors(va, vb).multiplyScalar(0.5); m.scale.set(r, len, r);
    m.quaternion.setFromUnitVectors(up, dir.normalize());
  };
  const ball = (key: string, i: number, p: number[] | null, r: number, mat: THREE.Material) => {
    if (!p) return; const m = take(key, i, sph, mat); m.position.set(p[0], p[1], p[2]); m.scale.setScalar(r);
  };
  const skelGeo = new THREE.BufferGeometry();
  const skel = new THREE.LineSegments(skelGeo, new THREE.LineBasicMaterial({ color: 0x3d1d86 }));
  root.add(skel);

  const draw = (f: Float32Array, mirror: boolean, view: "classic" | "skeleton") => {
    for (const k in pool) for (const m of pool[k]) if (m) m.visible = false;
    const P = makePos(f, mirror);
    const figure = view === "classic";
    group.visible = figure; skel.visible = !figure;
    if (!figure) {
      const seg: number[] = [];
      const push = (a: number[] | null, b: number[] | null) => { if (a && b) seg.push(...a, ...b); };
      for (const [a, b] of ARMS) push(P(42 + a), P(42 + b));
      for (const h0 of [0, 21]) for (const [a, b] of HAND_BONES) push(P(h0 + a), P(h0 + b));
      skelGeo.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
      return;
    }
    const ls = P(42 + 11), rs = P(42 + 12), lh = P(42 + 23), rh = P(42 + 24);
    const sw = ls && rs ? Math.hypot(ls[0] - rs[0], ls[1] - rs[1]) : 0.3;
    if (ls && rs) {
      const top = [(ls[0] + rs[0]) / 2, (ls[1] + rs[1]) / 2, (ls[2] + rs[2]) / 2];
      const bot = lh && rh ? [(lh[0] + rh[0]) / 2, (lh[1] + rh[1]) / 2, (lh[2] + rh[2]) / 2] : [top[0], top[1] - 0.55, top[2]];
      const m = take("torso", 0, torsoGeo, mats.body);
      va.set(top[0], top[1], top[2]); vb.set(bot[0], bot[1], bot[2]); dir.subVectors(va, vb);
      m.position.addVectors(va, vb).multiplyScalar(0.5); m.scale.set(sw / 2, dir.length(), sw / 4.5);
      m.quaternion.setFromUnitVectors(up, dir.normalize());
      bone("neck", 0, top, [top[0], top[1] + sw * 0.25, top[2]], sw * 0.1, mats.skin);
    }
    ARMS.slice(0, 4).forEach(([a, b], i) => bone("arm", i, P(42 + a), P(42 + b), 0.028, mats.body));
    [11, 12, 13, 14].forEach((k, i) => ball("joint", i, P(42 + k), 0.032, mats.body));
    bone("fore", 0, P(42 + 15), P(0), 0.022, mats.skin); bone("fore", 1, P(42 + 16), P(21), 0.022, mats.skin);
    for (const [h0, mat, key] of [[0, mats.left, "L"], [21, mats.right, "R"]] as const) {
      HAND_BONES.forEach(([a, b], i) => bone(`hb${key}`, i, P(h0 + a), P(h0 + b), 0.0075, mats.skin));
      for (let j = 0; j < 21; j++) ball(`hj${key}`, j, P(h0 + j), [4, 8, 12, 16, 20].includes(j) ? 0.0105 : 0.0085, j === 0 ? mat : mats.skin);
    }
    const e1 = P(42 + 7), e2 = P(42 + 8), nose = P(42 + 0);
    const c = e1 && e2 ? [(e1[0] + e2[0]) / 2, (e1[1] + e2[1]) / 2, (e1[2] + e2[2]) / 2] : nose;
    if (c) {
      const r = e1 && e2 ? Math.max(0.05, Math.hypot(e1[0] - e2[0], e1[1] - e2[1]) * 0.62) : sw * 0.28;
      const hm = take("head", 0, sph, mats.head); hm.position.set(c[0], c[1], c[2]); hm.scale.set(r, r * 1.22, r * 0.95);
      const front = (k: number): number[] | null => {
        const p = P(k); if (!p) return null;
        const dx = (p[0] - c[0]) / r, dy = (p[1] - c[1]) / (r * 1.22);
        return [p[0], p[1], c[2] + r * 0.95 * Math.sqrt(Math.max(0.05, 1 - dx * dx - dy * dy)) + 0.004];
      };
      for (let i = 0; i < 20; i++) ball("brow", i, front(67 + 40 + i), 0.0065, mats.brow);
      LIP_UP.slice(1).forEach((j, i) => bone("lipU", i, front(67 + LIP_UP[i]), front(67 + j), 0.0045, mats.lip));
      LIP_LO.slice(1).forEach((j, i) => bone("lipL", i, front(67 + LIP_LO[i]), front(67 + j), 0.0045, mats.lip));
    }
  };
  const dispose = () => { cyl.dispose(); sph.dispose(); torsoGeo.dispose(); skelGeo.dispose(); Object.values(mats).forEach((m) => m.dispose()); };
  return { draw, dispose, group, skel };
}
