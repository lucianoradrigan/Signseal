/**
 * T09 sobre la piel de los avatares activos: lo que `pnpm audit:spelling` mide en las 20 palabras, aquí en las tres más exigentes a 4 letras
 * por segundo (las que quedan justo en 3 cuadros buenos y una doble), con las dos manos. Se omite si faltan los archivos privados.
 */
import { mirrorPose } from "@signseal/asl-core";
import { beforeAll, describe, expect, it } from "vitest";
import { type AvatarNode, cargarAvatar } from "./avatar";
import { type Catalogo, cargarCatalogo, glb, hayPrivados, letra } from "./catalogo";
import { armar, DOBLE, type Dominante, EN_SITIO, medirPalabra, MIN_BUENOS, recuadro, RITMO, SALTO, sitiosDe } from "./deletreo";
import { ATRAVIESA, atraviesa, Mano, rasgos } from "./rasgos";

describe.skipIf(!hayPrivados()).each([["Woman", "woman"], ["Man", "man"]] as const)("deletreo en %s", (_, q) => {
  let av: AvatarNode, cat: Catalogo;
  beforeAll(async () => { [av, cat] = await Promise.all([cargarAvatar(glb(q)), cargarCatalogo()]); });
  it("los límites son los de D-I8-19", () => expect([MIN_BUENOS, EN_SITIO, SALTO, DOBLE, RITMO]).toEqual([3, 0.25, 0.5, 0.25, 0.05]));
  it.each(["diestra", "zurda"] as Dominante[])("a 4 por segundo, mano %s: cada letra alcanza su forma, la doble se corre y el brazo no salta", (mano) => {
    const sitios = sitiosDe(av, cat, mano);
    for (const w of ["HELLO", "FISH", "SCHOOL"]) {
      const m = medirPalabra(av, armar(cat, w, 4), mano, sitios);
      expect(m.letras.filter((l) => l.buenos < MIN_BUENOS).map((l) => `${w} ${l.letra}: ${l.buenos} (${l.falla})`)).toEqual([]);
      for (const l of m.letras) if (l.doble !== undefined) expect(l.doble).toBeGreaterThanOrEqual(DOBLE);
      expect(Math.max(m.entra, m.sale)).toBeLessThanOrEqual(SALTO); expect(Math.abs(m.real / 4 - 1)).toBeLessThanOrEqual(RITMO);
    }
    for (const v of [1, 0.25]) for (const r of recuadro(av, armar(cat, "HELLO", 4), mano, v)) expect(r.corre).toBeGreaterThanOrEqual(DOBLE);
  });
  // B, C, H y U fallaban solo en la izquierda por cómo se leía el hueco entre los dedos, no por la mano (D-I8-20)
  it.each(["B", "C", "H", "U", "F", "R"])("%s: la mano izquierda cumple los mismos rasgos que la derecha", (L) => {
    const p = letra(cat, L).poses[30], fallas = (lado: "left" | "right") => {
      av.sostener(lado === "left" ? mirrorPose(p) : p); const h = new Mano(av.cuadro().mano[lado], lado, av.malla(lado));
      return [...rasgos(L, h).filter((r) => r.ok === false).map((r) => r.id), ...(atraviesa(h).valor > ATRAVIESA ? ["atraviesa"] : [])];
    };
    expect(fallas("right")).toEqual([]); expect(fallas("left")).toEqual([]);
  });
});
