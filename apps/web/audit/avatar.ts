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
import { type AslModel, createAvatarController, modelFromScene } from "@/avatar/controller";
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
  ctl.setIdle(false);                              // quieto: sin respiración, parpadeo ni mirada, como el reproductor en pausa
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
  /** el contacto pulgar–dedo del controlador entra en 1/8 s: a 30 cuadros por segundo, como en el reproductor */
  const poner = (p: RigPose, dt = 1 / 30) => { ctl.setSignPose(p); ctl.update(dt); };
  /** pose sostenida, con el contacto ya cerrado (una letra quieta) */
  const sostener = (p: RigPose) => { for (let i = 0; i < 8; i++) poner(p); };
  return { file, root, model, ctl, malla, cuadro, poner, sostener };
}
export type AvatarNode = Awaited<ReturnType<typeof cargarAvatar>>;
