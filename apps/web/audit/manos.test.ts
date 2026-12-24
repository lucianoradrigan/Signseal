/** Contacto entre las dos manos (T12, D-I8-39) sobre un avatar de verdad, y cómo viaja con el clip. Letras de la biblioteca versionada y números inventados. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { BONES, FR, type HandLib, type HandTouch, letterPose, mirrorPose, type RigPose } from "@signseal/asl-core";
import { beforeAll, describe, expect, it } from "vitest";
import { atPlayerSpeed, handSpans, handTracks } from "@/lib/clips";
import { type AvatarNode, cargarAvatar } from "./avatar";
import { glb, hayPrivados, PUBLICO } from "./catalogo";
import { dist, distNubes } from "./geom";

const lib = JSON.parse(readFileSync(path.join(PUBLICO, "../../../tools/avatars/handshapes.json"), "utf8")) as HandLib;
const casos = [["público", path.join(PUBLICO, "avatars/woman_comic.glb")], ...(hayPrivados() ? [["Woman", glb("woman")], ["Man", glb("man")]] : [])];

/** las dos manos en D, cada una en su lado: la izquierda es el espejo de la derecha */
const D: RigPose = (() => { const d = letterPose(lib, "D"), m = mirrorPose(d); return { ...d, rot: d.rot.map((q, i) => (BONES[i].name.startsWith("left") ? m.rot[i] : q)) }; })();

describe.each(casos)("las dos manos en el avatar %s", (_, archivo) => {
  let av: AvatarNode;
  beforeAll(async () => { av = await cargarAvatar(archivo); });
  const con = (d: [number, number], w = 1, l = 8, r = 8): RigPose => ({ ...D, hands: { l, r, d, w } });
  const mira = (p: RigPose) => { av.sostener(p); const C = av.cuadro(), L = C.mano.left, R = C.mano.right; return { L, R, piel: distNubes(av.malla("left").pos, av.malla("right").pos), palma: dist(L[0], L[9]) }; };

  it("las yemas que se tocan en el video se tocan en el avatar, y cada mano pone la mitad", () => {
    const sin = mira(D), x = mira(con([0, 0]));
    expect(sin.piel).toBeGreaterThan(0.05); expect(x.piel).toBeLessThan(0.012); expect(Math.hypot(x.L[8][0] - x.R[8][0], x.L[8][1] - x.R[8][1])).toBeLessThan(0.03);
    const l = dist(sin.L[0], x.L[0]), r = dist(sin.R[0], x.R[0]); expect(l / r).toBeGreaterThan(0.8); expect(l / r).toBeLessThan(1.25);
  });
  it("una yema sobre la muñeca de la otra mano queda en la muñeca", () => { const x = mira(con([0, 0], 1, 8, 0)); expect(x.piel).toBeLessThan(0.012); expect(Math.hypot(x.L[8][0] - x.R[0][0], x.L[8][1] - x.R[0][1])).toBeLessThan(0.05); });
  it("con la mitad del peso queda a medio camino, y sin contacto o con peso 0 nada cambia", () => {
    const a = mira(D).L[0], b = mira(con([0, 0])).L[0], m = mira(con([0, 0], 0.5)).L[0]; expect(mira(con([0, 0], 0)).L[0]).toEqual(a); expect(dist(a, m)).toBeGreaterThan(0.25 * dist(a, b)); expect(dist(m, b)).toBeGreaterThan(0.25 * dist(a, b));
  });
});

describe("el contacto entre las manos viaja con el clip", () => {
  const c = (w: number, l = 8): HandTouch => ({ l, r: 5, d: [0.1, -0.5], w }), T = [null, null, c(0.5), c(1), c(1, 4), null, c(1), null];
  it("de cuadros a tramos y de vuelta", () => { const s = handSpans(T); expect(s.map((x) => [x.t, x.l, x.r, x.at.length])).toEqual([[2, 8, 5, 2], [4, 4, 5, 1], [6, 8, 5, 1]]); expect(handTracks(s, 8)).toEqual(T); expect(handTracks(s, 5)).toHaveLength(5); });
  it("a la velocidad del reproductor cambia de largo con los cuadros", () => {
    const x = atPlayerSpeed({ label: "x", kind: "sign", frames: new Float32Array(8 * FR), fps: 15, hands: T }); expect(x.hands).toHaveLength(x.frames.length / FR); expect(x.hands![6]?.w).toBe(1); expect(x.hands![5]?.w).toBeCloseTo(0.75, 5); expect(x.hands![0]).toBeNull();
  });
});
