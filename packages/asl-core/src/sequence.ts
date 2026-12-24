/**
 * Secuencias para el reproductor Texto → Seña (I2.2): clips [T,132,4], transiciones interpoladas y keyframes.
 * Funciones puras; el reproductor (three.js) solo dibuja.
 */
import { K } from "./layout";
import { HAND_SIZE, NEUTRAL_FACE, NEUTRAL_POSE, SPELL_WRIST } from "./neutral";

export type Frames = Float32Array;            // T × 132 × 4
export const FR = K * 4;
export const nFrames = (f: Frames) => f.length / FR;

/** Cuerpo neutro con la mano dominante en `hand` (21×3, coordenadas de imagen del alfabeto) en posición de deletreo. */
export function letterFrame(hand: number[][] | null, handAspect = 1): Float32Array {
  const f = new Float32Array(FR).fill(NaN);
  NEUTRAL_POSE.forEach((p, j) => f.set([p[0], p[1], p[2], 1], (42 + j) * 4));
  NEUTRAL_FACE.forEach((p, j) => f.set([p[0], p[1], p[2], 1], (67 + j) * 4));
  // brazo derecho (de la persona; slot 21–41, lado izquierdo de la imagen) hacia la posición de deletreo
  const [wx, wy] = SPELL_WRIST;
  const sh = NEUTRAL_POSE[12];
  f.set([wx, wy, NEUTRAL_POSE[16][2], 1], (42 + 16) * 4);                                        // muñeca
  f.set([(sh[0] + wx) / 2 - 0.06, (sh[1] + wy) / 2 + 0.17, NEUTRAL_POSE[14][2], 1], (42 + 14) * 4);  // codo, abajo y afuera
  for (const k of [18, 20, 22]) f.set([wx, wy - 0.03, NEUTRAL_POSE[16][2], 1], (42 + k) * 4);
  if (hand) {
    const dx = (hand[9][0] - hand[0][0]) * handAspect, dy = hand[9][1] - hand[0][1];
    const s = HAND_SIZE / Math.max(1e-6, Math.hypot(dx, dy));
    hand.forEach((p, j) => f.set([wx + (p[0] - hand[0][0]) * handAspect * s, wy + (p[1] - hand[0][1]) * s, (p[2] - hand[0][2]) * s, 1], (21 + j) * 4));
  }
  return f;
}

/** n frames iguales (una letra sostenida) */
export function holdClip(frame: Float32Array, n: number): Frames {
  const out = new Float32Array(n * FR);
  for (let t = 0; t < n; t++) out.set(frame, t * FR);
  return out;
}

/** Interpolación lineal punto a punto entre dos frames; si falta en un lado se usa el otro; si falta en ambos, NaN. */
export function lerpFrame(a: Float32Array, b: Float32Array, w: number): Float32Array {
  const o = new Float32Array(FR);
  for (let k = 0; k < K; k++) {
    const ia = a[k * 4] === a[k * 4], ib = b[k * 4] === b[k * 4];
    for (let c = 0; c < 4; c++) {
      const i = k * 4 + c;
      o[i] = ia && ib ? a[i] + (b[i] - a[i]) * w : ia ? a[i] : ib ? b[i] : NaN;
    }
  }
  return o;
}

/** cuadros por segundo de la línea de tiempo del reproductor (a 1×) */
export const PLAYER_FPS = 30;

/**
 * Lleva un clip grabado a `fps` a la línea de tiempo del reproductor sin cambiar su duración (I8, H1): el cuadro i del
 * resultado es el instante i / PLAYER_FPS del video, interpolado entre sus dos cuadros vecinos. Sin `fps` se supone que
 * ya está a 30. Si el desfase de todo el clip es menor que medio cuadro (29,97 fps) devuelve el mismo clip (D-I8-06).
 */
export function resampleFps(f: Frames, fps?: number): Frames {
  const T = nFrames(f);
  if (T <= 1 || !fps || !Number.isFinite(fps) || fps < 0) return f;
  const span = ((T - 1) * PLAYER_FPS) / fps;                 // último cuadro del video, en cuadros del reproductor
  if (Math.abs(span - (T - 1)) < 0.5) return f;
  const n = Math.round(span) + 1, out = new Float32Array(n * FR);
  const at = (i: number) => f.subarray(i * FR, (i + 1) * FR);
  for (let i = 0; i < n; i++) {
    const x = Math.min(T - 1, (i * fps) / PLAYER_FPS), a = Math.floor(x + 1e-6), w = x - a;
    out.set(w < 1e-6 ? at(a) : lerpFrame(at(a), at(a + 1), w), i * FR);
  }
  return out;
}

export interface TimelineSegment { start: number; end: number; clip: number; transition: boolean }
/**
 * Une los clips con transiciones de `trans` frames (≈ 0,2–0,3 s a 30 fps) interpoladas entre el último frame de un clip
 * y el primero del siguiente. Devuelve los frames y los tramos (clip o transición) en frames del resultado.
 * `rest`: frames que se añaden antes del primer clip y después del último, para subir y bajar el brazo sin quitarles tiempo
 * (I8, T09). Son tramos de transición de ese clip; aquí repiten su primer o último frame.
 */
export function buildTimeline(clips: Frames[], trans = 8, rest: { in: number; out: number } = { in: 0, out: 0 }): { frames: Frames; segments: TimelineSegment[] } {
  const parts: Float32Array[] = [];
  const segments: TimelineSegment[] = [];
  let t = 0;
  const hold = (f: Float32Array, n: number, clip: number) => {
    if (n <= 0) return;
    for (let k = 0; k < n; k++) parts.push(f);
    segments.push({ start: t, end: t + n, clip, transition: true });
    t += n;
  };
  if (clips.length) hold(clips[0].subarray(0, FR), rest.in, 0);
  clips.forEach((c, i) => {
    if (i > 0 && trans > 0) {
      const prev = clips[i - 1], a = prev.subarray(prev.length - FR), b = c.subarray(0, FR);
      for (let k = 1; k <= trans; k++) parts.push(lerpFrame(a, b, k / (trans + 1)));
      segments.push({ start: t, end: t + trans, clip: i, transition: true });
      t += trans;
    }
    parts.push(c);
    const n = nFrames(c);
    segments.push({ start: t, end: t + n, clip: i, transition: false });
    t += n;
  });
  if (clips.length) { const u = clips[clips.length - 1]; hold(u.subarray(u.length - FR), rest.out, clips.length - 1); }
  const frames = new Float32Array(t * FR);
  let o = 0;
  for (const p of parts) { frames.set(p, o); o += p.length; }
  return { frames, segments };
}

/**
 * Keyframes de una seña (inicio, medio, fin) a partir de la velocidad de las manos: recorrido acumulado de las dos
 * muñecas y las puntas de los dedos; inicio/medio/fin = primer frame con el 5 %, 50 % y 95 % del recorrido. Si las
 * manos no se mueven (letra sostenida), el inicio es 0, el medio T/2 y el fin T−1.
 */
export function keyframes(f: Frames): [number, number, number] {
  const T = nFrames(f);
  if (T <= 1) return [0, 0, 0];
  const pts = [0, 4, 8, 12, 16, 20].flatMap((j) => [j, 21 + j]);
  const cum = [0];
  for (let t = 1; t < T; t++) {
    let s = 0, n = 0;
    for (const k of pts) {
      const a = ((t - 1) * K + k) * 4, b = (t * K + k) * 4;
      if (f[a] === f[a] && f[b] === f[b]) { s += Math.hypot(f[b] - f[a], f[b + 1] - f[a + 1]); n++; }
    }
    cum.push(cum[t - 1] + (n ? s / n : 0));
  }
  const total = cum[T - 1];
  if (total < 1e-4) return [0, Math.floor((T - 1) / 2), T - 1];
  const at = (q: number) => cum.findIndex((c) => c >= q * total);
  return [at(0.05), at(0.5), at(0.95)];
}
