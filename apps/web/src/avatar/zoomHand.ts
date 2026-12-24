/**
 * Copia de una mano del avatar para el recuadro "solo la mano" de Spelling y para las vistas del zoom en que el cuerpo taparía la mano.
 *
 * La malla hand_left / hand_right del GLB termina abierta en la muñeca y sus vértices de ese borde siguen al antebrazo:
 * en la vista completa la manga lo tapa, pero sin cuerpo se ve el hueco por dentro y, con la muñeca doblada (I, J, P),
 * el borde se estira en punta. La copia comparte esqueleto y material, pero:
 *  - todo el peso que no es de la mano o los dedos pasa al hueso de la mano (la muñeca queda rígida);
 *  - se corta con un plano recto justo pasando el borde abierto (irregular en algunas mallas) y el corte se tapa.
 * Los GLB públicos no traen esas mallas: la mano se recorta antes de la malla del cuerpo, por los pesos de sus vértices (I8, H8).
 * Se carga con three dinámicamente desde SignPlayer; aquí solo tipos.
 */
import type * as T from "three";

const HAND_RE = /(Hand|Thumb|Index|Middle|Ring|Little)/;

function capAndRigid(THREE: typeof T, src: T.BufferGeometry, bones: T.Bone[], boneInv: T.Matrix4[], bindMatrix: T.Matrix4, side: "left" | "right"): T.BufferGeometry {
  const g = src.clone();
  const pos = g.getAttribute("position") as T.BufferAttribute;
  const si = g.getAttribute("skinIndex") as T.BufferAttribute;
  const sw = g.getAttribute("skinWeight") as T.BufferAttribute;
  const handIdx = bones.findIndex((b) => b.name === `${side}Hand`);
  if (handIdx < 0 || !si || !sw) return g;
  const isHand = bones.map((b) => b.name.startsWith(side) && HAND_RE.test(b.name.slice(side.length)));
  // 1) muñeca rígida
  for (let v = 0; v < pos.count; v++) {
    let moved = 0;
    for (let k = 0; k < 4; k++) {
      const b = si.getComponent(v, k), w = sw.getComponent(v, k);
      if (w > 0 && !isHand[b]) { moved += w; sw.setComponent(v, k, 0); }
    }
    if (moved > 0) {
      let k = [0, 1, 2, 3].find((j) => si.getComponent(v, j) === handIdx && sw.getComponent(v, j) > 0);
      if (k === undefined) k = [0, 1, 2, 3].reduce((a, j) => (sw.getComponent(v, j) < sw.getComponent(v, a) ? j : a), 0);
      if (si.getComponent(v, k) !== handIdx) { si.setComponent(v, k, handIdx); sw.setComponent(v, k, 0); }
      sw.setComponent(v, k, sw.getComponent(v, k) + moved);
    }
  }
  si.needsUpdate = true; sw.needsUpdate = true;
  // 2) corte recto: plano perpendicular al eje muñeca → nudillo del medio (en el espacio de enlace), justo pasando el
  // borde abierto más lejano (el borde de la malla es irregular). Los triángulos que cruzan se parten; luego se tapa.
  const midIdx = bones.findIndex((b) => b.name === `${side}MiddleProximal`);
  if (midIdx < 0) return g;
  const boneAt = (i: number) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(inv[i]).invert());
  const inv = bones.map((_, i) => boneInv[i]);
  const w0 = boneAt(handIdx), m0 = boneAt(midIdx);
  const nrm = m0.clone().sub(w0); const palmLen = nrm.length(); nrm.normalize();
  const bindM = bindMatrix, P = new THREE.Vector3();
  const sd = (v: number) => P.fromBufferAttribute(pos, v).applyMatrix4(bindM).sub(w0).dot(nrm);
  const idx = g.getIndex();
  if (!idx) return g;
  // borde abierto (por posición soldada: las costuras de UV duplican vértices pero no son borde)
  const key = (v: number) => `${pos.getX(v).toFixed(5)},${pos.getY(v).toFixed(5)},${pos.getZ(v).toFixed(5)}`;
  const weld = new Map<string, number>(), rep: number[] = [];
  for (let v = 0; v < pos.count; v++) { const kk = key(v); if (!weld.has(kk)) weld.set(kk, v); rep.push(weld.get(kk)!); }
  const ecount = new Map<string, number>();
  for (let t = 0; t < idx.count; t += 3) for (let e = 0; e < 3; e++) {
    const x = rep[idx.getX(t + e)], y = rep[idx.getX(t + ((e + 1) % 3))]; const ek = x < y ? `${x}_${y}` : `${y}_${x}`;
    ecount.set(ek, (ecount.get(ek) ?? 0) + 1);
  }
  let dMax = -Infinity;
  for (const [ek, n] of ecount) if (n === 1) for (const v of ek.split("_")) dMax = Math.max(dMax, sd(Number(v)));
  if (!isFinite(dMax)) return g;
  // en la articulación de la muñeca o justo pasado el borde si este llega más lejos (sin muñón de antebrazo)
  const off = Math.min(Math.max(dMax + 0.002, 0.004), 0.3 * palmLen);
  const d = Array.from({ length: pos.count }, (_, v) => sd(v) - off);
  // atributos en arreglos planos para poder añadir vértices
  const names = Object.keys(g.attributes);
  const A = names.map((nm) => { const at = g.getAttribute(nm) as T.BufferAttribute; return { nm, at, size: at.itemSize, data: Array.from(at.array as ArrayLike<number>) }; });
  // en los GLB públicos los pesos son enteros normalizados: ahí un peso entero es 255 o 65535, no 1
  const one = sw.normalized ? (sw.array.BYTES_PER_ELEMENT === 1 ? 255 : 65535) : 1;
  let count = pos.count;
  const lerpVert = (i: number, j: number) => {
    const t = d[i] / (d[i] - d[j]);
    for (const a of A) for (let k = 0; k < a.size; k++) {
      const vi = a.data[i * a.size + k], vj = a.data[j * a.size + k];
      a.data.push(a.nm === "skinIndex" ? (k === 0 ? handIdx : 0) : a.nm === "skinWeight" ? (k === 0 ? one : 0) : vi + (vj - vi) * t);
    }
    d.push(0); return count++;
  };
  const cutCache = new Map<string, number>();
  const cut = (i: number, j: number) => { const k = i < j ? `${i}_${j}` : `${j}_${i}`; let v = cutCache.get(k); if (v === undefined) { v = lerpVert(i, j); cutCache.set(k, v); } return v; };
  // cada tramo del corte, en el sentido en que lo recorre la tapa: así todos sus triángulos miran hacia afuera
  const tris: number[] = []; const seg: [number, number][] = [];
  for (let t = 0; t < idx.count; t += 3) {
    const v = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
    const keep = v.map((x) => d[x] >= 0);
    const nk = keep.filter(Boolean).length;
    if (nk === 3) { tris.push(...v); continue; }
    if (nk === 0) continue;
    // rotar para que v[0] sea el vértice "distinto"
    const lone = nk === 1 ? keep.indexOf(true) : keep.indexOf(false);
    const a = v[lone], b = v[(lone + 1) % 3], c = v[(lone + 2) % 3];
    const ab = cut(a, b), ac = cut(a, c);
    if (nk === 1) { tris.push(a, ab, ac); seg.push([ac, ab]); }
    else { tris.push(ab, b, c, ab, c, ac); seg.push([ab, ac]); }
  }
  let capFrom = count;
  // tapa: abanico desde el centro de los puntos de corte (el corte es plano: queda limpio)
  if (seg.length >= 3) {
    const cp: number[] = [...new Set(seg.flat())];
    const center = A.map((a) => { const out = new Array(a.size).fill(0); for (const v of cp) for (let k = 0; k < a.size; k++) out[k] += a.data[v * a.size + k] / cp.length; return out; });
    for (const [ai, a] of A.entries()) for (let k = 0; k < a.size; k++) a.data.push(a.nm === "skinIndex" ? (k === 0 ? handIdx : 0) : a.nm === "skinWeight" ? (k === 0 ? one : 0) : a.nm === "normal" ? 0 : center[ai][k]);
    const c0 = count++;
    // el borde se repite para la tapa, con el color de un solo punto y mirando hacia afuera: con los suyos, la textura se estiraba en rayos y
    // desde detrás de la mano se veía un abanico (T17)
    const rim = new Map(cp.map((v) => { for (const a of A) for (let k = 0; k < a.size; k++) a.data.push(a.data[(/^(uv|color)/.test(a.nm) ? cp[0] : v) * a.size + k]); return [v, count++] as const; }));
    for (const a of A) if (/^(uv|color)/.test(a.nm)) for (let k = 0; k < a.size; k++) a.data[c0 * a.size + k] = a.data[cp[0] * a.size + k];
    for (const [x, y] of seg) tris.push(rim.get(x)!, rim.get(y)!, c0);
    capFrom = c0;
  }
  const out = new THREE.BufferGeometry();
  for (const a of A) out.setAttribute(a.nm, new THREE.BufferAttribute(new (a.at.array.constructor as { new (n: number): T.TypedArray })(a.data.length).map((_, i) => a.data[i]) as T.TypedArray, a.size, a.at.normalized));
  // normal de la tapa: hacia afuera de la mano (en espacio de malla)
  const nAt = out.getAttribute("normal") as T.BufferAttribute | undefined;
  if (nAt) { const nl = nrm.clone().negate().transformDirection(new THREE.Matrix4().copy(bindM).invert()); for (let v = capFrom; v < count; v++) nAt.setXYZ(v, nl.x, nl.y, nl.z); }
  out.setIndex(tris);
  out.computeBoundingSphere();
  return out;
}

/** la parte de una malla que mueven la mano y los dedos (más de la mitad del peso), solo con los vértices que usa; null si no tiene */
function handPart(THREE: typeof T, src: T.BufferGeometry, bones: T.Bone[], side: "left" | "right"): T.BufferGeometry | null {
  const si = src.getAttribute("skinIndex"), sw = src.getAttribute("skinWeight"), idx = src.getIndex();
  if (!si || !sw || !idx) return null;
  const isHand = bones.map((b) => b.name.startsWith(side) && HAND_RE.test(b.name.slice(side.length)));
  const inHand = Array.from({ length: si.count }, (_, v) => [0, 1, 2, 3].reduce((w, k) => w + (isHand[si.getComponent(v, k)] ? sw.getComponent(v, k) : 0), 0) > 0.5);
  const ids: number[] = [], to = new Map<number, number>(), tris: number[] = [];
  for (let t = 0; t < idx.count; t += 3) {
    const v = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
    if (v.every((x) => inHand[x])) for (const x of v) { if (!to.has(x)) { to.set(x, ids.length); ids.push(x); } tris.push(to.get(x)!); }
  }
  if (tris.length < 300) return null;                          // un botón o un reloj no es una mano
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes)) {
    const at = a as T.BufferAttribute, out = new THREE.BufferAttribute(new (at.array.constructor as { new (n: number): T.TypedArray })(ids.length * at.itemSize), at.itemSize, at.normalized);
    ids.forEach((v, i) => { for (let k = 0; k < at.itemSize; k++) out.setComponent(i, k, at.getComponent(v, k)); });
    g.setAttribute(name, out);
  }
  g.setIndex(tris);
  return g;
}

/** Devuelve (y cachea) la copia de esa mano, añadida junto al original e invisible fuera del recuadro. `root`: el avatar entero. */
const cache = new WeakMap<T.Object3D, Partial<Record<"left" | "right", T.SkinnedMesh[]>>>();
export function zoomHandMeshes(THREE: typeof T, root: T.Object3D, side: "left" | "right"): T.SkinnedMesh[] {
  const done = cache.get(root) ?? {}; cache.set(root, done);
  if (done[side]) return done[side];
  const own = root.getObjectByName(`hand_${side}`), srcs: T.SkinnedMesh[] = [], out: T.SkinnedMesh[] = [];
  (own ?? root).traverse((o) => { if ((o as T.SkinnedMesh).isSkinnedMesh && !/_(zoom|outline)$/.test(o.name)) srcs.push(o as T.SkinnedMesh); });
  for (const m of srcs) {
    const part = own ? m.geometry : handPart(THREE, m.geometry, m.skeleton.bones, side);
    if (!part) continue;
    const geo = capAndRigid(THREE, part, m.skeleton.bones, m.skeleton.boneInverses, m.bindMatrix, side);
    const cp = new THREE.SkinnedMesh(geo, m.material);
    cp.name = `${m.name}_${side}_zoom`; cp.frustumCulled = false; cp.visible = false;
    cp.position.copy(m.position); cp.quaternion.copy(m.quaternion); cp.scale.copy(m.scale);
    m.parent?.add(cp);
    cp.bind(m.skeleton, m.bindMatrix);
    out.push(cp);
  }
  done[side] = out;
  return out;
}
