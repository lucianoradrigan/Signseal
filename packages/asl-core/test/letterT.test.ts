/** T: el índice se dobla POR ENCIMA del pulgar (lo tapa de frente) y la yema del pulgar asoma entre índice y medio. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { avatarHandPoints, fingerCollisions, type HandLib, letterPose } from "../src";

const LIB = JSON.parse(readFileSync(join(__dirname, "../../../tools/avatars/handshapes.json"), "utf8")) as HandLib;
it("letra T: pulgar bajo el índice y yema entre índice y medio", () => {
  const H = avatarHandPoints(letterPose(LIB, "T"), "right");              // +x = izquierda de quien seña, +z = hacia la cámara
  const x = (H[6][0] + H[7][0]) / 2, u = (x - H[2][0]) / (H[4][0] - H[2][0]);
  expect(u).toBeGreaterThan(0); expect(u).toBeLessThan(1);                 // el pulgar cruza la línea del índice
  const [a, b] = (x - H[3][0]) * (H[2][0] - H[3][0]) >= 0 ? [H[2], H[3]] : [H[3], H[4]];
  const w = (x - a[0]) / (b[0] - a[0]), z = a[2] + (b[2] - a[2]) * w;
  expect(Math.min(H[6][2], H[7][2]) - z).toBeGreaterThan(0.01);            // el índice queda por delante
  expect(H[4][0]).toBeLessThan(H[6][0]); expect(H[4][0]).toBeGreaterThan(H[10][0]);   // yema entre los dos dedos
  expect(H[4][1]).toBeGreaterThan(H[10][1] + 0.015);                       // y asoma por encima del medio, cerrado a su lado
  expect(fingerCollisions(H)).toEqual([]);
});
