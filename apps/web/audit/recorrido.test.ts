/** D-I8-72: el recorrido que añaden los avatares de realismo. Necesita los GLB y los clips privados de esta máquina */
import { existsSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { cargarAvatar } from "./avatar";
import { cargarCatalogo, palabra } from "./catalogo";
import { recorrer, serieDe, tramoDe } from "./medir";
import { comparar, serieAvatar } from "./proyeccion";
const GLB = (q: string) => path.resolve(import.meta.dirname, `../public/models/avatar_asl_hombre_${q}.glb`), hay = existsSync(GLB("r2")) && existsSync(GLB("i8"));
const alto = async (glb: string, ajusta: boolean) => {
  const cat = await cargarCatalogo(), a = await palabra(cat, cat.signs.find((s) => s.glosa === "boat")!), av = await cargarAvatar(glb); if (ajusta) av.ctl.fitTravel(a.poses);
  av.sostener(a.poses[0]); const y = a.poses.map((p) => { av.poner(p); return av.model.bones.get("rightHand")!.getWorldPosition(new THREE.Vector3()).y; }).filter((_, t) => a.poses[t].tall?.right?.on); return { rango: Math.max(...y) - Math.min(...y), video: a.poses.find((p) => p.tall?.right?.v)!.tall!.right!.v! };
};
describe.skipIf(!hay)("recorrido vertical (fitTravel)", () => {
  it("con la marca, la mano recorre más, sin pasar del video; sin ella, nada cambia", async () => {
    const [sin, con, hoy, hoyAj] = [await alto(GLB("r2"), false), await alto(GLB("r2"), true), await alto(GLB("i8"), false), await alto(GLB("i8"), true)];
    expect(con.rango).toBeGreaterThan(sin.rango * 1.03); expect(con.rango).toBeLessThan(sin.rango * 1.25); expect(hoyAj.rango).toBeCloseTo(hoy.rango, 6);
  }, 60_000);
  it("la corrección no pasa del límite donde el tronco del video se mueve o casi no falta recorrido (D-I8-73)", async () => {
    const cat = await cargarCatalogo();
    for (const [w, q] of [["increase finger dexterity", "hombre"], ["japan", "mujer"]] as const) {
      const a = await palabra(cat, cat.signs.find((s) => s.glosa === w)!), av = await cargarAvatar(GLB("r2").replace("hombre", q)), amp = () => comparar(serieDe(a, a.ref!).serie, serieAvatar(C), C, tramoDe(a)).medidas.find((m) => m.id === "amplitud")!.valor; const C = recorrer(av, a);
      expect(amp()).toBeLessThanOrEqual(1.21);
    }
  }, 60_000);
});
