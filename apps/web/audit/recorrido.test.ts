/** D-I8-72: el recorrido que añaden los avatares de realismo. Necesita los GLB y los clips privados de esta máquina */
import { existsSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { cargarAvatar } from "./avatar";
import { cargarCatalogo, palabra } from "./catalogo";
const GLB = (q: string) => path.resolve(import.meta.dirname, `../public/models/avatar_asl_hombre_${q}.glb`), hay = existsSync(GLB("r1")) && existsSync(GLB("i8"));
const alto = async (glb: string, ajusta: boolean) => {
  const cat = await cargarCatalogo(), a = await palabra(cat, cat.signs.find((s) => s.glosa === "boat")!), av = await cargarAvatar(glb); if (ajusta) av.ctl.fitTravel(a.poses);
  av.sostener(a.poses[0]); const y = a.poses.map((p) => { av.poner(p); return av.model.bones.get("rightHand")!.getWorldPosition(new THREE.Vector3()).y; }).filter((_, t) => a.poses[t].tall?.right?.on); return { rango: Math.max(...y) - Math.min(...y), video: a.poses.find((p) => p.tall?.right?.v)!.tall!.right!.v! };
};
describe.skipIf(!hay)("recorrido vertical (fitTravel)", () => {
  it("con la marca, la mano recorre más, sin pasar del video; sin ella, nada cambia", async () => {
    const [sin, con, hoy, hoyAj] = [await alto(GLB("r1"), false), await alto(GLB("r1"), true), await alto(GLB("i8"), false), await alto(GLB("i8"), true)];
    expect(con.rango).toBeGreaterThan(sin.rango * 1.03); expect(con.rango).toBeLessThan(sin.rango * 1.25); expect(hoyAj.rango).toBeCloseTo(hoy.rango, 6);
  }, 60_000);
});
