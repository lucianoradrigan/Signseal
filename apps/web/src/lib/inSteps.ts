/** deja pasar lo que la página tenga pendiente. Un `setTimeout` espera 4 ms cada vez, y un segundo entero con la pestaña atrás */
export const breathe = () => new Promise<void>((res) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); res(); }; c.port2.postMessage(0); });

/** corre una cuenta larga en trozos de `ms`. Devuelve `false` si dejó de hacer falta a mitad (D-I8-88) */
export async function inSteps(work: Iterator<unknown>, wanted: () => boolean, ms = 12): Promise<boolean> {
  for (;;) {
    const until = performance.now() + ms;
    do { if (work.next().done) return wanted(); } while (performance.now() < until);
    await breathe(); if (!wanted()) return false;
  }
}
