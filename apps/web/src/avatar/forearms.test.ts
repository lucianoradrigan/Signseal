import { existsSync } from "node:fs";
import path from "node:path";
import { BONE_INDEX as BI, fk } from "@signseal/asl-core";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { cargarAvatar } from "../../audit/avatar";
import { cargarCatalogo, palabra } from "../../audit/catalogo";
import { trunkFront } from "./trunk";

/** El antebrazo no desaparece dentro del cuerpo (D-I8-70). Con los avatares y los clips privados; sin ellos se omite. */
const T16 = { woman: "models/avatar_asl_mujer_i8.glb", man: "models/avatar_asl_hombre_i8.glb" };   // los de después llevan el plan de brazos
const PUB = path.resolve(__dirname, "../../public"), hay = existsSync(path.join(PUB, T16.man)) && existsSync(path.join(PUB, "avatars/private/i8/activos.json"));
describe.skipIf(!hay)("antebrazos delante de la ropa", () => {
  it.each(["woman", "man"] as const)("SON y CANOEING, %s: tapado sin el arreglo, a la vista con él, y la mano avanza menos de 15 cm", async (q) => {
    const cat = await cargarCatalogo(), av = await cargarAvatar(path.join(PUB, T16[q])), w = (b: string) => av.model.bones.get(b)!.getWorldPosition(new THREE.Vector3()), front = trunkFront(av.root, av.model.bones.get("chest")!), R = av.ctl.forearmSize;
    expect(R.left).toBeGreaterThan(0.03); expect(R.left).toBeLessThan(0.07);
    for (const g of ["son", "canoeing"]) {
      const a = await palabra(cat, cat.signs.find((s) => s.glosa === g)!), hondo = [0, 0], W: THREE.Vector3[][] = [[], []];
      for (const on of [0, 1]) {
        av.ctl.setForearms(!!on); for (let k = 0; k < 6; k++) av.poner(a.poses[0]);
        for (const p of a.poses) { av.poner(p); const f = fk(p); for (const s of ["left", "right"] as const) { const E = w(`${s}LowerArm`), H = w(`${s}Hand`); W[on].push(H); if (f.pos[BI[`${s}Hand`]][1] < f.pos[BI.hips][1] + 0.11) continue; for (let u = 0.3; u <= 1; u += 0.1) hondo[on] = Math.max(hondo[on], front(E.clone().lerp(H, u)) - R[s] * (1.05 - 0.35 * u)); } }
      }
      expect(hondo[0], `${g} sin`).toBeGreaterThan(0.02); expect(hondo[1], `${g} con`).toBeLessThan(0.01);
      expect(Math.max(...W[0].map((p, i) => p.distanceTo(W[1][i])))).toBeLessThan(0.15);
    }
  }, 60_000);
});
