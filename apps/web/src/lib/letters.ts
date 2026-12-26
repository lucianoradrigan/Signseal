import { LETTERS24 } from "@signseal/asl-core";
export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
/** letras con movimiento: aviso del reproductor y guía de "What to watch" (el avatar traza la letra en el aire) */
export const LETTER_MOTION: Record<string, { note: string; palm: string; movement: string }> = {
  J: { note: "Moving letter: the little finger traces a J", palm: "Toward the viewer, then turns toward the body", movement: "The little finger traces a J: down, then hooks and rises" },
  Z: { note: "Moving letter: the index finger traces a Z", palm: "Down and toward the viewer", movement: "The index finger traces a Z: across, diagonally down, across" },
};
export const MOTION_LETTERS = new Set(Object.keys(LETTER_MOTION));
export const letterIndex = (l: string) => LETTERS24.indexOf(l.toUpperCase());
export const randomLetter = (exclude?: number) => {
  let i = Math.floor(Math.random() * 24);
  if (i === exclude) i = (i + 1 + Math.floor(Math.random() * 23)) % 24;
  return i;
};
/** Letras de una sesión: distintas y al azar; `first`, si se da, va la primera. */
export function sessionLetters(n: number, first?: string): string[] {
  const rest = LETTERS24.filter((l) => l !== first);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return (first ? [first, ...rest] : rest).slice(0, n);
}
/** watch_pairs del manifiesto → pista según la letra pedida y la parecida */
export function watchHint(target: string, other?: string): "IY" | "MN" | "DCO" | null {
  const p = new Set([target, other].filter(Boolean) as string[]);
  if (p.has("I") && (p.has("Y") || target === "I" || target === "Y")) return "IY";
  if (p.has("M") || p.has("N")) return (p.has("M") && p.has("N")) || !other ? "MN" : null;
  if (p.has("D") && (p.has("C") || p.has("O"))) return "DCO";
  return null;
}
/** palabras de práctica de deletreo (solo letras estáticas; sin J ni Z) */
export const SPELL_WORDS = ["CAT", "DOG", "SUN", "BOOK", "HELLO", "WATER", "FRIEND", "HOME", "BLUE", "MILK", "TREE", "FISH",
  "MOTHER", "FATHER", "SCHOOL", "APPLE", "HAPPY", "COFFEE", "PIANO", "TEACHER"];
/** Aviso previo (I2.3) cuando la letra pedida es de un watch_pair del manifiesto: I/Y, M/N, D (vs C/O). */
export function watchPairFor(target: string): "IY" | "MN" | "DCO" | null {
  return target === "I" || target === "Y" ? "IY" : target === "M" || target === "N" ? "MN" : target === "D" ? "DCO" : null;
}
