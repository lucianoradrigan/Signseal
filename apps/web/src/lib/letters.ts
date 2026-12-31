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
/** Lo que se practica en una sesión: `n` distintos de la lista y al azar; `first`, si se da, va el primero, aunque no esté en ella. */
export function sessionItems(list: readonly string[], n: number, first?: string): string[] {
  const rest = list.filter((l) => l !== first);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return (first ? [first, ...rest] : rest).slice(0, n);
}
export const sessionLetters = (n: number, first?: string) => sessionItems(LETTERS24, n, first);
/** watch_pairs del manifiesto → pista según la letra pedida y la parecida */
export type Hint = "IY" | "MN" | "DCO" | Placed;
/** Letras que dependen de cómo se ponga la mano ante la cámara: su indicación se ve también durante el intento (D-ML-16 y D-ML-18) */
export type Placed = "G" | "H" | "O" | "P";
export const placed = (l: string): l is Placed => /^[GHOP]$/.test(l);
/** Letras que de frente el detector no ve bien, y cuánto hay que girar la mano hacia el centro del cuerpo, en radianes (D-ML-16) */
export const SIDEWAYS: Record<string, number> = { P: Math.PI / 4.5, O: Math.PI / 9 };
export function watchHint(target: string, other?: string): Hint | null {
  if (placed(target)) return target;
  const p = new Set([target, other].filter(Boolean) as string[]);
  if (p.has("I") && (p.has("Y") || target === "I" || target === "Y")) return "IY";
  if (p.has("M") || p.has("N")) return (p.has("M") && p.has("N")) || !other ? "MN" : null;
  if (p.has("D") && (p.has("C") || p.has("O"))) return "DCO";
  return null;
}
/** ¿se puede practicar esta palabra? De 2 a 10 letras, sin J ni Z, que se mueven */
export const canSpell = (w: string) => /^[A-IK-Y]{2,10}$/.test(w);
/** palabras de práctica de deletreo (solo letras estáticas; sin J ni Z) */
export const SPELL_WORDS = ["CAT", "DOG", "SUN", "BOOK", "HELLO", "WATER", "FRIEND", "HOME", "BLUE", "MILK", "TREE", "FISH",
  "MOTHER", "FATHER", "SCHOOL", "APPLE", "HAPPY", "COFFEE", "PIANO", "TEACHER"];
/** Aviso previo (I2.3) cuando la letra pedida es de un watch_pair del manifiesto: I/Y, M/N, D (vs C/O). */
export function watchPairFor(target: string): Hint | null {
  return placed(target) ? target : target === "I" || target === "Y" ? "IY" : target === "M" || target === "N" ? "MN" : target === "D" ? "DCO" : null;
}
