/**
 * Qué se sabe de la fidelidad de lo que muestra el avatar (I8, H5). Dos avisos distintos:
 * - "unreviewed": nadie la ha revisado todavía (sin medir, o AMARILLA: pasó solo las medidas automáticas);
 * - "low": se midió y falla (ROJA), o falló la ida y vuelta de I3 y se sigue mostrando esa misma animación.
 * Los estados salen de docs/audit/FIDELIDAD.md, copiados en fidelity.json; `fidelity.test.ts` comprueba que coincidan.
 */
import flags from "./avatarFlags.json";
import tabla from "./fidelity.json";

export type Estado = "ROJA" | "AMARILLA" | "VERDE" | "VALIDADA";
/** palabras cuyo video no muestra su seña (I8, P-21): DELETREADA se deletrea con un aviso; TITULO es un título de capítulo y no sale en Words */
export type NotShown = "spelled" | "title";
export type Fidelity = "low" | "unreviewed" | "reviewed";
/** `letters_i8` y `signs_i8`: las versiones nuevas que elige `private/i8/activos.json`; sin ese manifiesto valen las otras */
export interface FidelityTable { letters: Record<string, string>; letters_i8?: Record<string, string>; signs: Record<string, string>; signs_i8?: Record<string, string> }

const I3_SIGNS = new Set(flags.signs), I3_LETTERS = new Set(flags.letters);

/** ¿la aprobó en el modo supervisión alguien que domina ASL? Solo entonces se quita "not yet validated by a Deaf signer" (T20) */
export const isValidated = (id: string | undefined, i8 = false, t: FidelityTable = tabla): boolean => !!id && (i8 ? t.signs_i8 : t.signs)?.[id] === "VALIDADA";

/** ¿el clip de esta palabra se puede mostrar? `id`: el del clip (LP:…) */
export function notShown(id: string, i8 = false, t: FidelityTable = tabla): NotShown | null {
  const e = (i8 ? t.signs_i8 : t.signs)?.[id];
  return e === "DELETREADA" ? "spelled" : e === "TITULO" ? "title" : null;
}

/**
 * `clean`: el movimiento sale de un clip horneado y no del solver en vivo, que es lo que midió I3. Sin `id` no es una
 * referencia (p. ej. un intento propio en /replay): null, sin aviso. `i8`: es una versión nueva.
 */
export function fidelityOf(c: { kind: "sign" | "letter"; label: string; id?: string }, clean: boolean, i8 = false, t: FidelityTable = tabla): Fidelity | null {
  if (c.kind === "sign" && !c.id) return null;
  const letra = c.label.toUpperCase();
  const e = c.kind === "letter" ? (i8 ? t.letters_i8?.[letra] : t.letters[letra]) : (i8 ? t.signs_i8 : t.signs)?.[c.id!];
  if (e === undefined) return !clean && (c.kind === "letter" ? I3_LETTERS.has(letra) : I3_SIGNS.has(c.id!)) ? "low" : "unreviewed";
  if (e === "VERDE" || e === "VALIDADA") return "reviewed";
  return e === "AMARILLA" ? "unreviewed" : "low";              // un estado mal escrito avisa: nunca oculta una ROJA
}
