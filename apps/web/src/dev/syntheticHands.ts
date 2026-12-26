/**
 * Manos sintéticas en lugar de la cámara, solo en desarrollo: para recorrer una sesión sin una persona delante. Lo importa `useLettersEngine` detrás de
 * `import.meta.env.DEV`, y `vite.config.ts` detiene el build si este nombre aparece en él.
 *   __signsealHands(puntos)   21 puntos x, y, z seguidos, como los da MediaPipe: en [0, 1] sobre el cuadro de la cámara, sin espejo
 *   __signsealHands(null)     no se ve ninguna mano
 *   __signsealHands()         vuelve la cámara
 * Entran en el motor como si vinieran de MediaPipe: la rejilla de 30 fps, el recuadro, M1 y la sesión son los de verdad.
 */
import type { LettersEngine } from "@signseal/vision";

type Hand = number[] | null | undefined;
declare global { interface Window { __signsealHands?: (hand?: Hand) => void } }
const STEP = 1000 / 30;
let hand: Hand;                                                               // se conserva si el motor se crea de nuevo

export function connect(engine: LettersEngine, video: HTMLVideoElement) {
  let timer = 0, k = 0, t0 = 0;
  const tick = () => {
    const now = performance.now();
    if (document.hidden || now - t0 - k * STEP > 1000) k = Math.ceil((now - t0) / STEP);      // como una cámara: lo que no se vio no llega después
    // aunque el temporizador se atrase, siempre a 30 cuadros por segundo exactos
    for (; t0 + k * STEP <= now && !document.hidden; k++) {
      const p = hand ? Float32Array.from(hand) : new Float32Array(63).fill(NaN);
      engine.receive({ type: "landmarks", seq: -1, ts: t0 + k * STEP, w: video.videoWidth, h: video.videoHeight, ms: 0, hand: p, handLabel: null }, t0 + k * STEP);
    }
  };
  const start = () => { if (timer) return; engine.stop(); engine.restart(); t0 = performance.now(); k = 0; timer = window.setInterval(tick, STEP); };
  const stop = () => { clearInterval(timer); timer = 0; };
  const set = (h?: Hand) => { hand = h; if (h !== undefined) start(); else if (timer) { stop(); engine.restart(); engine.start(); } };
  window.__signsealHands = set;
  if (hand !== undefined) start();
  return () => { stop(); if (window.__signsealHands === set) delete window.__signsealHands; };
}
