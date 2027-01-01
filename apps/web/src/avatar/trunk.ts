/**
 * Frente del tronco del avatar (I8, T11): la profundidad de la ropa delante de cada punto del pecho y el vientre, para que una mano que en el video
 * está sobre el cuerpo no se meta en el de un avatar más ancho. Se lee una vez de la malla, en celdas de 1,5 cm quietas respecto al pecho.
 * El frente de la cara (T12) sale igual, en celdas de 0,8 cm quietas respecto a la cabeza.
 */
import * as THREE from "three";

const key = (i: number, j: number) => (i + 512) * 1024 + j + 512, TRUNK = /^(hips|spine|chest|upperChest)$/;
/** desde el mentón hacia arriba, lo que cuelga de la cabeza: piel, pelo, cejas y anteojos. El mentón pesa en parte hacia el cuello */
export const headFront = (root: THREE.Object3D, head: THREE.Object3D, chinY: number) => frontMap(root, head, 0.008, (b) => { for (let o: THREE.Object3D | null = b; o; o = o.parent) if (o === head) return true; return b.name === "neck"; }, chinY);

/** cuánto falta (m, > 0) para que un punto del mundo quede delante de la ropa; −∞ si ahí no hay tronco */
export const trunkFront = (root: THREE.Object3D, chest: THREE.Object3D) => frontMap(root, chest, 0.015, (b) => TRUNK.test(b.name), -Infinity, undefined, root.userData.signseal_frente);
interface Soft { /** arriba */ fade: number; /** cuánto retrocede en el borde mismo */ most: number }
/** igual, pero cerca del borde de arriba la ropa retrocede poco a poco (todo, en metros): quien cruza ese borde no salta (D-I8-71) */
export const trunkFrontSoft = (root: THREE.Object3D, chest: THREE.Object3D, soft: Soft) => frontMap(root, chest, 0.015, (b) => TRUNK.test(b.name), -Infinity, soft, root.userData.signseal_frente);
function rawMap(root: THREE.Object3D, CELL: number, part: (b: THREE.Object3D) => boolean, minY = -Infinity): Map<number, number> {
  const cell = (x: number) => Math.floor(x / CELL);
  const raw = new Map<number, number>(), v = new THREE.Vector3(), put = (x: number, y: number, z: number) => { const k = key(cell(x), cell(y)); if (z > (raw.get(k) ?? -Infinity)) raw.set(k, z); };
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
    const si = m.geometry.getAttribute("skinIndex"), sw = m.geometry.getAttribute("skinWeight"), idx = m.geometry.getIndex(), mine = m.skeleton.bones.map(part); if (!si || !sw || !idx || !mine.some(Boolean)) return;
    const P = Array.from({ length: si.count }, (_, i) => { let w = 0; for (let k = 0; k < 4; k++) if (mine[si.getComponent(i, k)]) w += sw.getComponent(i, k); return w < 0.6 ? null : m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld); });
    for (let t = 0; t < idx.count; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => P[idx.getX(t + k)]); if (!a || !b || !c || Math.max(a.y, b.y, c.y) < minY) continue;
      const n = Math.min(40, Math.max(1, Math.ceil((2 * Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a))) / CELL)));   // sin huecos aunque el triángulo sea grande
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { v.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, 1 - (i + j) / n); put(v.x, v.y, v.z); }
    }
  });
  return raw;
}
/** celdas del frente del tronco, `[i, j, mm, …]`. Los `_r3` llevan escritas las de los `_r2` (`signseal_frente`): con otra manga y otros costados, la mano tiene que quedar en el mismo sitio (D-I8-79) */
export const trunkCells = (root: THREE.Object3D): number[] => [...rawMap(root, 0.015, (b) => TRUNK.test(b.name))].flatMap(([k, z]) => [Math.floor(k / 1024) - 512, (k % 1024) - 512, Math.round(z * 1e6) / 1e3]);

function frontMap(root: THREE.Object3D, chest: THREE.Object3D, CELL: number, part: (b: THREE.Object3D) => boolean, minY = -Infinity, soft?: Soft, kept?: number[]): (p: THREE.Vector3) => number {
  const cell = (x: number) => Math.floor(x / CELL), raw = kept ? new Map<number, number>() : rawMap(root, CELL, part, minY); if (kept) for (let i = 0; i < kept.length; i += 3) raw.set(key(kept[i], kept[i + 1]), kept[i + 2] / 1e3);
  // lo más adelantado de la celda y sus vecinas: suaviza los pliegues de la ropa
  const full = (i: number, j: number) => { let z = -Infinity; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) z = Math.max(z, raw.get(key(i + a, j + b)) ?? -Infinity); return z; };
  const top = new Map<number, number>();
  if (soft) for (const k of raw.keys()) {
    const i = Math.floor(k / 1024) - 512, j = (k % 1024) - 512;
    for (let a = -1; a <= 1; a++) { top.set(i + a, Math.max(top.get(i + a) ?? -Infinity, j + 1)); }
  }
  const seen = new Map<number, number>(), at = (i: number, j: number) => { const k = key(i, j); let z = seen.get(k); if (z === undefined) seen.set(k, (z = depth(i, j))); return z; };   // se consulta cientos de veces por cuadro
  const depth = (i: number, j: number) => {
    const z = full(i, j); if (!soft || z === -Infinity) return z;
    return z - soft.most * (1 - Math.min(1, ((top.get(i)! - j) * CELL) / soft.fade));
  };
  const T = new THREE.Matrix4(), q = new THREE.Vector3(), pose = new THREE.Matrix4().copy(chest.matrixWorld);
  return (p) => {
    T.copy(chest.matrixWorld).invert().premultiply(pose); q.copy(p).applyMatrix4(T);                                      // deshace lo que se movió el pecho
    const x = q.x / CELL - 0.5, y = q.y / CELL - 0.5, i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, z = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
    if (z.some((k) => k === -Infinity)) return -Infinity;
    return (z[0] * (1 - u) + z[1] * u) * (1 - w) + (z[2] * (1 - u) + z[3] * u) * w - q.z;
  };
}
