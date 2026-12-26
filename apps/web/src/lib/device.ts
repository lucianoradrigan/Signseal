/** Señales del dispositivo para D2 (datos móviles) y D3 (sin palabras en teléfono). */
export function isPhoneLike(): boolean {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const small = Math.min(screen.width, screen.height) < 600;
  return coarse && small;
}
export function isPortraitCamera(track?: MediaStreamTrack | null): boolean {
  const s = track?.getSettings();
  if (s?.width && s?.height) return s.height > s.width;
  return matchMedia("(orientation: portrait)").matches && isPhoneLike();
}
export function meteredConnection(): boolean {
  const c = (navigator as any).connection;
  return !!c && (c.saveData === true || c.type === "cellular" || /(^|-)2g|3g/.test(c.effectiveType ?? ""));
}
export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** ¿se ve este elemento, aunque sea en parte? Ni plegado, ni invisible, ni fuera de la ventana */
export function onScreen(e: Element | null): boolean {
  if (!e?.checkVisibility({ visibilityProperty: true })) return false;
  const b = e.getBoundingClientRect();
  return b.width > 0 && b.height > 0 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth;
}
