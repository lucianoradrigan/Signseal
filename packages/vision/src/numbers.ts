/**
 * Números 1 a 9 sobre los 21 puntos de la mano (N09; criterios y medidas en D-PN-20 y docs/audit/09_NUMEROS_CAMARA.md). M1 no los conoce. Es una red de una capa
 * oculta, aprendida de ASL-HG (CC BY 4.0) con tools/audit/numeros_camara.py; corre aquí mismo, sin ONNX. Solo se midió con la palma hacia la cámara.
 */
import { type HandReader, MOTIVO_ACOSTADA, MOTIVO_DORSO } from "./letters";
import NET from "./numbers.weights.json";

export interface NumberNet { w1: number[][]; b1: number[]; w2: number[][]; b2: number[] }
/** en el orden de las salidas de la red; la décima es "ninguno de estos" */
export const NUMBERS9 = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

/**
 * Los que se piden. El 1 no llegó a la meta (78 % de 80, y nunca con el pulgar al lado del índice: D-PN-20.16); la red lo conoce, así que un 1 en lugar de otro número no
 * da verde. Para volver a pedirlo, después de medirlo con manos nuevas, se añade aquí.
 */
export const CHECKED_NUMBERS = NUMBERS9.slice(1);

/** ¿la cámara ve el dorso? Por el lado en que quedan los nudillos del índice y del meñique; pasa a dorso cuando la mano gira más allá del canto */
export function showsBack(H: number[][], left: boolean): boolean {
  const [w, a, b] = [H[0], H[5], H[17]], area = (a[0] - w[0]) * (b[1] - w[1]) - (a[1] - w[1]) * (b[0] - w[0]);
  return (left ? -area : area) > 0;
}
/** ¿está a más de 45° de la vertical? La red recibe la palma enderezada, y acostada una G sería un 1 (D-PN-20.13) */
export const isTilted = (H: number[][]): boolean => Math.abs(H[9][0] - H[0][0]) > H[0][1] - H[9][1];
/** La mano como la recibe la red: la izquierda reflejada, la muñeca en el origen, la palma vertical y de largo 1. 20 puntos × 3; igual que `entrada` en numeros_camara.py */
export function numberInput(H: number[][], left: boolean): number[] {
  const s = left ? -1 : 1, [x0, y0, z0] = H[0], mx = s * (H[9][0] - x0), my = H[9][1] - y0, mz = H[9][2] - z0;
  const flat = Math.hypot(mx, my) || 1e-6, size = Math.hypot(mx, my, mz) || 1e-6, c = -my / flat, n = mx / flat;       // gira la palma hacia arriba (−y)
  return H.slice(1).flatMap((p) => { const x = s * (p[0] - x0), y = p[1] - y0; return [(c * x + n * y) / size, (c * y - n * x) / size, (p[2] - z0) / size]; });
}
/** probabilidad de cada número y de "ninguno" */
export function numberProbs(H: number[][], left: boolean, net: NumberNet = NET): Float32Array {
  const x = numberInput(H, left), layer = (W: number[][], b: number[], v: number[]) => W.map((w, i) => w.reduce((t, k, j) => t + k * v[j], b[i]));
  const z = layer(net.w2, net.b2, layer(net.w1, net.b1, x).map((v) => Math.max(0, v))), top = Math.max(...z), e = z.map((v) => Math.exp(v - top)), sum = e.reduce((a, b) => a + b, 0);
  return Float32Array.from(e, (v) => v / sum);
}
/** para `LettersEngine`: con la mano de dorso o acostada no se lee nada, y se dice por qué */
export const readNumber = (H: number[][], left: boolean, net: NumberNet = NET) => (showsBack(H, left) ? MOTIVO_DORSO : isTilted(H) ? MOTIVO_ACOSTADA : numberProbs(H, left, net)) satisfies ReturnType<HandReader>;
