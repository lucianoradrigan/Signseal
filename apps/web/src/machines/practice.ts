/**
 * Máquina de práctica (XState v5): esperando → intentando → acierto | devolución. Nunca expone la confianza: solo el
 * resultado (correcto, casi, se_parecio_a_otra, necesita_ajuste, sin_evidencia) y el motivo.
 */
import type { SeenCause } from "@signseal/vision";
import { assign, setup } from "xstate";

export type Resultado = "correcto" | "casi" | "se_parecio_a_otra" | "necesita_ajuste" | "sin_evidencia";
/** `cause`: en una seña que no salió, el problema de la imagen que lo explica */
export interface Decision { resultado: Resultado; motivo?: string; parecida?: number | null; cause?: SeenCause | null }
const RANK: Record<Resultado, number> = { sin_evidencia: 0, necesita_ajuste: 1, se_parecio_a_otra: 2, casi: 3, correcto: 4 };

/** la mano se vio, pero no se pudo leer: fuera del recuadro o, con los números, de dorso o acostada */
const SEEN = new Set(["fuera_del_recuadro", "dorso", "acostada"]);
/** Entre dos resultados iguales gana el primero, salvo que solo se supiera que no había mano: verla mal puesta explica el fallo. */
export const better = (a: Decision, b: Decision | null) => !b || RANK[a.resultado] > RANK[b.resultado] || (SEEN.has(a.motivo ?? "") && b.motivo === "muestra la mano");

export interface PracticeCtx { target: number; best: Decision | null; live: Decision | null; result: Decision | null; seconds: number | null; attempts: number }
export type PracticeEv =
  | { type: "START"; target?: number } | { type: "DECISION"; d: Decision; seconds?: number } | { type: "RESULT"; d: Decision; seconds?: number }
  | { type: "NEXT"; target: number } | { type: "RETRY" } | { type: "STOP" };

export const practiceMachine = setup({
  types: { context: {} as PracticeCtx, events: {} as PracticeEv, input: {} as { target: number; timeoutMs?: number } },
  delays: { timeout: ({ context }) => (context as any).timeoutMs ?? 6000 },
  actions: {
    reset: assign({ best: null, live: null, result: null, seconds: null }),
  },
  guards: { correct: ({ event }) => (event as any).d?.resultado === "correcto" },
}).createMachine({
  id: "practice",
  context: ({ input }) => ({ target: input.target, best: null, live: null, result: null, seconds: null, attempts: 0, timeoutMs: input.timeoutMs } as PracticeCtx),
  initial: "waiting",
  states: {
    waiting: {
      on: { START: { target: "attempting", actions: [assign({ target: ({ context, event }) => event.target ?? context.target }), "reset"] } },
    },
    attempting: {
      entry: assign({ attempts: ({ context }) => context.attempts + 1 }),
      after: { timeout: { target: "feedback", actions: assign({ result: ({ context }) => context.best ?? { resultado: "sin_evidencia", motivo: "muestra la mano" } }) } },
      on: {
        DECISION: [
          { guard: "correct", target: "success", actions: assign({ result: ({ event }) => event.d, seconds: ({ event }) => event.seconds ?? null }) },
          { actions: assign({
            live: ({ event }) => event.d,
            best: ({ context, event }) => (better(event.d, context.best) ? event.d : context.best!),
          }) },
        ],
        RESULT: [
          { guard: "correct", target: "success", actions: assign({ result: ({ event }) => event.d, seconds: ({ event }) => event.seconds ?? null }) },
          { target: "feedback", actions: assign({ result: ({ event }) => event.d }) },
        ],
        STOP: "waiting",
      },
    },
    success: { on: { STOP: "waiting", NEXT: { target: "attempting", actions: [assign({ target: ({ event }) => event.target }), "reset"] }, RETRY: { target: "attempting", actions: "reset" } } },
    feedback: { on: { STOP: "waiting", NEXT: { target: "attempting", actions: [assign({ target: ({ event }) => event.target }), "reset"] }, RETRY: { target: "attempting", actions: "reset" } } },
  },
});
