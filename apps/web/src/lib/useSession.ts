/**
 * Sesión manos libres en una pantalla: la máquina, y lo que la empieza, la pausa o la sigue (botón, barra espaciadora, mano abierta, pestaña oculta,
 * cámara cortada). No sabe qué se practica.
 */
import { useMachine } from "@xstate/react";
import { type RefObject, useCallback, useEffect, useRef } from "react";
import { type PauseReason, phaseOf, sessionMachine, type SessionOptions, type SessionPhase } from "@/machines/session";

export const isRunning = (p: SessionPhase) => p === "countdown" || p === "attempting" || p === "success" || p === "miss";
/** en ellos la barra espaciadora ya hace algo; en un enlace, no: al llegar por una pestaña, el foco queda en ella */
const OWN_SPACE = "button, input, textarea, select, summary, [contenteditable]";

interface Options {
  /** cámara y modelos listos */
  ready: boolean;
  /** mientras es true, ni la barra espaciadora ni la mano hacen nada (se está ajustando el recuadro) */
  blocked: RefObject<boolean>;
  /** lo que se practica en la sesión que empieza; `again`: después de otra. `options`: lo que la persona pudo cambiar entre una y otra */
  items: (again: boolean) => { items: string[]; known?: boolean; options?: Partial<SessionOptions> };
  options?: Partial<SessionOptions>;
}
export function useSession({ ready, blocked, items, options }: Options) {
  const [state, send, actor] = useMachine(sessionMachine, { input: options });
  const phase = phaseOf(state.value), list = useRef(items); list.current = items;
  useEffect(() => { send({ type: ready ? "READY" : "NOT_READY" }); }, [ready, send]);

  /** empieza, pausa o sigue, según dónde esté */
  const act = useCallback((by: "button" | "hand") => {
    const p = phaseOf(actor.getSnapshot().value);
    if (p === "armed" || p === "summary") send({ type: "START", ...list.current(p === "summary") });
    else if (p === "paused") send({ type: "RESUME" });
    else if (isRunning(p)) send({ type: "PAUSE", by });
  }, [actor, send]);
  const pause = useCallback((by: PauseReason) => { const was = isRunning(phaseOf(actor.getSnapshot().value)); if (was) send({ type: "PAUSE", by }); return was; }, [actor, send]);

  useEffect(() => {                                                          // H14: con la pestaña oculta no llegan cuadros, pero los relojes seguirían
    const hide = () => { if (document.hidden) pause("hidden"); };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [pause]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      // `defaultPrevented`: con el foco en el reproductor, la barra espaciadora es suya
      if (e.code !== "Space" || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || blocked.current || (e.target as Element).closest?.(OWN_SPACE)) return;
      if (phaseOf(actor.getSnapshot().value) === "idle") return;
      e.preventDefault();                                                    // la página no se desplaza
      if (!e.repeat) act("button");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [actor, act, blocked]);

  return { state, send, actor, phase, act, pause };
}
