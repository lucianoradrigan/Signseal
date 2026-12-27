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

/**
 * Encuadre que deja practicar, pero por el que se pierde la mano (D-PN-14). `edge`: un hombro casi en el borde y sitio de sobra al otro lado. `low`: queda poco sitio debajo de los
 * hombros, que es donde van las manos. En PopSign, con un hombro en el borde se perdían 28 puntos de acierto y con la persona muy abajo, 15.
 * MediaPipe da los hombros aunque queden fuera: lo que se mira es dónde están, no si se ven.
 */
export type RoomIssue = "edge" | "low";
/** lo que tiene que quedar entre el hombro y el borde, y debajo de los hombros, en anchos de hombros */
const SIDE = 0.2, BELOW = 0.45;
/** Lo que hay al otro lado cuando de verdad está corrida: 2,2 o más. Quien llena un cuadro vertical, con un celular, deja menos de 1 y acierta igual. */
const FREE = 1;
export function roomIssue(f: Float32Array, w: number, h: number): RoomIssue | null {
  const l = (42 + 11) * 4, r = (42 + 12) * 4, a = w / h, sw = Math.hypot((f[l] - f[r]) * a, f[l + 1] - f[r + 1]);
  if (!(sw > 0)) return null;
  const left = Math.min(f[l], f[r]) * a, right = (1 - Math.max(f[l], f[r])) * a;
  if (Math.min(left, right) < SIDE * sw && Math.max(left, right) > FREE * sw) return "edge";
  return 1 - (f[l + 1] + f[r + 1]) / 2 < BELOW * sw ? "low" : null;
}

/** Por qué pudo no salir una seña cuando el problema está en la imagen y no en la seña. `hand_out`: la mano salió del cuadro; `hand_lost`: estaba dentro y no se pudo seguir. */
export type SeenCause = RoomIssue | "far" | "hand_out" | "hand_lost";
/** con más de esta parte del tramo sin mano ya pudo influir, y con más de esta otra la seña casi no se vio (D-PN-14: en la mitad que elige, 52 % de los fallos y 15 % de los aciertos) */
const PART = 0.3, MOST = 0.5;
/** `frames`: los del tramo de la seña; con `whole`, los de todo el intento, porque no hubo tramo. */
export function seenCause(frames: Float32Array[], w: number, h: number, whole = false): SeenCause | null {
  const most = (n: number, of: number) => n > of / 2, count = (f: (g: Float32Array) => boolean) => frames.reduce((n, g) => n + +f(g), 0);
  const gone = frames.filter((g) => !has(g, 0, 42)), lost = gone.length / Math.max(1, frames.length);
  if (!frames.length || lost <= PART) return null;
  for (const r of ["edge", "low"] as const) if (most(count((g) => roomIssue(g, w, h) === r), frames.length)) return r;
  if (most(count((g) => framingHolistic(g) === "far"), frames.length)) return "far";
  if (whole || lost <= MOST) return null;
  // la muñeca más alta de la pose: MediaPipe la sitúa aunque quede fuera
  const out = gone.filter((g) => { const [x, y] = [57, 58].map((k) => [g[k * 4], g[k * 4 + 1]]).sort((a, b) => a[1] - b[1])[0]; return x < 0 || x > 1 || y > 1; });
  return most(out.length, gone.length) ? "hand_out" : "hand_lost";
}
