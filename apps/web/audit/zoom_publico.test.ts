import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { handReader } from "@/avatar/handCamera";
import { zoomHandMeshes } from "@/avatar/zoomHand";
import { leerGlb } from "./avatar";

/** H8 (I8, T17): los GLB públicos no traen la mano como malla propia; el zoom la recorta de la del cuerpo. */
describe.each(["woman_comic", "man_comic"])("%s", (f) => {
  it("da una mano sola, entera y tapada en la muñeca", async () => {
    const root = await leerGlb(path.join(import.meta.dirname, `../public/avatars/${f}.glb`)); root.updateMatrixWorld(true);
    expect(root.getObjectByName("hand_right"), "este GLB no trae la mano aparte").toBeUndefined();
    for (const side of ["left", "right"] as const) {
      const ms = zoomHandMeshes(THREE, root, side); root.updateMatrixWorld(true);
      const h = handReader(root)(side)!, palma = h.pts[0].distanceTo(h.pts[9]), v = new THREE.Vector3();
      expect(ms).toHaveLength(1); expect(ms[0].visible).toBe(false); expect(zoomHandMeshes(THREE, root, side)).toBe(ms);
      const pos = ms[0].geometry.getAttribute("position"), idx = ms[0].geometry.getIndex()!; let lejos = 0;
      for (let i = 0; i < idx.count; i++) lejos = Math.max(lejos, ms[0].getVertexPosition(idx.getX(i), v).applyMatrix4(ms[0].matrixWorld).distanceTo(h.pts[0]));
      expect(lejos / palma, "nada del brazo ni del cuerpo").toBeLessThan(2.6);
      for (const n of [4, 8, 12, 16, 20]) { let d = Infinity; for (let i = 0; i < idx.count; i++) d = Math.min(d, ms[0].getVertexPosition(idx.getX(i), v).applyMatrix4(ms[0].matrixWorld).distanceTo(h.pts[n])); expect(d, `la yema ${n} está`).toBeLessThan(0.012); }
      // sin borde abierto: cada arista (soldada por posición) la comparten dos triángulos
      const k = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`, n = new Map<string, number>();
      for (let t = 0; t < idx.count; t += 3) for (let e = 0; e < 3; e++) { const a = k(idx.getX(t + e)), b = k(idx.getX(t + ((e + 1) % 3))); if (a !== b) { const q = a < b ? `${a}|${b}` : `${b}|${a}`; n.set(q, (n.get(q) ?? 0) + 1); } }
      expect([...n.values()].filter((x) => x === 1).length, "aristas sueltas").toBe(0);
      // y con el mismo sentido: la tapa no deja triángulos del revés (cada arista se recorre una vez en cada dirección)
      const d = new Map<string, number>(); for (let t = 0; t < idx.count; t += 3) for (let e = 0; e < 3; e++) { const a = k(idx.getX(t + e)), b = k(idx.getX(t + ((e + 1) % 3))); if (a !== b) d.set(`${a}|${b}`, (d.get(`${a}|${b}`) ?? 0) + 1); }
      expect([...d.values()].filter((x) => x > 1).length, "aristas recorridas dos veces en el mismo sentido").toBe(0);
    }
  });
});
