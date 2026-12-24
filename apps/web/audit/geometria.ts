/**
 * Las dos herramientas iniciales de I8 (i8/herramientas) dentro del banco: topología de los GLB y distancias entre dedos de cada
 * letra. La topología se lee con el cargador de three de la app, así que no hace falta instalar gltf-transform.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { avatarHandPoints, type ClipFile, decodeClip, fingerCollisions } from "@signseal/asl-core";
import { leerGlb, sha256 } from "./avatar";
import { glb, PUBLICO, QUIENES } from "./catalogo";
import { dist, enPalma, marcoPalma, type P3 } from "./geom";

export interface FilaMalla { malla: string; tris: number; bordes_abiertos: number; contornos: number; no_manifold: number; winding: number; degenerados: number; pesos_mal: number }
/** un borde abierto no siempre es un defecto (cuello bajo la ropa, pelo, pestañas): hay que clasificarlo mirando */
export function topologia(root: THREE.Object3D): FilaMalla[] {
  // un nodo con varios materiales llega como grupo con una malla por material: se juntan, como en el archivo
  const nodos = new Map<THREE.Object3D, THREE.Mesh[]>();
  root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const n = m.parent && (m.parent as THREE.Group).isGroup && m.parent !== root && m.parent.children.every((c) => (c as THREE.Mesh).isMesh) ? m.parent : m; nodos.set(n, [...(nodos.get(n) ?? []), m]); });
  return [...nodos].map(([nodo, mallas]) => {
    const caja = new THREE.Box3(); for (const m of mallas) { m.geometry.computeBoundingBox(); caja.union(m.geometry.boundingBox!); }
    const s = caja.getSize(new THREE.Vector3()), lado = Math.max(s.x, s.y, s.z), soldar = new Map<string, number>(), aristas = new Map<string, [number, number]>();
    let tris = 0, degenerados = 0, pesos_mal = 0;
    for (const { geometry: g } of mallas) {
      const P = g.getAttribute("position"), I = g.getIndex(), W = g.getAttribute("skinWeight"), n = I ? I.count : P.count;
      const id = (i: number) => { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((x) => Math.round((x / lado) * 2e5)).join(); if (!soldar.has(k)) soldar.set(k, soldar.size); return soldar.get(k)!; };
      if (W) for (let i = 0; i < W.count; i++) if (Math.abs([0, 1, 2, 3].reduce((a, k) => a + W.getComponent(i, k), 0) - 1) > 0.02) pesos_mal++;
      for (let t = 0; t < n; t += 3) {
        tris++;
        const v = [0, 1, 2].map((k) => id(I ? I.getX(t + k) : t + k));
        if (new Set(v).size < 3) { degenerados++; continue; }
        for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3], k = a < b ? `${a}_${b}` : `${b}_${a}`, o = aristas.get(k) ?? [0, 0]; o[a < b ? 0 : 1]++; aristas.set(k, o); }
      }
    }
    let bordes_abiertos = 0, no_manifold = 0, winding = 0;
    const padre = new Map<string, string>(), raiz = (x: string): string => { while (padre.get(x) !== x) x = padre.get(x)!; return x; };
    for (const [k, [a, b]] of aristas) {
      if (a + b === 1) { bordes_abiertos++; const uv = k.split("_"); for (const x of uv) if (!padre.has(x)) padre.set(x, x); padre.set(raiz(uv[0]), raiz(uv[1])); }
      else if (a + b > 2) no_manifold++; else if (a !== 1) winding++;
    }
    return { malla: nodo.name, tris, bordes_abiertos, contornos: new Set([...padre.keys()].map(raiz)).size, no_manifold, winding, degenerados, pesos_mal };
  });
}

/**
 * Distancias entre yemas de las letras quietas, en largos de palma y sobre el esqueleto del contrato (hueso con hueso: dos yemas
 * que se tocan dan ~0,16). Los rasgos de S1 miden la piel del GLB; esto sirve para comparar los clips sin pasar por un avatar.
 */
export function distancias(clips: ClipFile["clips"]) {
  return [..."ABCDEFGHIKLMNOPQRSTUVWXY"].filter((L) => clips[`letter_${L}`]).map((L) => {
    const ps = decodeClip(clips[`letter_${L}`]), H = avatarHandPoints(ps[Math.floor(ps.length / 2)], "right") as P3[], m = marcoPalma(H, "right");
    const r = (x: number) => Math.round(x * 100) / 100, d = (a: number, b: number) => r(dist(H[a], H[b]) / m.L), lat = (i: number) => r(enPalma(m, H[i])[0]);
    return { letra: L, pulgar_indice: d(4, 8), pulgar_medio: d(4, 12), pulgar_anular: d(4, 16), pulgar_menique: d(4, 20), indice_medio: d(8, 12), medio_anular: d(12, 16),
      lat_indice: lat(8), lat_medio: lat(12), cruzados: d(8, 0) > 1.5 && d(12, 0) > 1.5 ? lat(8) < lat(12) - 0.02 : null, colisiones: fingerCollisions(H).length };
  });
}
export async function geometria() {
  const mallas = await Promise.all(QUIENES.map(async (q) => ({ archivo: path.basename(glb(q)), sha256: sha256(glb(q)), mallas: topologia(await leerGlb(glb(q))) })));
  const letras = ["avatars/private/i8/letras/clips_i8.json", "avatars/private/letras/clips.json", "avatars/clips.json"].filter((f) => existsSync(path.join(PUBLICO, f))).map((f) => ({ archivo: f, sha256: sha256(path.join(PUBLICO, f)), letras: distancias((JSON.parse(readFileSync(path.join(PUBLICO, f), "utf8")) as ClipFile).clips) }));
  return { mallas, letras };
}
