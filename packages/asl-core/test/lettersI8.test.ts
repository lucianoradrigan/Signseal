/**
 * Letras corregidas en I8 T07 (tools/avatars/letras_i8.json), una prueba geométrica por letra sobre el esqueleto del contrato. Cada una
 * tiene que pasar con la forma nueva y fallar con la defectuosa: la que tenía la biblioteca pública antes de I8. Corre sin los archivos
 * privados; sobre la malla de los avatares activos, contra lo que se veía antes, lo hace apps/web/audit/letras_i8.test.ts.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applyHandshape, avatarHandPoints, type Handshape, type HandLib, type HandOrient, HS_LIMITS, letterPose } from "../src";

type Forma = { shape: Handshape; orient: HandOrient; touch?: string };
type P = [number, number, number];
const NUEVAS = (JSON.parse(readFileSync(join(__dirname, "../../../tools/avatars/letras_i8.json"), "utf8")) as { letters: Record<string, Forma> }).letters;
const forma = (d: number[][], thumb: number[], fingers: number[], palm: number[]) => ({ shape: { fingers: { Index: d[0], Middle: d[1], Ring: d[2], Little: d[3] }, thumb }, orient: { fingers, palm } }) as unknown as Forma;
/** la biblioteca pública hasta `988df3b`, con los defectos de H4 */
const DEFECTUOSAS: Record<string, Forma> = {
  B: forma([[0, -4, 3, 0], [20, 25, 0, 0], [-5, 16, -2, 0], [12, 25, 5, 2]], [28, -37, 3, 20, 20], [-0.728, 0.608, 0.318], [0.4, -0.001, 0.917]),
  D: forma([[3, -7, 7, -5], [21, -20, 110, 10], [16, -23, 110, 38], [3, -14, 110, 57]], [2, 13, 8, 46, 31], [0.043, 0.99, 0.137], [0.155, -0.143, 0.978]),
  F: forma([[28, -12, 89, 34], [10, -10, 10, -2], [8, -9, 4, -2], [3, -4, -4, 2]], [0, 15, 0, 26, 31], [0.032, 0.997, 0.077], [0.24, -0.082, 0.967]),
  I: forma([[25, -22, 110, 26], [35, -25, 110, 57], [41, -25, 110, 32], [14, -18, -5, -5]], [-6, -1, 0, 22, 40], [-0.046, 0.996, 0.078], [0.072, -0.075, 0.995]),
  R: forma([[16, -18, 2, -5], [4, -2, 3, -5], [39, -12, 110, 20], [53, 22, 93, 20]], [-3, -5, 0, 26, 18], [-0.092, 0.983, 0.16], [0.354, -0.118, 0.928]),
  S: forma([[81, -2, 98, 45], [90, 2, 103, 47], [87, 0, 100, 45], [79, -2, 102, 47]], [28, 25, 36, 35, 20], [-0.179, 0.979, 0.094], [0.614, 0.036, 0.788]),
  T: forma([[50, 2, 95, 40], [85, 3, 97, 43], [87, 0, 100, 45], [82, 0, 98, 45]], [25, 7, 30, 30, 2], [0.322, 0.877, 0.356], [0.225, 0.294, -0.929]),
  U: forma([[6, -10, 0, -3], [9, -8, 2, -5], [20, -25, 110, 24], [52, -20, 109, 13]], [1, -18, 4, 37, -12], [-0.076, 0.989, 0.125], [0.36, -0.09, 0.929]),
};

/** puntos de la mano en largos de palma desde la muñeca: +x hacia la izquierda de quien seña, +y arriba, +z hacia quien mira */
function mano(f: Forma): P[] {
  const lib = { letters: { X: f }, shapes: {} } as unknown as HandLib, p = letterPose(lib, "X");
  applyHandshape(p, "right", f.shape);
  const H = avatarHandPoints(p, "right"), L = Math.hypot(...[0, 1, 2].map((c) => H[9][c] - H[0][c]));
  return H.map((q) => [0, 1, 2].map((c) => (q[c] - H[0][c]) / L) as P);
}
const [x, y, z] = [0, 1, 2], d = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** ángulo entre la primera falange y la última: 0 es un dedo recto */
const doblez = (H: P[], k: number) => { const u = [0, 1, 2].map((c) => H[k + 1][c] - H[k][c]), v = [0, 1, 2].map((c) => H[k + 3][c] - H[k + 2][c]); return (Math.acos((u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v))) * 180) / Math.PI; };
const [INDICE, MEDIO, ANULAR, MENIQUE] = [5, 9, 13, 17], recto = (H: P[], ...ks: number[]) => ks.every((k) => doblez(H, k) < 25), cerrado = (H: P[], ...ks: number[]) => ks.every((k) => doblez(H, k) > 100 && H[k + 3][y] < 0.85);
/** la yema del pulgar cruza por delante del puño, más allá del dedo índice */
const pulgarDelante = (H: P[]) => H[4][x] < H[6][x] - 0.1 && H[4][z] > Math.max(H[6][z], H[10][z]) + 0.05;

const CUMPLE: Record<string, [string, (H: P[], f: Forma) => boolean][]> = {
  B: [["dedos rectos", (H) => recto(H, INDICE, MEDIO, ANULAR, MENIQUE)], ["índice, medio y anular juntos", (H) => d(H[8], H[12]) < 0.1 && d(H[12], H[16]) < 0.25], ["sin cruzarse", (H) => H[8][x] > H[12][x] && H[12][x] > H[16][x] && H[16][x] > H[20][x]], ["mano vertical y pulgar sobre la palma", (H) => Math.abs(H[9][x]) < 0.1 && H[4][x] < H[9][x] && H[4][z] > 0.2]],
  D: [["índice recto", (H) => recto(H, INDICE)], ["el pulgar toca el medio", (H, f) => d(H[4], H[12]) < 0.2 && f.touch === "middle"]],
  F: [["pulgar e índice cierran (el avatar lo termina con `touch`)", (H, f) => d(H[4], H[8]) < 0.4 && f.touch === "index"], ["los otros tres rectos y separados", (H) => recto(H, MEDIO, ANULAR, MENIQUE) && d(H[12], H[16]) > 0.4 && d(H[16], H[20]) > 0.4]],
  I: [["meñique recto y los demás cerrados", (H) => recto(H, MENIQUE) && cerrado(H, INDICE, MEDIO, ANULAR)], ["pulgar por delante del puño", pulgarDelante]],
  R: [["índice y medio rectos", (H) => recto(H, INDICE, MEDIO)], ["cruzados, con el índice por delante como en el video", (H) => H[8][x] < H[12][x] - 0.1 && H[8][z] > H[12][z] + 0.1], ["anular y meñique cerrados", (H) => cerrado(H, ANULAR, MENIQUE)]],
  S: [["puño", (H) => cerrado(H, INDICE, MEDIO, ANULAR, MENIQUE)], ["pulgar por delante de los dedos", pulgarDelante]],
  T: [["la yema asoma entre índice y medio", (H) => H[4][x] < H[6][x] - 0.1 && H[4][x] > H[10][x] && H[4][y] > H[10][y] + 0.1], ["el índice pasa por delante del pulgar", (H) => H[7][z] > H[4][z] && H[7][z] > H[3][z]]],
  U: [["índice y medio rectos", (H) => recto(H, INDICE, MEDIO)], ["juntos desde la mitad del dedo hasta la yema", (H) => d(H[6], H[10]) < 0.15 && d(H[7], H[11]) < 0.1 && d(H[8], H[12]) < 0.1], ["sin cruzarse", (H) => H[8][x] > H[12][x]], ["anular y meñique cerrados", (H) => cerrado(H, ANULAR, MENIQUE)]],
};
const fallas = (L: string, f: Forma) => { const H = mano(f); return CUMPLE[L].filter(([, ok]) => !ok(H, f)).map(([n]) => n); };

describe.each(Object.keys(CUMPLE))("letra %s", (L) => {
  it("la forma nueva cumple", () => expect(fallas(L, NUEVAS[L])).toEqual([]));
  it("la forma defectuosa no", () => expect(fallas(L, DEFECTUOSAS[L])).not.toEqual([]));
  it("dentro de los límites de las articulaciones", () => {
    const { fingers, thumb } = NUEVAS[L].shape, LIM = HS_LIMITS as unknown as { finger: [number, number][]; thumb: [number, number][] };
    for (const a of Object.values(fingers)) a.forEach((v, i) => { expect(v).toBeGreaterThanOrEqual(LIM.finger[i][0]); expect(v).toBeLessThanOrEqual(LIM.finger[i][1]); });
    thumb.forEach((v, i) => { expect(v).toBeGreaterThanOrEqual(LIM.thumb[i][0]); expect(v).toBeLessThanOrEqual(LIM.thumb[i][1]); });
  });
});
