import { LETTERS24 } from "@signseal/asl-core";
export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
export const MOTION_LETTERS = new Set(["J", "Z"]);
export const letterIndex = (l: string) => LETTERS24.indexOf(l.toUpperCase());
export const randomLetter = (exclude?: number) => {
  let i = Math.floor(Math.random() * 24);
  if (i === exclude) i = (i + 1 + Math.floor(Math.random() * 23)) % 24;
  return i;
};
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
