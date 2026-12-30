import type { Handshape } from "@signseal/asl-core";

/**
 * Formas de mano que `folds` puede dar a una palabra, cuando el video la muestra y los landmarks la pierden (D-DIC-06). Ángulos en grados, como en `Handshape`.
 * Las letras son las de `tools/avatars/letras_i8.json` (una prueba lo comprueba); `1` es la forma de la Z. Escritas a mano, no medidas de ningún video:
 * `C` (mano en curva), `V2` (dos dedos doblados), `O2` (yemas juntas en punta; los ángulos salen de `audit/yemas_juntas.ts`), `5` (mano abierta), `3`, `garra` y `medio` (el dedo medio doblado hacia la palma, como en FEEL).
 * Las letras A, D, E, K, M, N, P, Q, R y T, y las tres últimas, se agregaron el 2026-12-30 para preparar candidatas (D-DIC-08), igual que `F2`, `6`, `7`, `8` y `O3`,
 * que juntan las yemas de verdad: sus ángulos salen de `audit/pinzas.ts`. `2` y `4` son dos y cuatro dedos pegados y estirados, y `2b` y `4b`, los mismos doblados desde la palma,
 * como en 13, 14 y 15 (D-DIC-09).
 */
export const FOLD_SHAPES: Record<string, Handshape> = {
  B: {fingers: {Index: [0, -18.5, 14.5, 3.5], Middle: [0, -3.5, 8, 14.5], Ring: [2, 7.5, 7, 3], Little: [-3.5, 19, 2, 1.5]}, thumb: [6, -41, 35, 35.5, 34]},
  F: {fingers: {Index: [52, 17, 72, 37.5], Middle: [6, 10, 6, 3], Ring: [4, -4, 5, 3], Little: [6, -18, 5, 3]}, thumb: [26, 37, 36.5, 37.5, -1]},
  G: {fingers: {Index: [41, 12, 19.5, 3], Middle: [87.5, -0.5, 105.5, 60], Ring: [88, 0.5, 105.5, 60], Little: [92.5, -0.5, 101, 37]}, thumb: [15.5, -6, 0, 0, -1.5]},
  H: {fingers: {Index: [39, -7, 4, 1.5], Middle: [37.5, 9.5, 5.5, 3], Ring: [72, 8, 104.5, 58.5], Little: [92.5, 6, 107.5, 50]}, thumb: [29.5, -26.5, 55.5, 21, -5]},
  I: {fingers: {Index: [78.5, 0, 106.5, 59.5], Middle: [88.5, -0.5, 105, 60], Ring: [88, 0, 104.5, 60], Little: [4, 0.5, 4, 2]}, thumb: [33.5, -8.5, 58.5, 33, 21]},
  L: {fingers: {Index: [3, -1.5, 4, 2.5], Middle: [90, -0.5, 102, 41.5], Ring: [92, 2.5, 101.5, 35.5], Little: [94.5, 1.5, 99.5, 29]}, thumb: [-20, 35.5, 0.5, -1.5, -5.5]},
  O: {fingers: {Index: [47, -4, 59.5, 40], Middle: [64, 19, 62.5, 38], Ring: [57.5, 2, 58, 36.5], Little: [46.5, 12, 50, 30.5]}, thumb: [29.5, 20, 24.5, 26, 2]},
  S: {fingers: {Index: [77.5, 0, 105.5, 60], Middle: [88, 0, 105, 60], Ring: [88.5, -0.5, 105, 59], Little: [88, -3, 105, 60]}, thumb: [33, -8, 57.5, 33, 20.5]},
  U: {fingers: {Index: [15.5, -5, 0.5, 2], Middle: [14.5, 9.5, 6, 4], Ring: [75.5, -0.5, 103.5, 58], Little: [87, -2.5, 106.5, 57.5]}, thumb: [30, -26, 56.5, 20.5, -4.5]},
  V: {fingers: {Index: [3, 6, 4, 2], Middle: [2.5, -15.5, 4, 2], Ring: [73.5, 10, 105, 58.5], Little: [94, 9.5, 107.5, 41.5]}, thumb: [30, -34, 51.5, 12, -2.5]},
  W: {fingers: {Index: [3, 14, 4, 2], Middle: [2.5, -3.5, 3.5, 2], Ring: [2.5, -20, 4, 2.5], Little: [70, 8, 91, 40]}, thumb: [26, -44.5, 59.5, 35, 7.5]},
  X: {fingers: {Index: [12, 0, 71.5, 38.5], Middle: [90, 0, 102, 46], Ring: [92.5, 2, 100, 38], Little: [95, 0.5, 98, 28]}, thumb: [32, -7, 56, 30, 29.5]},
  Y: {fingers: {Index: [86, -12, 103.5, 46.5], Middle: [90, -4, 101.5, 31.5], Ring: [92, 0, 99.5, 26.5], Little: [4, -20, 5, 3]}, thumb: [-18, 6, 0, 0, -10]},
  1: {fingers: {Index: [10, 5, 4, 2.5], Middle: [85.5, -0.5, 105, 50], Ring: [91.5, 2, 100, 31.5], Little: [93.5, 0.5, 101, 26.5]}, thumb: [33, -8, 58, 32, 18]},
  C: {fingers: {Index: [12, -4, 50, 24], Middle: [14, 0, 52, 26], Ring: [14, 3, 52, 26], Little: [14, 8, 46, 24]}, thumb: [17, 10, 0, 22, -14]},
  V2: {fingers: {Index: [12, 6, 71.5, 38.5], Middle: [12, -12, 71.5, 38.5], Ring: [73.5, 10, 105, 58.5], Little: [94, 9.5, 107.5, 41.5]}, thumb: [30, -34, 51.5, 12, -2.5]},
  O2: {fingers: {Index: [74.5, 1.5, 38.5, 14.5], Middle: [73, 1.5, 38.5, 14.5], Ring: [65.5, 3, 38.5, 14.5], Little: [50.5, 24, 38.5, 14.5]}, thumb: [33.5, 9, 1.5, 13, 5.5]},
  5: {fingers: {Index: [0, 12, 4, 2], Middle: [0, 2, 4, 2], Ring: [0, -8, 4, 2], Little: [0, -20, 4, 2]}, thumb: [-20, 35.5, 0.5, -1.5, -5.5]},
  A: {fingers: {Index: [87.5, -4.5, 104, 48], Middle: [91.5, 0, 100.5, 43], Ring: [92, 2.5, 100, 36.5], Little: [94.5, 2, 100, 30]}, thumb: [-6.5, -7.5, -0.5, 6, -0.5]},
  D: {fingers: {Index: [3, 0, 4, 2], Middle: [55, -20, 59, 35], Ring: [66, -8, 64, 36], Little: [52, 8, 63, 38]}, thumb: [30, 1.5, 29.5, 30, 16.5]},
  E: {fingers: {Index: [52, -3, 102, 55], Middle: [42, 0, 99.5, 54.5], Ring: [41, 3.5, 97.5, 54.5], Little: [42, 7.5, 99.5, 54.5]}, thumb: [17, -28.5, 45, 35, 50]},
  K: {fingers: {Index: [4.5, 0, 5, 3], Middle: [43.5, 0.5, 5, 3], Ring: [88, 7.5, 102, 37], Little: [92.5, 6.5, 108.5, 36.5]}, thumb: [12, -25.5, 11.5, 4, 6.5]},
  M: {fingers: {Index: [83, 1, 88, 37.5], Middle: [66.5, 0, 91, 40], Ring: [67.5, 1.5, 89.5, 38.5], Little: [90.5, 4, 100.5, 45.5]}, thumb: [15, -39, 53.5, 37.5, -6]},
  N: {fingers: {Index: [72, -1, 90, 37], Middle: [65, 1, 91, 40], Ring: [94, 4.5, 97, 30], Little: [95, 1, 99, 30.5]}, thumb: [7, -30.5, 35.5, 31, 9.5]},
  P: {fingers: {Index: [38, 4, 5.5, 2.5], Middle: [84, 0, 6, 3.5], Ring: [86, 2, 91.5, 35.5], Little: [86, 1.5, 92, 35]}, thumb: [19, -18, 20, 0, 11]},
  Q: {fingers: {Index: [84, -16, 5.5, 3.5], Middle: [86, 2.5, 92, 35.5], Ring: [89, 2, 94.5, 35.5], Little: [94.5, -1.5, 95.5, 35]}, thumb: [45, 17, -0.5, -0.5, 0]},
  R: {fingers: {Index: [27.5, -19.5, 4, 3], Middle: [5.5, 17.5, 9, 3.5], Ring: [76, -3.5, 104, 58], Little: [87.5, 0, 109, 58]}, thumb: [29.5, -25, 57.5, 22, -4]},
  T: {fingers: {Index: [66.5, 1.5, 82.5, 38], Middle: [95, 7.5, 107.5, 60], Ring: [88, 0, 104.5, 60], Little: [88, -1, 107.5, 60]}, thumb: [33.5, -26, 16, -15.5, -17]},
  3: {fingers: {Index: [3, 6, 4, 2], Middle: [2.5, -15.5, 4, 2], Ring: [73.5, 10, 105, 58.5], Little: [94, 9.5, 107.5, 41.5]}, thumb: [-20, 35.5, 0.5, -1.5, -5.5]},
  garra: {fingers: {Index: [15, 10, 62, 36], Middle: [15, 1, 62, 36], Ring: [15, -7, 62, 36], Little: [15, -17, 60, 34]}, thumb: [-5, 30, 10, 30, 15]},
  medio: {fingers: {Index: [0, 12, 4, 2], Middle: [62, 0, 16, 8], Ring: [0, -8, 4, 2], Little: [0, -20, 4, 2]}, thumb: [-20, 35.5, 0.5, -1.5, -5.5]},
  F2: {fingers: {Index: [52, 6, 62.5, 32], Middle: [3, 2, 4, 2], Ring: [3, -8, 4, 2], Little: [3, -18, 4, 2]}, thumb: [22.5, 14.5, 30.5, 27.5, 0]},
  6: {fingers: {Index: [3, 12, 4, 2], Middle: [3, 2, 4, 2], Ring: [3, -8, 4, 2], Little: [63.5, -8, 54, 29]}, thumb: [45, -13, 45, 42.5, 3.5]},
  7: {fingers: {Index: [3, 12, 4, 2], Middle: [3, 2, 4, 2], Ring: [63, -4, 58, 31.5], Little: [3, -18, 4, 2]}, thumb: [39.5, 2, 36, 34.5, 1.5]},
  8: {fingers: {Index: [3, 12, 4, 2], Middle: [59.5, 0, 60, 32], Ring: [3, -8, 4, 2], Little: [3, -18, 4, 2]}, thumb: [28.5, 10.5, 31.5, 31, 0.5]},
  O3: {fingers: {Index: [88, 20.5, 56.5, 28], Middle: [68, 3.5, 63.5, 31], Ring: [55.5, -1, 55.5, 30.5], Little: [62.5, -7, 47.5, 28]}, thumb: [24.5, 1, 31, 62, 13.5]},
  2: {fingers: {Index: [8, -2, 2, 2], Middle: [8, 6, 4, 3], Ring: [86, 0, 100, 45], Little: [86, 0, 100, 45]}, thumb: [-20, 35.5, 0.5, -1.5, -5.5]},
  '2b': {fingers: {Index: [68, -3, 8, 4], Middle: [68, 7, 10, 6], Ring: [86, 0, 100, 45], Little: [86, 0, 100, 45]}, thumb: [-20, 35.5, 0.5, -1.5, -5.5]},
  4: {fingers: {Index: [4, -10, 5, 2], Middle: [4, -2, 6, 4], Ring: [5, 4, 6, 3], Little: [2, 12, 6, 2]}, thumb: [-20, 35.5, 0.5, -1.5, -5.5]},
  '4b': {fingers: {Index: [66, -12, 10, 4], Middle: [66, -3, 10, 4], Ring: [66, 5, 10, 3], Little: [62, 13, 10, 3]}, thumb: [-20, 35.5, 0.5, -1.5, -5.5]},
};
