/** I8 (T11): contacto pulgar–dedo que viene con el clip y pose anclada a la cara del avatar. Landmarks sintéticos: sin datos de nadie. */
import { describe, expect, it } from "vitest";
import { clonePose, FACE_MAP, mirrorPose, restPose, slerpPose, solveSequence, VIDEO_STEPS, videoPoses } from "../src";

const K = 132, T = 12;
/** persona de frente con la mano derecha levantada; `pinza`: la yema del pulgar sobre la del índice */
function frames(pinza: boolean): Float32Array {
  const f = new Float32Array(T * K * 4).fill(NaN);
  for (let t = 0; t < T; t++) {
    const put = (k: number, x: number, y: number, z = 0) => f.set([x, y, z, 1], (t * K + k) * 4);
    put(42, 0.5, 0.25, -0.1); put(49, 0.55, 0.24); put(50, 0.45, 0.24); put(53, 0.65, 0.45); put(54, 0.35, 0.45); put(55, 0.7, 0.65); put(56, 0.3, 0.65); put(65, 0.6, 0.9); put(66, 0.4, 0.9); put(58, 0.3, 0.6);
    for (let j = 0; j < 65; j++) put(67 + j, 0.5 + 0.03 * Math.cos(j), 0.25 + 0.03 * Math.sin(j));
    for (let j = 0; j < 21; j++) { const d = j ? Math.ceil(j / 4) : 0, s = j ? ((j - 1) % 4) + 1 : 0; put(21 + j, 0.3 + (j ? 0.015 * (d - 1) + 0.008 * s : 0), 0.6 - (j ? 0.06 + 0.026 * s : 0), -0.002 * s); }
    if (pinza) put(21 + 4, 0.349, 0.438, -0.008); else { put(21 + 2, 0.27, 0.57); put(21 + 3, 0.25, 0.545); put(21 + 4, 0.23, 0.52); }
  }
  return f;
}

describe("contacto pulgar–dedo del clip", () => {
  it("sin él, el solver lo supone por cercanía; con él, solo donde el clip lo dice", () => {
    const f = frames(true);
    expect(videoPoses(f, 1).every((p) => p.touch?.right === "index")).toBe(true);
    const ps = videoPoses(f, 1, undefined, [], { right: "----iiiimm--" });
    expect(ps.map((p) => p.touch?.right ?? "-")).toEqual(["-", "-", "-", "-", "index", "index", "index", "index", "middle", "middle", "-", "-"]);
    expect(videoPoses(f, 1, undefined, [], { left: "" }).some((p) => p.touch)).toBe(false);
  });
  it("sin contacto cercano, traerlo vacío no cambia la pose", () => expect(videoPoses(frames(false), 1, undefined, [], {})).toEqual(solveSequence(frames(false), 1)));
});

describe("pose anclada a la cara", () => {
  it("apagada por omisión; `face` la marca en todos los cuadros sin tocar los huesos", () => {
    const a = videoPoses(frames(false), 1), b = videoPoses(frames(false), 1, { ...VIDEO_STEPS, face: true });
    expect(a.every((p) => p.anchor === undefined)).toBe(true); expect(b.every((p) => p.anchor === 1)).toBe(true); expect(b.map((p) => p.rot)).toEqual(a.map((p) => p.rot));
  });
  it("se copia, se espeja y se mezcla poco a poco con una pose sin anclar", () => {
    const p = { ...restPose(), anchor: 1 }, r = restPose();
    expect([clonePose(p).anchor, mirrorPose(p).anchor, slerpPose(p, r, 0.25).anchor, slerpPose(r, p, 0.25).anchor]).toEqual([1, 1, 0.75, 0.25]);
    for (const q of [clonePose(r), mirrorPose(r), slerpPose(r, r, 0.5)]) expect("anchor" in q).toBe(false);
  });
  it("la cara de los avatares sale hacia atrás desde la nariz en todas direcciones", () => {
    const z = FACE_MAP.surface; expect(z(0, 0)).toBeGreaterThan(-0.01); for (const [x, y] of [[0.06, 0], [-0.06, 0], [0, 0.12], [0, -0.09]]) expect(z(x, y)).toBeLessThan(-0.03);
  });
});
