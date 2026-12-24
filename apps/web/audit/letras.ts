/** Planes de ajuste de las letras de T07: pose de partida escrita a mano y dónde descansa el pulgar (coordenadas de la palma). */
import type { Handshape } from "@signseal/asl-core";
import type { Plan } from "./ajuste";
import type { Dedo, Mano } from "./rasgos";
import { dist, dot, type P3 } from "./geom";

const ARRIBA = { fingers: [0, 1, 0.06], palm: [0, -0.06, 1] } as Plan["partida"]["orient"];
const PUÑO: [number, number, number, number] = [88, 0, 105, 60];
/** anular y meñique cerrados bajo el pulgar: convergen hacia él y quedan algo más altos que en el puño */
const ANULAR: typeof PUÑO = [72, 8, 105, 58], MEÑIQUE: typeof PUÑO = [78, 15, 105, 58];
const mano = (i: number[], m: number[], a: number[], ñ: number[], thumb: number[]): Handshape => ({ fingers: { Index: i, Middle: m, Ring: a, Little: ñ } as Handshape["fingers"], thumb: thumb as Handshape["thumb"] });
/** la yema del pulgar cerca de un punto de la palma [hacia el índice, hacia los dedos, hacia quien mira]; 0,08 palmas de margen */
const yemaEn = (h: Mano, p: P3, k = 1) => k * Math.max(0, dist(h.yema(1), p) - 0.08) / 0.05;
/** la última falange del pulgar apoyada sobre un dedo: ni al aire ni metida */
const apoya = (h: Mano, d: Dedo, desde = 2) => Math.max(0, h.hueco(1, d, 3, desde) - 0.03) / 0.03;

/** la ranura desde el nudillo: con dedos finos nunca se cierra del todo en la base, pero cuanto menos, mejor */
const base = (h: Mano, a: Dedo, b: Dedo) => h.ranura(a, b, h.m.n, 1) / 0.1;
/** dos dedos repartidos a los lados de la vertical, en vez de uno recto y el otro inclinado */
const centrados = (h: Mano, a: Dedo, b: Dedo) => Math.max(0, Math.abs(enPalmaDir(h, a) + enPalmaDir(h, b)) - 0.05) / 0.1;
const enPalmaDir = (h: Mano, d: Dedo) => dot(h.dir(d), h.m.x);
/** palma girada hacia la izquierda de quien seña, en grados: así la muestra el video en D y F */
const girada = (g: number) => ({ fingers: [0, 1, 0.06], palm: [Math.sin(g / 57.3), -0.06, Math.cos(g / 57.3)] }) as Plan["partida"]["orient"];

export const PLANES: Record<string, Plan> = {
  B: { partida: { orient: ARRIBA, shape: mano([0, -12, 5, 3], [2, -2, 3, 2], [2, 6, 5, 3], [4, 15, 4, 2], [5, -33, 35, 36, 40]) }, sigma: [6, 30],
    metas: (h) => yemaEn(h, [-0.3, 0.82, 0.2]) + Math.max(0, h.hueco(1, 0, 3) - 0.05) / 0.05 + base(h, 2, 3) + base(h, 3, 4) + base(h, 4, 5) },
  D: { partida: { orient: girada(42), touch: "middle", shape: mano([3, 0, 4, 2], [55, -12, 59, 35], [60, -2, 64, 36], [58, 8, 63, 38], [30, 4, 30, 30, 20]) }, metas: (h) => juntas(h) },
  F: { partida: { orient: { ...girada(25), fingers: [0.09, 1, 0.06] }, touch: "index", shape: mano([52, 8, 72, 36], [6, 9, 6, 3], [4, -4, 5, 3], [6, -18, 5, 3], [18, 14, 20, 24, 20]) }, sigma: [8, 25],
    metas: (h) => abanico(h, 3, 4, 16) + abanico(h, 4, 5, 16) + Math.max(0, h.yema(2)[1] - 1.05) / 0.05 + Math.max(0, h.doblez(1)[2] - 25) / 20 },
  I: { partida: { orient: ARRIBA, shape: mano(PUÑO, PUÑO, PUÑO, [4, 0, 4, 2], [30, 7, 59, 40, 36]) }, metas: (h) => yemaEn(h, [-0.08, 0.88, 0.55]) + apoya(h, 3) },
  S: { partida: { orient: ARRIBA, shape: mano([80, 0, 106, 60], PUÑO, PUÑO, PUÑO, [33, -8, 58, 33, 21]) }, sigma: [8, 12], metas: (h) => yemaEn(h, [-0.05, 0.86, 0.55]) + apoya(h, 3) },
  R: { partida: { orient: ARRIBA, shape: mano([27, -20, 4, 3], [5, 17, 9, 4], ANULAR, MEÑIQUE, [28, -22, 48, 25, 12]) }, sigma: [8, 20],
    metas: (h) => yemaEn(h, [-0.14, 1.0, 0.55]) + apoya(h, 4) + Math.max(0, 0.18 - (h.yema(3)[0] - h.yema(2)[0])) / 0.05 + centrados(h, 2, 3) },
  T: { partida: { orient: ARRIBA, shape: mano([60, -2, 95, 42], PUÑO, PUÑO, PUÑO, [34, -25, 10, -10, -10]) },
    metas: (h) => Math.max(0, 0.13 - (h.yema(1)[1] - h.punto(10)[1])) / 0.05 + apoya(h, 2) + Math.max(0, h.yema(2)[1] - 0.72) / 0.05 + Math.max(0, 0.3 - h.seVe(1, 3)) / 0.1 },
  U: { partida: { orient: ARRIBA, shape: mano([3, -5, 3, 2], [3, 10, 6, 3], [76, 0, 104, 58], [86, 0, 106, 58], [29, -25, 57, 22, 0]) }, sigma: [3, 12], metas: (h) => yemaEn(h, [-0.14, 1.0, 0.55]) + apoya(h, 4) + 0.4 * base(h, 2, 3) + centrados(h, 2, 3) },
};
/** dedos abiertos en abanico, en el plano de la palma: un dedo doblado detrás de otro no cuenta */
const abanico = (h: Mano, a: Dedo, b: Dedo, g: number) => Math.max(0, g - (Math.asin(enPalmaDir(h, a)) - Math.asin(enPalmaDir(h, b))) * 57.3) / 5;
/** medio, anular y meñique uno junto al otro */
function juntas(h: Mano) { return ([[3, 4], [4, 5]] as [Dedo, Dedo][]).reduce((s, [a, b]) => s + Math.max(0, h.hueco(a, b, 2, 2) - 0.05) / 0.05, 0); }
