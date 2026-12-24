import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { type ClipData, type ClipFile, decodeClip } from "@signseal/asl-core";
import { beforeAll, describe, expect, it } from "vitest";
import { type AvatarNode, cargarAvatar } from "./avatar";
import { glb, hayPrivados, PUBLICO } from "./catalogo";
import { FORMAS, clipsI8, leerTrazos } from "./generar_i8";
import { ATRAVIESA, atraviesa, Mano, rasgos, rasgosGirados } from "./rasgos";

/**
 * T07 y T08, una prueba por letra sobre la piel de los avatares activos: la versión nueva cumple §6 de frente y a ± 40° sin que un dedo
 * atraviese otro, y la que se veía antes no (A y L ya cumplían; la Y solo fallaba contra el video, que aquí no se mide). Necesita los archivos
 * privados; sin ellos se omite, y la forma se prueba en packages/asl-core/test/lettersI8.test.ts.
 */
const PRIV = path.join(PUBLICO, "avatars/private"), leer = <T,>(f: string) => JSON.parse(readFileSync(path.join(PRIV, f), "utf8")) as T;
const hay = hayPrivados() && ["i8/letras/clips_i8.json", "i8/letras/trazo_J.json", "i8/letras/trazo_Z.json"].every((f) => existsSync(path.join(PRIV, f)));
const LETRAS = [..."ABDEFGHIJKLMNOPQRSTUVWXYZ"], YA_CUMPLIAN = "ALY";

describe.skipIf(!hay).each([["Woman", "woman"], ["Man", "man"]] as const)("letras nuevas en %s", (_, q) => {
  let av: AvatarNode, nuevas: ClipFile["clips"], antes: ClipFile["clips"];
  beforeAll(async () => { av = await cargarAvatar(glb(q)); nuevas = leer<ClipFile>("i8/letras/clips_i8.json").clips; antes = leer<ClipFile>("letras/clips.json").clips; });
  const fallas = (L: string, c: ClipData) => {
    av.sostener(decodeClip(c)[0]);                                                // J y Z: al empezar; su trazo lo mide el banco contra el video
    const h = new Mano(av.cuadro().mano.right, "right", av.malla("right")), a = atraviesa(h);
    return [...[...rasgos(L, h), ...rasgosGirados(L, h)].filter((r) => r.ok === false).map((r) => r.id), ...(a.valor > ATRAVIESA ? [`atraviesa: ${a.quien}`] : [])];
  };
  it.each(LETRAS)("%s: la nueva cumple y la de antes no", (L) => { expect(fallas(L, nuevas[`letter_${L}`])).toEqual([]); if (!YA_CUMPLIAN.includes(L)) expect(fallas(L, antes[`letter_${L}`])).not.toEqual([]); });
  /** lo que hace la mano en el trazo, en largos de palma; la comparación con el video, punto por punto, es `trazo` en el banco */
  const recorrido = (c: ClipData) => {
    const P = decodeClip(c).map((p, i) => { if (i) av.poner(p); else av.sostener(p); const H = av.cuadro().mano.right; return { m: new Mano(H, "right", av.malla("right")).m, y: H[20] }; });
    const L = P[0].m.L, a = P[0], b = P[P.length - 1], y = P.map((p) => p.y[1]), x = P.map((p) => p.y[0]);
    return { palma: [a.m.n[2], b.m.n[2]], baja: (a.y[1] - Math.min(...y)) / L, sube: (b.y[1] - Math.min(...y)) / L, /** desde lo más a la derecha de quien seña hasta el final */ gancho: (b.y[0] - Math.min(...x)) / L };
  };
  it("J: la palma pasa de mirar al frente a mirar hacia el cuerpo, y la yema del meñique baja, engancha y vuelve a subir", () => {
    const r = recorrido(nuevas.letter_J), v = recorrido(antes.letter_J);
    expect(r.palma[0]).toBeGreaterThan(0.7); expect(r.palma[1]).toBeLessThan(-0.3);
    expect(r.baja).toBeGreaterThan(0.6); expect(r.sube).toBeGreaterThan(0.3); expect(r.gancho).toBeGreaterThan(0.3);
    expect(v.palma[1]).toBeGreaterThan(-0.3);                                     // la de antes terminaba de canto, sin girar la palma
  });
  /** esquinas del recorrido de la yema del índice, en largos de palma desde el principio: +x hacia la izquierda de quien seña */
  const esquinas = (c: ClipData) => {
    const P = decodeClip(c).map((p, i) => { if (i) av.poner(p); else av.sostener(p); return av.cuadro().mano.right; }), L = new Mano(P[0], "right", null).m.L;
    const Y = P.map((H) => [(H[8][0] - P[0][8][0]) / L, (H[8][1] - P[0][8][1]) / L]), n = Y.length, x = (a: number, b: number, s: 1 | -1) => Y.slice(a, b).reduce((m, p) => (s * p[0] > s * m[0] ? p : m));
    return { raya1: x(0, n >> 1, -1), diagonal: x(n >> 2, n, 1), fin: Y[n - 1] };
  };
  it("Z: raya hacia la derecha de quien seña, diagonal hacia abajo y a su izquierda, y otra raya hacia su derecha", () => {
    const e = esquinas(nuevas.letter_Z), v = esquinas(antes.letter_Z);
    expect(e.raya1[0]).toBeLessThan(-1); expect(Math.abs(e.raya1[1])).toBeLessThan(0.3);
    expect(e.diagonal[0] - e.raya1[0]).toBeGreaterThan(1.4); expect(e.raya1[1] - e.diagonal[1]).toBeGreaterThan(0.7);
    expect(e.fin[0] - e.diagonal[0]).toBeLessThan(-1.4); expect(Math.abs(e.fin[1] - e.diagonal[1])).toBeLessThan(0.3);
    expect(v.raya1[0]).toBeGreaterThan(-1);                                       // la de antes medía menos de la mitad
  });
  it.each(["J", "Z"])("%s: ningún dedo atraviesa a otro en todo el trazo", (L) => {
    const peor = Math.max(...decodeClip(nuevas[`letter_${L}`]).map((p, i) => { if (i) av.poner(p); else av.sostener(p); return i % 3 ? 0 : atraviesa(new Mano(av.cuadro().mano.right, "right", av.malla("right"))).valor; }));
    expect(peor).toBeLessThanOrEqual(ATRAVIESA);
  });
});
it.skipIf(!hay)("clips_i8.json corresponde a letras_i8.json y a los trazos", () => {
  expect(Object.keys(FORMAS).sort().join("")).toBe("ABDEFGHIKLMNOPQRSTUVWXYZ");
  expect(leer<ClipFile>("i8/letras/clips_i8.json")).toEqual(JSON.parse(JSON.stringify(clipsI8(leerTrazos()))));
});
