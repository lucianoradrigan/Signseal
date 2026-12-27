/**
 * Cambios de N03 en Word practice (D-PN-14) y su interruptor. `?palabras=antes` los apaga todos y se recuerda en la pestaña; con cualquier otro valor
 * vuelven. Se lee al crear el motor: al cambiarlo, la página se carga de nuevo.
 */
import { WORDS_BEFORE, WORDS_NOW, type WordsTuning } from "@signseal/vision";

export interface WordTuning {
  engine: WordsTuning;
  /** workers de MediaPipe que se turnan los cuadros */
  lanes: number;
  /** si a este equipo le cuesta dibujar, el avatar se queda quieto mientras la persona firma */
  quiet: boolean;
  /** decir qué corregir en el encuadre, antes de empezar y cuando una seña no sale */
  advice: boolean;
}
const KEY = "signseal.palabras";
export function wordsBefore(search = location.search): boolean {
  const v = new URLSearchParams(search).get("palabras");
  try {
    if (v !== null) { if (v === "antes") sessionStorage.setItem(KEY, v); else sessionStorage.removeItem(KEY); }
    return sessionStorage.getItem(KEY) === "antes";
  } catch { return v === "antes"; }
}
/** Dos solo si sobran núcleos: cada uno ocupa el suyo, y hacen falta otros para la página, M2 y el avatar. */
const lanes = () => ((navigator.hardwareConcurrency ?? 2) >= 8 ? 2 : 1);
export const wordTuning = (): WordTuning => (wordsBefore() ? { engine: WORDS_BEFORE, lanes: 1, quiet: false, advice: false } : { engine: WORDS_NOW, lanes: lanes(), quiet: true, advice: true });
