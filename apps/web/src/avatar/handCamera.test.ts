import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BONES, type ClipFile, decodeClip, fk, mirrorPose, type RigPose } from "@signseal/asl-core";
import { createHandCamera, handAxes, type HandPoints, viewRotation } from "./handCamera";
import { autoView, framesHands, HAND_VIEWS, handsAlone, handsInUse, isAuto, leadHand, pan, type Side, turn, zoomBy } from "@/lib/handView";

/** Cámara del zoom de manos (I8, T17; D-I8-61), con las letras y señas públicas del repo. */
const lib = JSON.parse(readFileSync(new URL("../../public/avatars/clips.json", import.meta.url), "utf8")) as ClipFile;
const pose = (id: string) => { const c = decodeClip(lib.clips[id]); return c[c.length >> 1]; }, letra = (L: string) => pose(`letter_${L}`);
const idx = (s: Side) => BONES.flatMap((b, i) => (b.name.startsWith(s) && b.landmark !== undefined ? [{ i, lm: b.landmark }] : [])).sort((a, b) => a.lm - b.lm).map((x) => x.i);
const mano = (p: RigPose, side: Side = "right"): HandPoints => { const f = fk(p).pos; return { side, pts: idx(side).map((i) => new THREE.Vector3(...f[i])) }; };
const Zde = (q: THREE.Quaternion) => new THREE.Vector3(0, 0, 1).applyQuaternion(q);
const peor = (h: HandPoints[], cam: THREE.Camera) => Math.max(...h.flatMap((x) => x.pts).flatMap((p) => { const v = p.clone().project(cam); return [Math.abs(v.x), Math.abs(v.y)]; }));
const quieta = { near: 0.44, aspect: 0.93, follow: () => 1 };

describe("ejes de la mano y vistas", () => {
  it("la palma de B mira a quien mira y sus dedos van hacia arriba, con las dos manos", () => {
    for (const [p, s] of [[letra("B"), "right"], [mirrorPose(letra("B")), "left"]] as const) {
      const a = handAxes(mano(p, s));
      expect(a.palm.z).toBeGreaterThan(0.8); expect(a.fingers.y).toBeGreaterThan(0.5);          // la B pública está inclinada (H4)
      expect(a.thumb.x * (s === "right" ? 1 : -1)).toBeGreaterThan(0.5);              // el pulgar, hacia el centro del cuerpo
    }
  });
  it("cada vista mira desde donde dice", () => {
    for (const L of ["B", "G", "Q", "T"]) {
      const h = mano(letra(L)), a = handAxes(h), z = (v: (typeof HAND_VIEWS)[number]) => Zde(viewRotation(v, h));
      expect(z("palm").dot(a.palm)).toBeCloseTo(1, 5); expect(z("back").dot(a.palm)).toBeCloseTo(-1, 5);
      expect(z("side").dot(a.thumb)).toBeCloseTo(1, 5); expect(z("top").dot(a.fingers)).toBeCloseTo(1, 5); expect(z("front").z).toBe(1);
    }
  });
  it("arriba es arriba, y mirando en vertical la cámara no se vuelca", () => {
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(viewRotation("palm", mano(letra("B")))).y).toBeGreaterThan(0.8);
    for (const L of "ABCDEFGHIKLMNOPQRSTUVWXY") for (const v of HAND_VIEWS) expect(viewRotation(v, mano(letra(L))).toArray().every(Number.isFinite), `${L} ${v}`).toBe(true);
  });
});

describe("encuadre", () => {
  it("todas las letras caben en las cinco vistas, también giradas y en un recuadro estrecho", () => {
    for (const L of "ABCDEFGHIKLMNOPQRSTUVWXY") for (const v of HAND_VIEWS) for (const aspect of [0.5, 0.93, 1.6]) for (const view of [autoView(v), turn(autoView(v), 0.8, -0.5)]) {
      const c = createHandCamera(), h = [mano(letra(L))]; c.update({ ...quieta, hands: h, view, aspect }); expect(peor(h, c.camera), `${L} ${v} ${aspect}`).toBeLessThan(0.95);
    }
  });
  it("aunque la cámara casi no siga a la mano, ningún punto se sale; y si cabe, no la persigue", () => {
    const c = createHandCamera(), h = mano(letra("L")), lento = { ...quieta, view: autoView(), follow: () => 0 };
    c.update({ ...lento, hands: [h] }); const x0 = c.camera.position.x;
    const corrida = (d: number) => ({ side: h.side, pts: h.pts.map((p) => p.clone().add(new THREE.Vector3(d, 0, 0))) });
    c.update({ ...lento, hands: [corrida(0.005)] }); expect(c.camera.position.x).toBe(x0);
    for (let d = 0; d < 0.6; d += 0.02) { const m = [corrida(d)]; c.update({ ...lento, hands: m }); expect(peor(m, c.camera)).toBeLessThan(0.95); }
  });
  it("dos manos separadas entran las dos", () => {
    const h = [mano(letra("B")), mano(mirrorPose(letra("B")), "left")], c = createHandCamera(); c.update({ ...quieta, hands: h, view: autoView() });
    expect(peor(h, c.camera)).toBeLessThan(0.95);
  });
  it("letras dobles: la cámara es la misma para las dos, así que la segunda se ve corrida entera", () => {
    for (const L of ["L", "F", "W"]) {
      const c = createHandCamera(), h = mano(letra(L)), room = new THREE.Vector3(-0.06, 0, 0), palma = h.pts[0].distanceTo(h.pts[9]), ver = (slide: THREE.Vector3) => { const m = { side: h.side, pts: h.pts.map((p) => p.clone().add(slide)) }; c.update({ ...quieta, hands: [m], view: autoView(), slide, room }); expect(peor([m], c.camera)).toBeLessThan(0.95); return m.pts[0].x - c.camera.position.x; };
      const a = ver(new THREE.Vector3()), b = ver(room); expect((a - b) / palma).toBeCloseTo(0.06 / palma, 3);
    }
  });
});

describe("lo que pide la persona", () => {
  it("girar conserva el encuadre; acercar o desplazar, no; deshacerlo vuelve al automático", () => {
    const v = autoView("palm");
    expect(isAuto(v)).toBe(true); expect(framesHands(turn(v, 0.2, 0))).toBe(true); expect(isAuto(turn(v, 0.2, 0))).toBe(false);
    expect(framesHands(zoomBy(v, 1.25))).toBe(false); expect(framesHands(pan(v, 0.1, 0))).toBe(false); expect(zoomBy(zoomBy(v, 1.25), 1 / 1.25)).toEqual(v);
  });
  it("tiene topes", () => { expect(zoomBy(autoView(), 100).zoom).toBe(5); expect(zoomBy(autoView(), 0.001).zoom).toBe(0.5); expect(pan(autoView(), 9, -9)).toMatchObject({ panX: 1, panY: -1 }); expect(turn(autoView(), 0, 9).pitch).toBeLessThan(Math.PI / 2); });
  it("de frente se ve el cuerpo en Words; desde otro lado, solo las manos", () => { expect(handsAlone(autoView())).toBe(false); expect(handsAlone(turn(autoView(), 0.3, 0))).toBe(false); expect(handsAlone(turn(autoView(), 1.5, 0))).toBe(true); expect(handsAlone(autoView("back"))).toBe(true); });
  it("qué manos usa una seña: las que se apartan del reposo", () => {
    const idle = decodeClip(lib.clips.idle)[0], una = Array(20).fill(letra("B")) as RigPose[], dos = una.map((p) => { const m = mirrorPose(p); return { ...p, rot: p.rot.map((q, i) => (BONES[i].name.startsWith("left") ? m.rot[i] : q)) }; });
    expect(handsInUse(una, idle)).toEqual(["right"]); expect(handsInUse(una.map(mirrorPose), idle)).toEqual(["left"]); expect(handsInUse(dos, idle)).toEqual(["left", "right"]);
    expect(leadHand(dos, ["left", "right"])).toBe("right"); expect(leadHand(una, ["left"])).toBe("left");
    expect(handsInUse([idle, idle], idle)).toHaveLength(1);
  });
});
