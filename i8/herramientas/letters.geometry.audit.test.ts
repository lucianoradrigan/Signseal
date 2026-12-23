/**
 * Auditoría geométrica de letras, INDEPENDIENTE de M1. Copiar a packages/asl-core/test/.
 * Uso: SIGNSEAL_AUDIT_CLIPS=<ruta absoluta a clips.json> pnpm --filter @signseal/asl-core exec vitest run test/letters.geometry.audit.test.ts
 * Solo mide e imprime (sin umbrales). Distancias entre puntos de hueso, en largos de palma (muñeca → nudillo del medio):
 * dos yemas que se tocan dan ~0,16 (dos cápsulas de 7,5 mm sobre una palma de 95 mm), no 0.
 */
import { readFileSync } from "node:fs";
import { describe, it } from "vitest";
import { avatarHandPoints, decodeClip, fingerCollisions } from "../src";

const FILE = process.env.SIGNSEAL_AUDIT_CLIPS;
type V = number[];
const sub = (a: V, b: V) => a.map((x, i) => x - b[i]);
const dot = (a: V, b: V) => a.reduce((s, x, i) => s + x * b[i], 0);
const len = (a: V) => Math.hypot(...a);
const unit = (a: V) => a.map((x) => x / len(a));

describe.skipIf(!FILE)("auditoría de letras", () => {
  it("mide las letras estáticas", () => {
    const { clips } = JSON.parse(readFileSync(FILE!, "utf8"));
    const rows = [..."ABCDEFGHIKLMNOPQRSTUVWXY"].filter((L) => clips[`letter_${L}`]).map((L) => {
      const poses = decodeClip(clips[`letter_${L}`]);
      const H = avatarHandPoints(poses[Math.floor(poses.length / 2)], "right") as V[];
      const palm = len(sub(H[9], H[0])), y = unit(sub(H[9], H[0]));
      const x0 = sub(H[5], H[17]), x = unit(sub(x0, y.map((k) => k * dot(x0, y))));   // + = hacia el índice
      const gap = (a: number, b: number) => +(len(sub(H[a], H[b])) / palm).toFixed(2);
      const lat = (i: number) => +(dot(sub(H[i], H[0]), x) / palm).toFixed(2);
      return { letra: L, "pulgar-índice": gap(4, 8), "pulgar-medio": gap(4, 12), "pulgar-anular": gap(4, 16), "pulgar-meñique": gap(4, 20),
        "índice-medio": gap(8, 12), "medio-anular": gap(12, 16), "lat índice": lat(8), "lat medio": lat(12), "lat anular": lat(16), "lat meñique": lat(20),
        // solo tiene sentido con los dos dedos extendidos (yema a > 1,5 palmas de la muñeca)
        "índice/medio cruzados": gap(8, 0) > 1.5 && gap(12, 0) > 1.5 ? lat(8) < lat(12) - 0.02 : "-", colisiones: fingerCollisions(H as [number, number, number][]).length };
    });
    // stdout directo: vitest puede ocultar console.* en las pruebas que pasan
    process.stdout.write([Object.keys(rows[0]), ...rows.map((r) => Object.values(r))].map((r) => r.join("\t")).join("\n") + "\n");
  });
});
