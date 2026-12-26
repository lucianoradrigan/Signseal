import { reducedMotion } from "./device";

const token = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
/** "200ms" o ".2s" (así la deja el build) → ms */
export const toMs = (x: string) => (/ms$/.test(x) ? parseFloat(x) : parseFloat(x) * 1000) || 0;
/** Fundido corto de algo que cambió por dentro, como un lienzo o la página. Solo opacidad; con "reducir movimiento", el cambio es instantáneo. */
export function fade(e?: Element | null) {
  if (e && !reducedMotion()) e.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: toMs(token("--dur-base")), easing: token("--ease-out") });
}
