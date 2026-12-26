/** Lo que dice la cámara en una práctica (§5.4 del documento de práctica manos libres). Lo dibuja `CameraStage`. */
import { reducedMotion } from "./device";

/** dónde está la mano: en el recuadro, a la vista pero fuera de él, o no se ve */
export type HandSeen = "in" | "outside" | "none";
export type StageState =
  | { kind: "nohand"; outside?: boolean }
  /** la mano está en su sitio y todavía no pasa nada */
  | { kind: "framed" }
  /** espera la mano abierta; la barra es `setHold` */
  | { kind: "ready" }
  | { kind: "looking"; item: string }
  /** la barra es `setHold` */
  | { kind: "holding" }
  | { kind: "success" }
  /** `next`: la siguiente llega sola */
  | { kind: "miss"; next?: boolean }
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
