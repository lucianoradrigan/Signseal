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
export const trunkFront = (root: THREE.Object3D, chest: THREE.Object3D) => frontMap(root, chest, 0.015, (b) => TRUNK.test(b.name));
function frontMap(root: THREE.Object3D, chest: THREE.Object3D, CELL: number, part: (b: THREE.Object3D) => boolean, minY = -Infinity): (p: THREE.Vector3) => number {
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
  // lo más adelantado de la celda y sus vecinas: suaviza los pliegues de la ropa
  const at = (i: number, j: number) => { let z = -Infinity; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) z = Math.max(z, raw.get(key(i + a, j + b)) ?? -Infinity); return z; };
  const T = new THREE.Matrix4(), q = new THREE.Vector3(), pose = new THREE.Matrix4().copy(chest.matrixWorld);
  return (p) => {
    T.copy(chest.matrixWorld).invert().premultiply(pose); q.copy(p).applyMatrix4(T);                                      // deshace lo que se movió el pecho
    const x = q.x / CELL - 0.5, y = q.y / CELL - 0.5, i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, z = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
    if (z.some((k) => k === -Infinity)) return -Infinity;
    return (z[0] * (1 - u) + z[1] * u) * (1 - w) + (z[2] * (1 - u) + z[3] * u) * w - q.z;
  };
}
