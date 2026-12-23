/** La punta del meñique dibuja una J: baja recto, engancha hacia la izquierda de quien seña y sube, con el pulgar cerrado. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { avatarHandPoints, type HandLib, letterClip } from "../src";

const LIB = JSON.parse(readFileSync(join(__dirname, "../../../tools/avatars/handshapes.json"), "utf8")) as HandLib;
describe("letra J", () => {
  for (const side of ["right", "left"] as const) it(`trazo con la mano ${side}`, () => {
    const m = side === "right" ? 1 : -1;
    const tip = letterClip(LIB, "J", side).map((p) => avatarHandPoints(p, side)[20]);
    const x = tip.map((q) => (q[0] - tip[0][0]) * m), y = tip.map((q) => q[1] - tip[0][1]);
    const low = y.indexOf(Math.min(...y)), end = tip.length - 1;
    expect(y[low]).toBeLessThan(-0.09);                                    // baja ≥ 9 cm
    y.forEach((v, i) => { if (v > -0.07 && i < low) expect(Math.abs(x[i])).toBeLessThan(0.004); });   // tramo recto
    expect(x[end]).toBeGreaterThan(0.045);                                 // engancha
    expect(y[end]).toBeGreaterThan(y[low] + 0.025);                        // y vuelve a subir
    for (let i = 1; i < tip.length; i++) expect(Math.hypot(...[0, 1, 2].map((k) => tip[i][k] - tip[i - 1][k]))).toBeLessThan(0.014);   // sin saltos
  });
});
