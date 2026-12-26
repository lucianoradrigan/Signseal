/** Lo que dice la cámara en una práctica (§5.4 del documento de práctica manos libres). Lo dibuja `CameraStage`. */
import { reducedMotion } from "./device";
import type { SessionPhase } from "@/machines/session";

/** dónde está la mano: en el recuadro, a la vista pero fuera de él, o no se ve */
export type HandSeen = "in" | "outside" | "none";
export type StageState =
  | { kind: "nohand"; outside?: boolean }
  /** la mano está en su sitio y todavía no pasa nada */
  | { kind: "framed" }
  /** espera la mano abierta; la barra es `setHold`. `again`: ya terminó una sesión */
  | { kind: "ready"; again?: boolean }
  /** 3-2-1 */
  | { kind: "count" }
  /** `release`: es la misma letra de antes y todavía no se soltó */
  | { kind: "looking"; item: string; release?: boolean }
  /** la barra es `setHold` */
  | { kind: "holding" }
  | { kind: "success" }
  /** `next`: la siguiente llega sola. `word`: en una palabra, cuántas letras salieron y cuántas son */
  | { kind: "miss"; next?: boolean; word?: [number, number] }
  | { kind: "paused" };
export type StageKind = StageState["kind"];

/** Avance de la barra, de 0 a 1, en el elemento de `stageRef`: una variable CSS, para no renderizar React en cada cuadro. Con "reducir movimiento", por cuartos. */
export function setHold(stage: HTMLElement | null, v: number) {
  const x = Math.min(1, Math.max(0, v));
  stage?.style.setProperty("--hold", String(reducedMotion() ? Math.floor(x * 4) / 4 : x));
}

/** Estado de una práctica de letras: durante el intento manda la mano; el resultado se queda hasta el siguiente. */
export function letterStage(phase: "idle" | "attempt" | "success" | "miss", seen: HandSeen | null, item: string, next = false): StageState | null {
  if (phase === "success") return { kind: "success" };
  if (phase === "miss") return { kind: "miss", next };
  if (!seen) return null;                                                    // la cámara todavía no dio ningún cuadro
  if (seen !== "in") return { kind: "nohand", outside: seen === "outside" };
  return phase === "attempt" ? { kind: "looking", item } : { kind: "framed" };
}

/** Lo mismo en una sesión manos libres. `last`: no viene otra detrás. */
export function sessionStage({ phase, holding, item, release, last }: { phase: SessionPhase; holding: boolean; item: string; release: boolean; last: boolean }, seen: HandSeen | null): StageState | null {
  if (!seen) return null;
  switch (phase) {
    case "idle": return letterStage("idle", seen, item);
    // fuera del recuadro la mano abierta tampoco cuenta, y hay que saberlo para poder empezar
    case "armed": case "summary": return seen === "outside" ? { kind: "nohand", outside: true } : { kind: "ready", again: phase === "summary" };
    case "countdown": return { kind: "count" };
    case "paused": return { kind: "paused" };
    case "success": case "miss": return letterStage(phase, seen, item, !last);
    case "attempting": return holding ? { kind: "holding" } : seen === "in" ? { kind: "looking", item, release } : letterStage("attempt", seen, item);
  }
}

/**
 * Lo mismo cuando cada elemento es una palabra: durante el intento manda la letra que toca. `ok`: esa letra ya salió y espera al pulso siguiente.
 * `signed`: letras que salieron y total, para decir cómo quedó la palabra.
 */
export function spellStage(s: { phase: SessionPhase; letter: string; ok: boolean; release: boolean; last: boolean; signed: [number, number] }, seen: HandSeen | null): StageState | null {
  if (s.phase === "attempting" && s.ok && seen) return { kind: "success" };
  const x = sessionStage({ phase: s.phase, holding: false, item: s.letter, release: s.release, last: s.last }, seen);
  return x?.kind === "miss" ? { ...x, word: s.signed } : x;
}
