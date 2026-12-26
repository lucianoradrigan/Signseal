/**
 * Una persona sintética en lugar de la cámara, solo en desarrollo: lo mismo que `syntheticHands.ts`, para Word practice. `vite.config.ts` detiene el build
 * si este nombre aparece en él.
 *   __signsealBody(cuadros)   los hace una vez, a 30 por segundo, y se queda en el último. Cada uno, 132 puntos x, y, z, visibilidad seguidos, como los da
 *                             MediaPipe Holistic: en [0, 1] sobre el cuadro de la cámara, sin espejo; NaN, lo que no se ve
 *   __signsealBody(null)      no hay nadie
 *   __signsealBody()          vuelve la cámara
 * Entran en el motor como si vinieran de MediaPipe: la rejilla de 30 fps, el segmentador, M2 y la sesión son los de verdad.
 */
import type { WordsEngine } from "@signseal/vision";
import { feed } from "./feed";

type Frames = number[][] | null | undefined;
declare global { interface Window { __signsealBody?: (frames?: Frames) => void } }
let frames: Frames, next = 0;                                                 // se conservan si el motor se crea de nuevo

export function connect(engine: WordsEngine, video: HTMLVideoElement) {
  const f = feed(engine, (t) => {
    const x = frames?.length ? frames[Math.min(next++, frames.length - 1)] : null;
    engine.receive({ type: "landmarks", seq: -1, ts: t, w: video.videoWidth, h: video.videoHeight, ms: 0, frame: x ? Float32Array.from(x) : new Float32Array(528).fill(NaN), handLabel: null });
  });
  const set = (x?: Frames) => { frames = x; next = 0; if (x !== undefined) f.on(); else f.off(); };
  window.__signsealBody = set;
  if (frames !== undefined) f.on();
  return () => { f.stop(); if (window.__signsealBody === set) delete window.__signsealBody; };
}
