import type { Handshape } from "@signseal/asl-core";

/**
 * Formas de mano que `folds` puede dar a una palabra, cuando el video la muestra y los landmarks la pierden (D-DIC-06). Ángulos en grados, como en `Handshape`.
 * Las letras son las de `tools/avatars/letras_i8.json` (una prueba lo comprueba); `1` es la forma de la Z. Escritas a mano, no medidas de ningún video:
 * `C` (mano en curva), `V2` (dos dedos doblados), `O2` (yemas juntas en punta; los ángulos salen de `audit/yemas_juntas.ts`) y `5` (mano abierta).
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
};
