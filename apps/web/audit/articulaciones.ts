/**
 * T15 (D-I8-66): cuánto se hunde la piel en cada articulación al doblarla. Con pesos lineales, el dorso de un nudillo doblado se acerca al hueso y se aplana.
 * Se toma el anillo de piel que en reposo rodea la articulación y se compara su distancia al centro con la de reposo: 1 = igual; menos de 0,75 = hundida.
 */
import * as THREE from "three";
import type { AvatarNode } from "./avatar";
import type { Lado } from "./geom";

const DEDOS = ["Thumb", "Index", "Middle", "Ring", "Little"] as const;
export type Hundida = Record<string, number>;
interface Anillo { nombre: string; hueso: THREE.Object3D; puntos: { mesh: THREE.SkinnedMesh; v: number; r: number }[] }

/** `av` recién cargado, en reposo */
export function articulaciones(av: AvatarNode) {
  const at = (n: string) => av.model.bones.get(n)!.getWorldPosition(new THREE.Vector3()), mallas: THREE.SkinnedMesh[] = [];
  av.root.updateMatrixWorld(true);
  av.root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) { m.skeleton.update(); mallas.push(m); } });
  const nube = mallas.map((mesh) => {
    const si = mesh.geometry.getAttribute("skinIndex"), sw = mesh.geometry.getAttribute("skinWeight");
    return { mesh, p: Array.from({ length: si.count }, (_, v) => mesh.getVertexPosition(v, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld)), h: Array.from({ length: si.count }, (_, v) => [0, 1, 2, 3].filter((k) => sw.getComponent(v, k) > 0.05).map((k) => mesh.skeleton.bones[si.getComponent(v, k)].name)) };
  });
  /** piel que mueven `a` o `b`, a menos de `ancho` del plano de la articulación; `dorso`: solo ese lado */
  const anillo = (nombre: string, a: string, b: string, hacia: THREE.Vector3, ancho: number, radio: number, dorso?: THREE.Vector3): Anillo => {
    const c = at(b), eje = hacia.clone().sub(at(a)).normalize(), q = new THREE.Vector3(), puntos: Anillo["puntos"] = [];
    for (const n of nube) n.p.forEach((p, v) => {
      if (!n.h[v].some((x) => x === a || x === b)) return;
      q.copy(p).sub(c); const l = q.dot(eje); if (Math.abs(l) > ancho) return;
      q.addScaledVector(eje, -l); const r = q.length(); if (r > radio || r < 0.002 || (dorso && q.dot(dorso) < 0.6 * r)) return;
      puntos.push({ mesh: n.mesh, v, r: p.distanceTo(c) });
    });
    return { nombre, hueso: av.model.bones.get(b)!, puntos };
  };
  const todo = (["left", "right"] as Lado[]).map((s) => {
    const w = at(`${s}Hand`), i = at(`${s}IndexProximal`), l = at(`${s}LittleProximal`), m = at(`${s}MiddleProximal`), L = w.distanceTo(m);
    const dorso = i.clone().sub(w).cross(l.clone().sub(w)).normalize(); if (dorso.dot(at(`${s}ThumbDistal`).sub(m)) > 0) dorso.negate();   // el pulgar queda del lado de la palma
    const A: Anillo[] = [];
    for (const d of DEDOS) {
      const seg = d === "Thumb" ? ["Metacarpal", "Proximal", "Distal"] : ["Hand", "Proximal", "Intermediate", "Distal"];
      for (let k = 1; k < seg.length; k++) {
        const a = seg[k - 1] === "Hand" ? `${s}Hand` : `${s}${d}${seg[k - 1]}`, b = `${s}${d}${seg[k]}`;
        // en el pulgar, el dorso es el lado contrario a la palma vista desde el propio pulgar: vale el anillo entero
        A.push(anillo(`${d}${seg[k]}`, a, b, k + 1 < seg.length ? at(`${s}${d}${seg[k + 1]}`) : at(b).multiplyScalar(2).sub(at(a)), 0.05 * L, 0.17 * L, d === "Thumb" ? undefined : dorso));
      }
    }
    A.push(anillo("Hand", `${s}LowerArm`, `${s}Hand`, m, 0.08 * L, 0.5 * L), anillo("LowerArm", `${s}UpperArm`, `${s}LowerArm`, w, 0.25 * L, 1.3 * L));
    return [s, A] as const;
  });
  const q = new THREE.Vector3(), c = new THREE.Vector3();
  /** la peor razón de cada articulación: el cuartil bajo de su anillo, para que un vértice suelto no decida */
  const medir = (s: Lado): Hundida => {
    av.root.updateMatrixWorld(true); for (const m of mallas) m.skeleton.update();
    return Object.fromEntries(todo.find(([x]) => x === s)![1].filter((a) => a.puntos.length >= 4).map((a) => {
      a.hueso.getWorldPosition(c);
      const r = a.puntos.map((p) => p.mesh.getVertexPosition(p.v, q).applyMatrix4(p.mesh.matrixWorld).distanceTo(c) / p.r).sort((x, y) => x - y);
      return [a.nombre, Math.round(r[Math.floor(r.length / 4)] * 1000) / 1000];
    }));
  };
  return { medir, puntos: (s: Lado) => Object.fromEntries(todo.find(([x]) => x === s)![1].map((a) => [a.nombre, a.puntos.length])) };
}
