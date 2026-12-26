/**
 * Indicador de encuadre en vivo. Letras: mano visible. Palabras y turnos (D1): cara, torso (hombros) y manos.
 * Solo se miran presencia y tamaño; los puntos de la cara no se usan para nada más (sin biometría).
 */
export type FramingIssue = "ok" | "hand" | "face" | "torso" | "far";
const has = (f: Float32Array, from: number, to: number) => { for (let k = from; k < to; k++) if (f[k * 4] === f[k * 4]) return true; return false; };

export function framingHolistic(f: Float32Array): FramingIssue {
  if (!has(f, 67, 132)) return "face";
  const l = 42 + 11, r = 42 + 12;
  if (f[l * 4] !== f[l * 4] || f[r * 4] !== f[r * 4]) return "torso";
  const sw = Math.hypot(f[l * 4] - f[r * 4], f[l * 4 + 1] - f[r * 4 + 1]);
  if (sw < 0.12) return "far";
  if (!has(f, 0, 42)) return "hand";
  return "ok";
}
export function framingHand(hand: Float32Array): FramingIssue {
  return hand[0] === hand[0] ? "ok" : "hand";
}

/** Hasta dónde llega la zona en que el segmentador busca señas: un ancho de hombros por debajo de ellos (`y_zone` = 1 en `asl-core`). */
const ZONE = 1;
/** ¿Hay alguna mano en esa zona? Si ya está ahí al empezar un intento, el segmentador abre una seña que nadie hizo. Sin hombros, cualquier mano cuenta. */
export function handsUp(f: Float32Array, w: number, h: number): boolean {
  const l = 42 + 11, r = 42 + 12, a = w / h;
  const floor = (f[l * 4 + 1] + f[r * 4 + 1]) / 2 + ZONE * Math.hypot((f[l * 4] - f[r * 4]) * a, f[l * 4 + 1] - f[r * 4 + 1]);
  return [0, 21].some((k) => f[k * 4] === f[k * 4] && !(f[k * 4 + 1] >= floor));
}
