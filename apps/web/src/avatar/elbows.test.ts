import { existsSync } from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { cargarAvatar } from "../../audit/avatar";
import { cargarCatalogo, palabra } from "../../audit/catalogo";
import { ASL_REALISM } from "../lib/playerPoses";

/** El codo dobla hacia su frente y el antebrazo se tuerce a lo largo (D-I8-75). Con los avatares y los clips privados; sin ellos se omite. */
const PUB = path.resolve(__dirname, "../../public"), hay = existsSync(path.join(PUB, ASL_REALISM.man)) && existsSync(path.join(PUB, "avatars/private/i8/activos.json"));
const DEG = Math.PI / 180;
describe.skipIf(!hay)("codo de los avatares de realismo", () => {
  it.each(["woman", "man"] as const)("WHO, %s: dobla en su plano, lleva la mitad del doblez y los huesos de siempre no cambian", async (q) => {
    const cat = await cargarCatalogo(), av = await cargarAvatar(path.join(PUB, ASL_REALISM[q])), a = await palabra(cat, cat.signs.find((s) => s.glosa === "who")!);
    const W = (n: string) => (av.root.getObjectByName(n) as THREE.Object3D).getWorldQuaternion(new THREE.Quaternion()), P = (n: string) => av.root.getObjectByName(n)!.getWorldPosition(new THREE.Vector3());
    const reposo = av.root.getObjectByName("rightUpperArm")!; reposo.updateMatrixWorld(true);
    // el frente de la malla, visto desde el hueso del brazo en la pose de enlace
    let frente = new THREE.Vector3(); av.root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && m.name === "body") frente = new THREE.Vector3(0, 0, 1).transformDirection(m.skeleton.boneInverses[m.skeleton.bones.findIndex((b) => b.name === "rightUpperArm")]); });
    expect(frente.length()).toBeCloseTo(1, 3);
    for (const p of a.poses) {
      av.poner(p); av.root.updateMatrixWorld(true);
      const S = P("rightUpperArm"), E = P("rightLowerArm"), H = P("rightHand"), eje = E.clone().sub(S).normalize(), d = H.clone().sub(E).normalize(), doblez = eje.angleTo(d);
      // el apoyo del antebrazo apunta adonde el antebrazo, y el del codo va a medio camino
      const largo = new THREE.Vector3(0, 1, 0); expect(largo.clone().applyQuaternion(W("rightLowerArmRoll")).angleTo(d)).toBeLessThan(0.5 * DEG);
      expect(largo.clone().applyQuaternion(W("rightElbow")).angleTo(eje)).toBeCloseTo(doblez / 2, 1); expect(largo.clone().applyQuaternion(W("rightUpperArmRoll")).angleTo(eje)).toBeLessThan(0.5 * DEG);
      if (doblez < 70 * DEG) continue;
      const fuera = d.clone().addScaledVector(eje, -d.dot(eje)).normalize(); expect(frente.clone().applyQuaternion(W("rightUpperArmRoll")).addScaledVector(eje, -frente.clone().applyQuaternion(W("rightUpperArmRoll")).dot(eje)).normalize().angleTo(fuera)).toBeLessThan(2 * DEG);
    }
  }, 60_000);
});
