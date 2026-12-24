/** Planes de ajuste de las letras de T07 y T08: pose de partida escrita a mano y dónde descansa el pulgar (coordenadas de la palma). */
import type { Handshape } from "@signseal/asl-core";
import type { Plan } from "./ajuste";
import type { Dedo, Mano } from "./rasgos";
import { DEG, dist, dot, mul, type P3, sub, uni } from "./geom";

const ARRIBA = { fingers: [0, 1, 0.06], palm: [0, -0.06, 1] } as Plan["partida"]["orient"];
const PUÑO: [number, number, number, number] = [88, 0, 105, 60];
/** anular y meñique cerrados bajo el pulgar: convergen hacia él y quedan algo más altos que en el puño */
const ANULAR: typeof PUÑO = [72, 8, 105, 58], MEÑIQUE: typeof PUÑO = [78, 15, 105, 58];
/** dedo cerrado con la yema más abajo en la palma, como se ve en el video cuando el pulgar no lo cubre */
const BAJO: typeof PUÑO = [92, 2, 102, 35];
/** lo mismo con la palma hacia abajo (P, Q): la yema cuelga un poco más */
const BAJO_P: typeof PUÑO = [86, 2, 94, 32];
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

/** muñeca para que un dedo doblado `g` grados en el nudillo apunte hacia `dedo` cuando la palma apunta hacia `palma` (G, H, P, Q) */
const apuntando = (palma: P3, dedo: P3) => { const f = uni(palma), d = uni(dedo); return { fingers: f, palm: uni(sub(d, mul(f, dot(d, f)))) } as Plan["partida"]["orient"]; };
const entreAng = (a: P3, b: P3) => Math.round(Math.acos(dot(uni(a), uni(b))) * DEG);
/** G y H: la palma sube inclinada hacia la izquierda de quien seña y el índice sale horizontal, sin pasar de 45° en el nudillo (D-I8-17) */
const G_PALMA: P3 = [0.4, 0.59, 0.7], G_DEDO: P3 = [0.78, 0.1, 0.62], H_PALMA: P3 = [0.48, 0.52, 0.7], H_DEDO: P3 = [0.92, 0.08, 0.38];
/** K y P: la misma forma; el pulgar apoya en el costado del medio, del lado del índice */
const kp = (h: Mano) => apoya(h, 3, 1) + Math.max(0, h.hueco(1, 2, 3, 1) - 0.12) / 0.05;
const seVeMas = (h: Mano, u: number) => Math.max(0, u - h.seVe(1, 3)) / 0.1;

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
  // T08
  A: { partida: { orient: { fingers: [0.02, 1, 0.06], palm: [0.15, -0.06, 0.98] }, shape: mano([88, -4, 104, 48], [91, 0, 103, 40], [92, 2, 102, 34], [93, 4, 100, 27], [-8, 4, 0, 5, 0]) }, sigma: [8, 12],
    metas: (h) => Math.max(0, h.hueco(1, 2, 2, 1) - 0.04) / 0.04 },
  L: { partida: { orient: { fingers: [0.06, 1, 0.08], palm: [0.1, -0.08, 1] }, shape: mano([3, 0, 4, 2], [90, 0, 103, 40], [92, 2, 102, 34], [93, 4, 100, 27], [-20, 26, 0, 0, -6]) }, sigma: [6, 10], metas: () => 0 },
  E: { partida: { orient: { fingers: [0.03, 1, 0.02], palm: [0.03, -0.02, 1] }, shape: mano([38, -3, 100, 55], [42, 0, 100, 55], [42, 3, 100, 55], [42, 8, 100, 55], [25, -22, 45, 35, 25]) }, sigma: [10, 25],
    metas: (h) => yemaEn(h, [-0.22, 0.68, 0.32]) + seVeMas(h, 0.5) },
  G: { partida: { orient: apuntando(G_PALMA, G_DEDO), shape: mano([entreAng(G_PALMA, G_DEDO) - 2, 0, 5, 3], PUÑO, PUÑO, BAJO, [45, 5, 0, 0, 0]) }, sigma: [6, 25],
    metas: (h) => Math.max(0, h.hueco(1, 2) - 0.2) / 0.05 },
  H: { partida: { orient: apuntando(H_PALMA, H_DEDO), shape: mano([entreAng(H_PALMA, H_DEDO) - 2, -3, 4, 2], [entreAng(H_PALMA, H_DEDO) - 2, 9, 5, 3], ANULAR, [84, 12, 105, 50], [29, -25, 57, 22, 0]) }, sigma: [5, 20],
    metas: (h) => yemaEn(h, [-0.14, 1.0, 0.55]) + apoya(h, 4) + Math.max(0, 0.8 - h.seVe(3, 2)) / 0.1 },
  K: { partida: { orient: { fingers: [-0.02, 1, 0.02], palm: [0.17, -0.02, 0.98] }, shape: mano([4, 0, 5, 3], [36, -2, 6, 3], [88, 8, 103, 35], [90, 14, 103, 35], [20, -8, 20, 5, 5]) }, sigma: [6, 25],
    metas: (h) => kp(h) + yemaEn(h, [0.1, 1.25, 0.35]) },
  M: { partida: { orient: ARRIBA, shape: mano([66, -2, 92, 35], [66, 0, 92, 35], [68, 2, 92, 35], [90, 4, 104, 40], [38, -30, 20, 10, 5]) }, metas: (h) => yemaEn(h, [-0.22, 0.88, 0.18]) },
  N: { partida: { orient: ARRIBA, shape: mano([72, -1, 90, 37], [65, 1, 91, 40], [94, 4, 99, 27], [94, 4, 99, 27], [18, -34, 40, 20, 10]) }, fijos: [2, 3], sigma: [8, 25], metas: (h) => yemaEn(h, [-0.08, 0.92, 0.22]) },
  O: { partida: { orient: { fingers: [-0.3, 0.95, 0.02], palm: [0.9, 0.28, 0.33] }, touch: "index", shape: mano([48, -4, 60, 40], [50, 0, 58, 38], [52, 5, 56, 36], [50, 11, 50, 30], [30, 20, 25, 15, 15]) }, sigma: [12, 25], metas: (h) => juntas(h) + Math.max(0, h.hueco(2, 3, 2, 2) - 0.05) / 0.05 },
  P: { partida: { orient: { fingers: [0.34, 0.42, 0.84], palm: [-0.05, -0.9, 0.43] }, shape: mano([38, 4, 5, 3], [84, 0, 6, 3], BAJO_P, BAJO_P, [20, -8, 20, 5, 5]) }, sigma: [8, 25], metas: (h) => kp(h) },
  Q: { partida: { orient: { fingers: [0.06, 0.3, 0.95], palm: [-0.2, -0.93, 0.3] }, shape: mano([84, -16, 6, 3], BAJO_P, BAJO_P, BAJO_P, [50, 25, 0, 0, 0]) }, sigma: [8, 25], metas: (h) => Math.max(0, h.hueco(1, 2) - 0.2) / 0.05 + seVeMas(h, 0.6) + Math.max(0, 0.42 - h.yema(1)[0]) / 0.05 },
  V: { partida: { orient: { fingers: [0, 1, 0.06], palm: [0.05, -0.06, 1] }, shape: mano([3, 6, 4, 2], [3, -16, 4, 2], [74, 10, 105, 58], [86, 20, 104, 40], [30, -25, 57, 22, 0]) }, sigma: [6, 15], metas: (h) => yemaEn(h, [-0.18, 0.98, 0.5]) + apoya(h, 4) },
  W: { partida: { orient: { fingers: [0.02, 1, 0.06], palm: [-0.05, -0.06, 1] }, shape: mano([3, 14, 4, 2], [3, -4, 4, 2], [3, -20, 4, 2], [70, 24, 92, 40], [28, -32, 57, 25, 5]) }, sigma: [6, 20], metas: (h) => 2 * apoya(h, 5) + Math.max(0, h.hueco(1, 5) - 0.02) / 0.03 },
  X: { partida: { orient: { fingers: [-0.18, 1, 0.12], palm: [0.93, 0.13, 0.35] }, shape: mano([12, 0, 72, 38], [90, 0, 103, 45], [92, 2, 102, 35], [93, 4, 100, 25], [32, -12, 45, 30, 20]) }, sigma: [8, 25], metas: (h) => apoya(h, 3) + yemaEn(h, [0, 0.8, 0.5]) },
  Y: { partida: { orient: { fingers: [-0.05, 1, 0.06], palm: [0, -0.06, 1] }, shape: mano([86, -12, 104, 45], [90, -4, 102, 30], [92, 0, 100, 25], [4, -20, 5, 3], [-18, 6, 0, 0, -10]) }, sigma: [5, 8], metas: () => 0 },
  Z: { partida: { orient: { fingers: [0.24, 0.93, 0.25], palm: [0.25, -0.33, 0.91] }, shape: mano([10, 5, 4, 2], [86, 0, 105, 50], [92, 2, 101, 30], [93, 4, 100, 25], [33, -8, 58, 33, 18]) }, sigma: [6, 12], metas: (h) => yemaEn(h, [0, 0.88, 0.55]) + apoya(h, 3) },
};
/** dedos abiertos en abanico, en el plano de la palma: un dedo doblado detrás de otro no cuenta */
const abanico = (h: Mano, a: Dedo, b: Dedo, g: number) => Math.max(0, g - (Math.asin(enPalmaDir(h, a)) - Math.asin(enPalmaDir(h, b))) * 57.3) / 5;
/** medio, anular y meñique uno junto al otro */
function juntas(h: Mano) { return ([[3, 4], [4, 5]] as [Dedo, Dedo][]).reduce((s, [a, b]) => s + Math.max(0, h.hueco(a, b, 2, 2) - 0.05) / 0.05, 0); }
