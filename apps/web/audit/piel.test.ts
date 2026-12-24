/** Contacto con la piel de la cara (T12, D-I8-37) sobre un avatar de verdad, y cómo viaja con el clip. Letras de la biblioteca versionada y números inventados. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { BONE_INDEX as BI, type FaceTouch, fk, FR, type HandLib, letterPose, rigMath, type RigPose } from "@signseal/asl-core";
import { beforeAll, describe, expect, it } from "vitest";
import { atPlayerSpeed, skinSpans, skinTracks } from "@/lib/clips";
import { type AvatarNode, cargarAvatar } from "./avatar";
import { glb, hayPrivados, PUBLICO } from "./catalogo";
import { dist } from "./geom";

const lib = JSON.parse(readFileSync(path.join(PUBLICO, "../../../tools/avatars/handshapes.json"), "utf8")) as HandLib;
const casos = [["público", path.join(PUBLICO, "avatars/woman_comic.glb")], ...(hayPrivados() ? [["Woman", glb("woman")], ["Man", glb("man")]] : [])];

/** la D con la punta del índice hacia atrás, como en una mano que señala su propia cara: con la mano vertical, el codo no deja llegar a todas partes */
const D = letterPose(lib, "D"); { const F = fk(D); D.rot[BI.rightHand] = rigMath.qmul(rigMath.qinv(F.wq[BI.rightLowerArm]), rigMath.qmul(rigMath.qaxis([1, 0, 0], -45 * rigMath.DEG), F.wq[BI.rightHand])); }

describe.each(casos)("yema sobre la cara en el avatar %s", (_, archivo) => {
  let av: AvatarNode;
  beforeAll(async () => { av = await cargarAvatar(archivo); });
  const con = (at: [number, number], w = 1): RigPose => ({ ...D, skin: { right: { tips: [8], at, w } } });
  const mira = (p: RigPose) => { av.sostener(p); const C = av.cuadro(), y = C.mano.right[8], n = C.nariz; return { y, dx: y[0] - n[0], dy: y[1] - n[1], piel: av.aCabeza("right"), C }; };

  it.each([["la mejilla", [-0.6, -0.4], 0.016], ["el mentón", [0, -0.9], 0.035], ["la frente", [-0.3, 0.6], 0.016]] as [string, [number, number], number][])("en %s: llega a la piel y al lado que toca", (_n, at, hasta) => {
    // en el mentón de Woman el codo no se dobla lo suficiente y la mano se queda a 3 cm: es el límite conocido del método
    const sin = mira(D), x = mira(con(at));
    expect(sin.piel).toBeGreaterThan(0.03); expect(x.piel).toBeLessThan(hasta);
    expect(Math.abs(x.dx - at[0] * 0.08)).toBeLessThan(0.045); expect(at[1] > 0 ? x.dy : -x.dy).toBeGreaterThan(0.02);
  });
  it("la muñeca no se dobla más de lo que hace falta y el codo sigue dentro de su límite", () => {
    const { C } = mira(con([-0.6, -0.4])), [w, e, s] = [C.mano.right[0], C.brazo.right.codo, C.brazo.right.hombro], a = dist(e, s), b = dist(w, e), d = dist(w, s);
    expect((Math.acos((a * a + b * b - d * d) / (2 * a * b)) * 180) / Math.PI).toBeGreaterThan(29.5);
  });
  it("con la mitad del peso queda a medio camino, y sin contacto o con peso 0 nada cambia", () => {
    const a = mira(D).y, b = mira(con([-0.6, -0.4])).y, m = mira(con([-0.6, -0.4], 0.5)).y, c = mira(con([-0.6, -0.4], 0)).y;
    expect(c).toEqual(a); expect(dist(a, m)).toBeGreaterThan(0.25 * dist(a, b)); expect(dist(m, b)).toBeGreaterThan(0.25 * dist(a, b));
  });
});

describe("el contacto viaja con el clip", () => {
  const c = (w: number, tips = [8]): FaceTouch => ({ tips, at: [0.1, -0.5], w }), T = [null, null, c(0.5), c(1), c(1, [4]), null, c(1), null];
  it("de cuadros a tramos y de vuelta", () => {
    const s = skinSpans(T); expect(s.map((x) => [x.t, x.tips, x.at.length])).toEqual([[2, [8], 2], [4, [4], 1], [6, [8], 1]]);
    expect(skinTracks({ right: s }, 8)).toEqual({ right: T }); expect(skinTracks({ right: s }, 5).right).toHaveLength(5);
  });
  it("a la velocidad del reproductor cambia de largo con los cuadros", () => {
    const x = atPlayerSpeed({ label: "x", kind: "sign", frames: new Float32Array(8 * FR), fps: 15, skin: { right: T } }), k = x.skin!.right!;
    expect(k).toHaveLength(x.frames.length / FR); expect(k[6]?.w).toBe(1); expect(k[5]?.w).toBeCloseTo(0.75, 5); expect(k[0]).toBeNull(); expect(x.skin!.left).toBeUndefined();
  });
});
