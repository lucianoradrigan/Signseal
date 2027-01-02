import { readFileSync } from "node:fs";
import path from "node:path";
import { applyHandshape, type HandLib, letterPose, type RigPose } from "@signseal/asl-core";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { type AvatarNode, cargarAvatar } from "./avatar";
import { glb, hayPrivados, PUBLICO } from "./catalogo";
import { dedosCruzados, manoEnElCuerpo, manoEspejada, pinzaAbierta } from "./errores";
import { topologia } from "./geometria";
import { Mano, rasgos } from "./rasgos";

/**
 * Los errores conocidos de T05 sobre un avatar de verdad: cada uno hace fallar su rasgo, y la mano correcta lo pasa. Corre con
 * el avatar público, que está en el repo; si están los activos, también con ellos. Las letras son de la biblioteca versionada.
 */
const lib = JSON.parse(readFileSync(path.join(PUBLICO, "../../../tools/avatars/handshapes.json"), "utf8")) as HandLib;
// F con el contacto marcado, como en los clips que se muestran: sin la marca, los avatares activos no cierran la pinza (T02)
const F: RigPose = { ...letterPose(lib, "F"), touch: { right: "index" } };
// B con los dedos rectos y sin abrirse, para no depender de la B que se esté mostrando
const B: RigPose = letterPose(lib, "B");
applyHandshape(B, "right", { fingers: { Index: [0, 0, 0, 0], Middle: [0, 0, 0, 0], Ring: [0, 0, 0, 0], Little: [0, 0, 0, 0] } as never, thumb: [40, 0, 40, 30, 30] });
const casos = [["público", path.join(PUBLICO, "avatars/woman_comic.glb")], ...(hayPrivados() ? [["Woman", glb("woman")], ["Man", glb("man")]] : [])];

describe.each(casos)("errores conocidos en el avatar %s", (_, archivo) => {
  let av: AvatarNode;
  beforeAll(async () => { av = await cargarAvatar(archivo); });
  const fallas = (L: string, [p]: RigPose[]) => { av.sostener(p); return rasgos(L, new Mano(av.cuadro().mano.right, "right", av.malla("right"))).filter((r) => r.ok === false).map((r) => r.id); };
  const nuevas = (L: string, bien: RigPose, mal: RigPose[]) => { const antes = fallas(L, [bien]); return fallas(L, mal).filter((x) => !antes.includes(x)); };

  it("B: índice y medio cruzados", () => { expect(fallas("B", [B])).not.toContain("orden_23"); expect(nuevas("B", B, dedosCruzados([B]))).toContain("orden_23"); });
  it("F: pulgar e índice sin tocarse", () => { expect(fallas("F", [F])).not.toContain("toca_12"); expect(nuevas("F", F, pinzaAbierta([F]))).toContain("toca_12"); });
  it.each(["B", "F"])("%s: mano espejada", (L) => { const p = L === "B" ? B : F; expect(fallas(L, [p])).not.toContain("palma"); expect(nuevas(L, p, manoEspejada([p]))).toContain("palma"); });
  it("la mano metida en el cuerpo se nota, y delante del cuerpo no", () => {
    const quieto = av.model.bones.get("rightUpperArm")!.position.clone(); av.sostener(B); expect(av.enTronco("right")).toBe(0); expect(av.enTronco("left")).toBe(0);
    // el error se planta después de lo que corrige el avatar, que ya saca del cuerpo el brazo (D-I8-71) y la mano (D-I8-72): el brazo entero, 15 cm hacia dentro
    const sola = () => { av.ctl.setForearms(true); av.sostener(manoEnElCuerpo([B])[0]); return av.enTronco("right"); }, corregida = sola();
    av.ctl.setForearms(false); av.sostener(manoEnElCuerpo([B])[0]); const brazo = av.model.bones.get("rightUpperArm")!, en = brazo.getWorldPosition(new THREE.Vector3()); en.z -= 0.15; brazo.position.copy(brazo.parent!.worldToLocal(en)); av.root.updateMatrixWorld(true);
    const dentro = av.enTronco("right"); expect(dentro).toBeGreaterThanOrEqual(0.5); expect(av.enTronco("left")).toBe(0); expect(corregida).toBeLessThan(dentro / 2);
    brazo.position.copy(quieto); av.ctl.setForearms(true);
  });
  it("la malla tiene las dos manos, y ningún peso mal sumado", () => {
    expect(av.malla("left").tris.length).toBeGreaterThan(200); expect(av.malla("right").tris.length).toBeGreaterThan(200);
    expect(topologia(av.root).reduce((s, m) => s + m.pesos_mal, 0)).toBe(0);
  });
});
