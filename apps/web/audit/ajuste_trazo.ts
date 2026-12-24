/**
 * Ajusta el trazo de la Z contra el video (I8, T08; D-I8-17, punto 5). Parte de fotogramas clave escritos a mano y los mueve hasta que la yema del
 * índice y los nudillos siguen, cuadro a cuadro, lo que se ve en el video, con un freno hacia lo escrito a mano. Trabaja sobre el
 * esqueleto del contrato; el banco comprueba después sobre los avatares. El resultado sale del video: se guarda solo en private/i8.
 */
import { avatarHandPoints } from "@signseal/asl-core";
import type { Forma } from "./ajuste";
import { dist, type P3 } from "./geom";
import type { RefLetra } from "./referencia";
import { type Clave, clipTrazo, type Trazo } from "./trazo";

/** Z escrita a mano: raya hacia la derecha de quien seña, diagonal hacia abajo y a su izquierda, y raya de vuelta */
const partida = (f: Forma): Clave[] => {
  const k = (t: number, fingers: P3, palm: P3, x: number, y: number, indice: [number, number] = [0, 0]): Clave => ({ t, fingers, palm, muneca: [x, y, 0], indice });
  return [k(0, f.orient.fingers, f.orient.palm, 0, 0), k(0.14, [0, 0.95, 0.3], [0.1, -0.3, 0.95], 0, 0), k(0.28, [-0.3, 0.9, 0.3], [-0.1, -0.3, 0.95], -0.015, 0, [0, -10]), k(0.46, [0, 0.8, 0.6], [0.1, -0.6, 0.8], 0, -0.035),
    k(0.64, [0.3, 0.7, 0.65], [0.3, -0.7, 0.65], 0.01, -0.05), k(0.82, [0.1, 0.65, 0.75], [0.1, -0.75, 0.65], -0.02, -0.05, [10, 0]), k(1, [-0.1, 0.6, 0.8], [-0.1, -0.8, 0.6], -0.065, -0.05, [15, 0])];
};
/** pesos: yema en el espacio, yema y nudillos respecto a la muñeca; en largos de palma */
const YEMA = 0.05, RELATIVO = 0.12, FRENO = { dir: 0.35, muneca: 0.03, dedo: 15 };

export function ajustarZ(f: Forma, ref: RefLetra, pausa: [number, number] = [3, 5]): { trazo: Trazo; costo: number } {
  const R = ref.trazo!, n = R.length, ini = partida(f), rel = (p: number[][], j: number, k: number, L: number) => [(p[j][0] - p[k][0]) / L, (p[j][1] - p[k][1]) / L];
  const e2 = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  const libres = (c: Clave) => [c.fingers, c.palm, c.muneca, c.indice!] as number[][], sigma = [FRENO.dir, FRENO.dir, FRENO.muneca, FRENO.dedo];
  const costo = (claves: Clave[]) => {
    const H = clipTrazo("Z", f, { cuadros: n, pausa: [0, 0], claves }).map((p) => avatarHandPoints(p, "right")), L = dist(H[0][0], H[0][9]);
    let c = 0;
    for (let t = 0; t < n; t++) {
      const y = [(H[t][8][0] - H[0][8][0]) / L, (H[t][8][1] - H[0][8][1]) / L], v = [(R[t][8][0] - R[0][8][0]) / ref.palma, (R[t][8][1] - R[0][8][1]) / ref.palma];
      c += Math.sqrt(1 + e2(y, v) / YEMA ** 2) - 1;
      for (const j of [5, 8, 9, 17]) c += 0.25 * (Math.sqrt(1 + e2(rel(H[t], j, 0, L), rel(R[t], j, 0, ref.palma)) / RELATIVO ** 2) - 1);
    }
    claves.forEach((k, i) => libres(k).forEach((v, g) => v.forEach((x, q) => { c += 0.15 * ((x - libres(ini[i])[g][q]) / sigma[g]) ** 2; })));
    return c;
  };
  let X = ini, c = costo(X);
  for (const paso of [0.4, 0.2, 0.1, 0.05, 0.025]) for (let vuelta = 0; vuelta < 12; vuelta++) {
    const antes = c;
    for (let i = 1; i < X.length; i++) for (let g = 0; g < 4; g++) for (let q = 0; q < (g === 3 ? 2 : 3); q++) {
      if (g === 2 && q === 2) continue;                              // de frente no se ve cuánto se acerca la muñeca
      for (const s of [1, -1]) { const Y = structuredClone(X); libres(Y[i])[g][q] += s * paso * sigma[g]; const d = costo(Y); if (d < c - 1e-6) { X = Y; c = d; break; } }
    }
    if (antes - c < 1e-3) break;
  }
  const red = (d: number) => (x: number) => Math.round(x * 10 ** d) / 10 ** d;
  return { trazo: { cuadros: n, pausa, claves: X.map((k) => ({ t: k.t, fingers: k.fingers.map(red(3)) as P3, palm: k.palm.map(red(3)) as P3, muneca: k.muneca.map(red(4)) as P3, indice: k.indice!.map(red(1)) as [number, number] })) }, costo: c };
}
