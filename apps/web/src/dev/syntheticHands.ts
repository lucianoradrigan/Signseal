/**
 * Manos sintéticas en lugar de la cámara, solo en desarrollo: para recorrer una sesión sin una persona delante. Lo importa `useLettersEngine` detrás de
 * `import.meta.env.DEV`, y `vite.config.ts` detiene el build si este nombre aparece en él.
 *   __signsealHands(puntos)   21 puntos x, y, z seguidos, como los da MediaPipe: en [0, 1] sobre el cuadro de la cámara, sin espejo
 *   __signsealHands(null)     no se ve ninguna mano
 *   __signsealHands()         vuelve la cámara
 * Entran en el motor como si vinieran de MediaPipe: la rejilla de 30 fps, el recuadro, M1 y la sesión son los de verdad.
 */
import type { LettersEngine } from "@signseal/vision";
import { feed } from "./feed";

type Hand = number[] | null | undefined;
declare global { interface Window { __signsealHands?: (hand?: Hand) => void } }
let hand: Hand;                                                               // se conserva si el motor se crea de nuevo

export function connect(engine: LettersEngine, video: HTMLVideoElement) {
  const f = feed(engine, (t) => {
    const p = hand ? Float32Array.from(hand) : new Float32Array(63).fill(NaN);
    engine.receive({ type: "landmarks", seq: -1, ts: t, w: video.videoWidth, h: video.videoHeight, ms: 0, hand: p, handLabel: null }, t);
  });
  const set = (h?: Hand) => { hand = h; if (h !== undefined) f.on(); else f.off(); };
  window.__signsealHands = set;
  if (hand !== undefined) f.on();
  return () => { f.stop(); if (window.__signsealHands === set) delete window.__signsealHands; };
}
