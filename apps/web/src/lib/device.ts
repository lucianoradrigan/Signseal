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
