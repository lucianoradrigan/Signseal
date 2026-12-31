/**
 * El avatar activo dentro de Node: carga el GLB (sin texturas), lo mueve con el controlador de la app y devuelve los
 * puntos que se verían en pantalla. No usa la cinemática del contrato: mide después del retarget, del alcance y del
 * contacto pulgar–dedo, que es donde una letra puede salir mal aunque sus ángulos estén bien (T02).
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { RigPose } from "@signseal/asl-core";
import { type AslModel, createAvatarController, modelFromScene, REALISM } from "@/avatar/controller";
import type { BaseHandPlan } from "@/avatar/baseHand";
import type { Lado, Malla, P3, Tri } from "./geom";

export const sha256 = (f: string) => createHash("sha256").update(readFileSync(f)).digest("hex");

export async function leerGlb(file: string): Promise<THREE.Group> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: "sin-texturas", loadTexture: () => Promise.resolve(new THREE.Texture()) }) as never);   // en Node no hay imágenes
  const b = readFileSync(file);
  const gltf = await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  return gltf.scene;
}

/** SIGNSEAL_REAL='{"travel":0.5}': prueba otros valores de D-I8-72 sin cambiar los de la app */
if (process.env.SIGNSEAL_REAL) Object.assign(REALISM, JSON.parse(process.env.SIGNSEAL_REAL));

const DEDOS = ["Thumb", "Index", "Middle", "Ring", "Little"] as const;
const SEG = { Thumb: ["Metacarpal", "Proximal", "Distal"], otros: ["Proximal", "Intermediate", "Distal"] };
const segs = (d: string) => (d === "Thumb" ? SEG.Thumb : SEG.otros);

/** parte de la mano a la que pertenece un hueso: dedo 0 = palma, 1–5 = pulgar…meñique; falange 1–3 */
function parteDe(hueso: string, lado: Lado): { dedo: number; falange: number } | null {
  if (!hueso.startsWith(lado)) return null;
  const n = hueso.slice(lado.length);
  if (n === "Hand" || /^(Index|Ring|Little|Middle)Metacarpal$/.test(n)) return { dedo: 0, falange: 0 };
  const d = DEDOS.findIndex((x) => n.startsWith(x));
  return d < 0 ? null : { dedo: d + 1, falange: segs(DEDOS[d]).indexOf(n.slice(DEDOS[d].length)) + 1 };
}

interface PielMano { mesh: THREE.SkinnedMesh; ids: number[]; parte: Uint8Array; tris: Tri[] }

/** puntos de un cuadro, en metros y en el espacio del avatar (X hacia su izquierda, Y arriba, Z hacia quien mira) */
export interface Cuadro {
  mano: Record<Lado, P3[]>;                       // 21 puntos, en el orden de MediaPipe
  brazo: Record<Lado, { hombro: P3; codo: P3 }>;
  nariz: P3;
}

export async function cargarAvatar(file: string) {
  const root = await leerGlb(file);
  const model: AslModel = modelFromScene(root);
  if (model.missingBones.some((b) => /Hand|Arm|Thumb|Index|Middle|Ring|Little/.test(b))) throw new Error(`${file}: faltan huesos de brazos o manos (${model.missingBones.join(", ")})`);
  const ctl = createAvatarController(model, { log: () => {}, random: () => 0.5 });
  if (process.env.SIGNSEAL_ANTEBRAZOS === "no") ctl.setForearms(false);   // D-I8-71: mide como antes del arreglo
  ctl.setIdle(false);                              // quieto: sin respiración, parpadeo ni mirada, como el reproductor en pausa
  for (let i = 0; i < 15; i++) ctl.update(1 / 30);  // la respiración tarda 0,4 s en apagarse: sin esto cambia la primera medición
  root.updateMatrixWorld(true);
  const H = (n: string) => model.bones.get(n)!;

  // triángulos de piel de cada mano (malla propia hand_* en los activos; parte del cuerpo en los públicos)
  const piel = Object.fromEntries((["left", "right"] as Lado[]).map((lado) => {
    const out: PielMano[] = [];
    root.traverse((o) => {
      const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
      const si = m.geometry.getAttribute("skinIndex"), sw = m.geometry.getAttribute("skinWeight"), idx = m.geometry.getIndex();
      if (!si || !sw || !idx) return;
      const partes = m.skeleton.bones.map((b) => parteDe(b.name, lado)), cod = new Int16Array(si.count).fill(-1);
      for (let v = 0; v < si.count; v++) {
        let mejor = -1, w = 0;
        for (let k = 0; k < 4; k++) if (sw.getComponent(v, k) > w) { w = sw.getComponent(v, k); mejor = si.getComponent(v, k); }
        const p = mejor >= 0 ? partes[mejor] : null;
        if (p) cod[v] = p.dedo * 4 + p.falange;
      }
      const nuevo = new Map<number, number>(), ids: number[] = [], tris: Tri[] = [];
      const id = (v: number) => { let k = nuevo.get(v); if (k === undefined) { k = ids.length; nuevo.set(v, k); ids.push(v); } return k; };
      for (let t = 0; t < idx.count; t += 3) {
        const v = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
        if (v.every((x) => cod[x] >= 0)) tris.push([id(v[0]), id(v[1]), id(v[2])]);
      }
      if (tris.length > 200) out.push({ mesh: m, ids, parte: Uint8Array.from(ids, (v) => cod[v]), tris });
    });
    return [lado, out];
  })) as Record<Lado, PielMano[]>;

  const v = new THREE.Vector3();
  const malla = (lado: Lado): Malla => {
    const pos: P3[] = [], parte: number[] = [], tris: Tri[] = [];
    for (const p of piel[lado]) {
      const o = pos.length;
      p.mesh.skeleton.update();
      p.ids.forEach((i, k) => { p.mesh.getVertexPosition(i, v).applyMatrix4(p.mesh.matrixWorld); pos.push([v.x, v.y, v.z]); parte.push(p.parte[k]); });
      for (const t of p.tris) tris.push([t[0] + o, t[1] + o, t[2] + o]);
    }
    return { pos, parte, tris };
  };

  // largo de las aristas de la piel en reposo, para ver qué triángulos se estiran al mover la mano
  const aristas = (M: Malla) => M.tris.map((t) => Math.max(...[0, 1, 2].map((k) => { const a = M.pos[t[k]], b = M.pos[t[(k + 1) % 3]]; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); })));
  const reposo = { left: aristas(malla("left")), right: aristas(malla("right")) };
  /** triángulos con una arista más de tres veces mayor que en reposo y de más de 8 mm: la piel se rasga o hace picos */
  const estirados = (lado: Lado) => aristas(malla(lado)).filter((x, i) => x > 0.008 && x > 3 * reposo[lado][i]).length;

  // yema de cada dedo: sobre el eje de la última falange, donde termina la piel (los GLB no traen hueso de punta)
  const yema = new Map<string, THREE.Vector3>();
  for (const lado of ["left", "right"] as Lado[]) {
    const M = malla(lado);
    DEDOS.forEach((d, k) => {
      const b = H(`${lado}${d}Distal`), a = H(`${lado}${d}${segs(d)[1]}`);
      const pb = b.getWorldPosition(new THREE.Vector3()), dir = pb.clone().sub(a.getWorldPosition(new THREE.Vector3())).normalize();
      const largo = M.pos.filter((_, i) => M.parte[i] === (k + 1) * 4 + 3).map((p) => (p[0] - pb.x) * dir.x + (p[1] - pb.y) * dir.y + (p[2] - pb.z) * dir.z).sort((x, y) => x - y);
      if (!largo.length) throw new Error(`${file}: sin piel en ${lado}${d}Distal`);
      yema.set(`${lado}${d}`, b.worldToLocal(pb.clone().addScaledVector(dir, largo[Math.floor(largo.length * 0.98)] * 0.93)));
    });
  }
  const p3 = (q: THREE.Vector3): P3 => [q.x, q.y, q.z];
  const donde = (n: string) => p3(H(n).getWorldPosition(v));
  const narizLocal = ctl.reach.nose ? H("head").worldToLocal(ctl.reach.nose.clone()) : new THREE.Vector3(0, 0.03, 0.1);
  const cuadro = (): Cuadro => {
    const mano = (lado: Lado): P3[] => [donde(`${lado}Hand`), ...DEDOS.flatMap((d) => [...segs(d).map((s) => donde(`${lado}${d}${s}`)), p3(H(`${lado}${d}Distal`).localToWorld(v.copy(yema.get(`${lado}${d}`)!)))])];
    const brazo = (lado: Lado) => ({ hombro: donde(`${lado}UpperArm`), codo: donde(`${lado}LowerArm`) });
    return { mano: { left: mano("left"), right: mano("right") }, brazo: { left: brazo("left"), right: brazo("right") }, nariz: p3(H("head").localToWorld(v.copy(narizLocal))) };
  };
  // cabeza (piel, pelo y cara) como nube quieta respecto a su hueso, en celdas de 2 cm: para medir a qué distancia pasa la mano
  const hueso = H("head"), inv0 = hueso.matrixWorld.clone().invert(), CELDA = 0.02, celdas = new Map<number, THREE.Vector3[]>(), caja = new THREE.Box3(), cuello = H("neck"), sumaMenton = new Map<number, THREE.Vector3[]>(), yMenton = narizLocal.clone().applyMatrix4(hueso.matrixWorld).y + (ctl.reach.face?.chin ?? 0) - 0.005;
  const clave = (x: number, y: number, z: number) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512, c3 = (q: THREE.Vector3) => [q.x, q.y, q.z].map((k) => Math.floor(k / CELDA));
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
    const si = m.geometry.getAttribute("skinIndex"), sw = m.geometry.getAttribute("skinWeight"); if (!si || !sw) return;
    const deCabeza = m.skeleton.bones.map((b) => { for (let q: THREE.Object3D | null = b; q; q = q.parent) if (q === hueso) return true; return false; });
    for (let i = 0; i < si.count; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (deCabeza[si.getComponent(i, k)]) w += sw.getComponent(i, k);
      if (w < 0.6) {   // el mentón de Woman pesa hacia el cuello (D-I8-51): cuenta en `yemasACabeza`, no en `aCabeza`
        let c = w; for (let k = 0; k < 4; k++) if (m.skeleton.bones[si.getComponent(i, k)] === cuello) c += sw.getComponent(i, k);
        if (c >= 0.6) { const q = m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld), k = clave(...(c3(q) as P3)); if (q.y >= yMenton) (sumaMenton.get(k) ?? sumaMenton.set(k, []).get(k)!).push(q); }
        continue;
      }
      const q = m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld), k = clave(...(c3(q) as P3));
      (celdas.get(k) ?? celdas.set(k, []).get(k)!).push(q); caja.expandByPoint(q);
    }
  });
  caja.expandByScalar(2 * CELDA);
  /** distancia (m) de la piel de una mano a la cabeza; Infinity si pasa a más de 4 cm */
  const aCabeza = (lado: Lado): number => {
    const T = hueso.matrixWorld.clone().multiply(inv0).invert();      // deshace el movimiento de la cabeza desde el reposo
    let d = Infinity;
    malla(lado).pos.forEach((p, i) => {
      if (i % 3) return;
      const q = v.set(...p).applyMatrix4(T); if (!caja.containsPoint(q)) return;
      const [a, b, c] = c3(q);
      for (let x = a - 2; x <= a + 2; x++) for (let y = b - 2; y <= b + 2; y++) for (let z = c - 2; z <= c + 2; z++) for (const u of celdas.get(clave(x, y, z)) ?? []) d = Math.min(d, u.distanceTo(q));
    });
    return d;
  };
  /** lo mismo, solo con las últimas falanges de `dedos` (1–5) y contando el mentón (D-I8-58). `lejos`: metros que se apartan del centro de la cabeza, para el error a propósito */
  const centroCabeza = caja.getCenter(new THREE.Vector3());
  const yemasACabeza = (lado: Lado, dedos: number[], lejos = 0): number => {
    const T = hueso.matrixWorld.clone().multiply(inv0).invert(), M = malla(lado); let d = Infinity;
    M.pos.forEach((p, i) => {
      if (M.parte[i] % 4 !== 3 || !dedos.includes((M.parte[i] - 3) / 4)) return;
      const q = v.set(...p).applyMatrix4(T); if (lejos) q.addScaledVector(q.clone().sub(centroCabeza).normalize(), lejos); if (!caja.containsPoint(q)) return;
      const [a, b, c] = c3(q);
      for (let x = a - 2; x <= a + 2; x++) for (let y = b - 2; y <= b + 2; y++) for (let z = c - 2; z <= c + 2; z++) for (const mapa of [celdas, sumaMenton]) for (const u of mapa.get(clave(x, y, z)) ?? []) d = Math.min(d, u.distanceTo(q));
    });
    return d;
  };
  // frente del tronco (piel y ropa, sin brazos ni cabeza) como mapa de profundidad quieto respecto al pecho, en celdas de 1 cm
  const pecho = H("chest") ?? H("spine"), invP = pecho.matrixWorld.clone().invert(), PASO = 0.01, frente = new Map<number, number>(), cl = (x: number, y: number) => (Math.floor(x / PASO) + 4096) * 8192 + Math.floor(y / PASO) + 4096;
  const llenar = (frente: Map<number, number>, huesos: RegExp) => root.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
    const si = m.geometry.getAttribute("skinIndex"), sw = m.geometry.getAttribute("skinWeight"), idx = m.geometry.getIndex(); if (!si || !sw || !idx) return;
    const tronco = m.skeleton.bones.map((b) => huesos.test(b.name));
    const P: (THREE.Vector3 | null)[] = Array.from({ length: si.count }, (_, i) => { let w = 0; for (let k = 0; k < 4; k++) if (tronco[si.getComponent(i, k)]) w += sw.getComponent(i, k); return w < 0.7 ? null : m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(m.matrixWorld); });
    for (let t = 0; t < idx.count; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => P[idx.getX(t + k)]); if (!a || !b || !c) continue;
      const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (PASO / 2)));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, w = j / n, q = v.set(0, 0, 0).addScaledVector(a, u).addScaledVector(b, w).addScaledVector(c, 1 - u - w), k = cl(q.x, q.y); if (q.z > (frente.get(k) ?? -Infinity)) frente.set(k, q.z); }
    }
  });
  llenar(frente, /^(hips|spine|chest|upperChest)$/i);
  const detras = (lado: Lado, mapa: Map<number, number>): number => {
    const T = pecho.matrixWorld.clone().multiply(invP).invert(), q = new THREE.Vector3(); let n = 0;
    for (const p of cuadro().mano[lado]) { q.set(...p).applyMatrix4(T); const z = mapa.get(cl(q.x, q.y)); if (z !== undefined && q.z < z - 0.01) n++; }
    return n / 21;
  };
  /** fracción de los 21 puntos de una mano que quedan 1 cm o más por detrás del frente del tronco: la mano se mete en el cuerpo */
  const enTronco = (lado: Lado): number => detras(lado, frente);
  // el de arriba mide para U2 y está congelado (D-I8-13), pero tiene huecos donde la ropa pesa hacia los hombros; este los llena y solo lo usa la regla de los lotes (D-I8-32)
  const frenteAmplio = new Map<number, number>(); llenar(frenteAmplio, /^(hips|spine|chest|upperChest|neck|(left|right)Shoulder)$/i);
  const hundida = (lado: Lado): number => detras(lado, frenteAmplio);
  /** distancia (m) de la piel de una mano al frente del tronco y del cuello; 0 si lo toca o se mete, Infinity si pasa a más de 4 cm (D-I8-53) */
  const aTronco = (lado: Lado): number => {
    const T = pecho.matrixWorld.clone().multiply(invP).invert(), q = new THREE.Vector3(); let d = Infinity;
    malla(lado).pos.forEach((p, i) => {
      if (i % 3 || d === 0) return;
      q.set(...p).applyMatrix4(T); const z = frenteAmplio.get(cl(q.x, q.y)); if (z !== undefined && q.z <= z) { d = 0; return; }
      for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) { const f = frenteAmplio.get(cl(q.x + x * PASO, q.y + y * PASO)); if (f !== undefined && q.z - f < 0.04) d = Math.min(d, Math.hypot(x * PASO, y * PASO, q.z - f)); }
    });
    return d <= 0.04 ? d : Infinity;
  };
  /** el contacto pulgar–dedo del controlador entra en 1/8 s: a 30 cuadros por segundo, como en el reproductor */
  const poner = (p: RigPose, dt = 1 / 30) => { ctl.setSignPose(p); ctl.update(dt); };
  /** pose sostenida, con el contacto ya cerrado (una letra quieta) */
  const sostener = (p: RigPose) => { for (let i = 0; i < 8; i++) poner(p); };
  const base = (b: BaseHandPlan | null) => { ctl.setBaseHand(b && { side: "left", at: b.at, shift: b.shift, palm: b.palm, shape: b.shape, dom: b.dom }); if (!b) for (let i = 0; i < 12; i++) ctl.update(1 / 30); };   // al soltarla vuelve en 0,25 s
  return { file, root, model, ctl, malla, estirados, cuadro, aCabeza, yemasACabeza, aTronco, enTronco, hundida, base, poner, sostener };
}
export type AvatarNode = Awaited<ReturnType<typeof cargarAvatar>>;
