/** Un reloj de 30 cuadros por segundo exactos en lugar de la cámara, para los puntos sintéticos (`syntheticHands.ts` y `syntheticBody.ts`). Solo en desarrollo. */
const STEP = 1000 / 30;

/** `frame`: manda un cuadro al motor; `t`, su hora de captura. `on` apaga la cámara y `off` la devuelve. */
export function feed(engine: { start: () => void; stop: () => void; restart: () => void }, frame: (t: number) => void) {
  let timer = 0, k = 0, t0 = 0;
  const tick = () => {
    const now = performance.now();
    if (document.hidden || now - t0 - k * STEP > 1000) k = Math.ceil((now - t0) / STEP);      // como una cámara: lo que no se vio no llega después
    // aunque el temporizador se atrase, siempre a 30 cuadros por segundo exactos
    for (; t0 + k * STEP <= now && !document.hidden; k++) frame(t0 + k * STEP);
  };
  const stop = () => { clearInterval(timer); timer = 0; };
  return {
    stop,
    on: () => { if (timer) return; engine.stop(); engine.restart(); t0 = performance.now(); k = 0; timer = window.setInterval(tick, STEP); },
    off: () => { if (timer) { stop(); engine.restart(); engine.start(); } },
  };
}
