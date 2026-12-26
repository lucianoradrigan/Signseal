/**
 * Sesión de práctica manos libres (XState v5): cuenta 3-2-1, un intento por elemento y avance automático. Todos los tiempos son
 * `after`: se cancelan al salir del estado, así que en pausa no queda ninguno. La confianza del modelo no llega hasta aquí.
 *
 * Quien la use le manda solo cambios (`HOLD`, `LOST`, `RESULT`), no cada cuadro, y siempre con el `attemptId` que tenía el
 * cuadro al capturarse: los de otro intento se ignoran. Con metrónomo (`beats`), el reloj de la cuenta es el suyo. `practice.ts` sigue sirviendo a la prueba guiada.
 */
import { and, assign, setup } from "xstate";

export type PauseReason = "button" | "hand" | "hidden" | "camera" | "box";
export interface SessionResult {
  attemptId: number; item: string; ok: boolean;
  /** segundos hasta la primera ventana correcta; un fallo no tiene tiempo */
  seconds: number | null;
  /** segunda vuelta de uno que se falló */
  again: boolean;
  /** ya se conocía la letra antes de este intento (la eligió la persona, o una pausa cortó el anterior): su tiempo no se compara con los demás */
  known: boolean;
}
export interface SessionOptions {
  /** límite de cada intento; null, sin límite. Si la primera ventana correcta llegó antes, hay `EXTRA_MS` más para sostenerla */
  limitMs: number | null;
  successMs: number; missMs: number;
  /** los fallados vuelven una vez al final */
  retryMissed: boolean;
  /** la cuenta previa la lleva el metrónomo, con `COUNT`, y cada elemento tiene la suya: aquí no corre ningún segundero */
  beats: boolean;
}
export const SESSION_DEFAULTS: SessionOptions = { limitMs: 7000, successMs: 700, missMs: 1500, retryMissed: true, beats: false };

export interface SessionCtx {
  options: SessionOptions;
  /** cámara y modelos listos */
  ready: boolean;
  /** los pedidos y, detrás, las segundas vueltas */
  queue: string[]; asked: number; index: number;
  /** crece siempre, también de una sesión a otra */
  attemptId: number;
  /** 3, 2, 1 */
  count: number;
  seconds: number | null;
  /** el elemento actual ya se mostró: en un intento que cortó una pausa, o antes de empezar */
  known: boolean;
  /** el elemento es el mismo del intento anterior: hay que soltarlo antes de que cuente (`LetterRelease`) */
  mustRelease: boolean; previous: string | null;
  pausedBy: PauseReason | null;
  results: SessionResult[];
}
export type SessionEv =
  | { type: "READY" } | { type: "NOT_READY" }
  /** `known`: el primero ya se ve antes de empezar. `options`: lo que cambia desde esta sesión */
  | { type: "START"; items: string[]; known?: boolean; options?: Partial<SessionOptions> } | { type: "PAUSE"; by: PauseReason } | { type: "RESUME" } | { type: "STOP" }
  /** con metrónomo: pulsos de la cuenta que faltan; 0, sonó el de la primera letra */
  | { type: "COUNT"; left: number }
  /** empezó un sostén: `seconds` es el final de esa ventana correcta */
  | { type: "HOLD"; attemptId: number; seconds: number } | { type: "LOST"; attemptId: number }
  /** sostén completo, seña cerrada o, sin sostén, la primera ventana correcta */
  | { type: "RESULT"; attemptId: number; ok: boolean; seconds?: number };

export type SessionPhase = "idle" | "armed" | "countdown" | "attempting" | "success" | "miss" | "paused" | "summary";
export const phaseOf = (v: string | object) => (typeof v === "string" ? v : Object.keys(v)[0]) as SessionPhase;
export const currentItem = (c: SessionCtx): string | undefined => c.queue[c.index];

const COUNT = 3, COUNT_MS = 1000;
/** lo que se alarga el límite, como máximo, para terminar una letra que ya salió (P-ML-01) */
export const EXTRA_MS = 1000;
/** sin cuadros, un sostén no termina ni se pierde: pasado este tiempo se da por perdido */
const STALL_MS = 2000;
/** `setTimeout` no admite infinito: unos 24 días */
const NEVER = 2 ** 31 - 1;

/** salidas de `success` y `miss`. Lo que queda es el siguiente: si no hay, la sesión terminó y no hay nada que pausar */
const settled = {
  PAUSE: [{ guard: "last", target: "summary" }, { target: "paused", actions: "pausedBy" }],
  NOT_READY: [{ guard: "last", target: "summary", actions: "notReady" }, { target: "paused", actions: ["notReady", "pausedBy"] }],
  STOP: "summary",
} as const;

export const sessionMachine = setup({
  types: { context: {} as SessionCtx, events: {} as SessionEv, input: {} as Partial<SessionOptions> | undefined },
  delays: {
    second: ({ context }) => (context.options.beats ? NEVER : COUNT_MS),
    limit: ({ context }) => context.options.limitMs ?? NEVER,
    extended: ({ context }) => (context.options.limitMs === null ? NEVER : context.options.limitMs + EXTRA_MS),
    success: ({ context }) => context.options.successMs,
    miss: ({ context }) => context.options.missMs,
  },
  guards: {
    canStart: ({ context, event }) => context.ready && event.type === "START" && event.items.length > 0,
    ready: ({ context }) => context.ready,
    current: ({ context, event }) => "attemptId" in event && event.attemptId === context.attemptId,
    ok: ({ event }) => event.type === "RESULT" && event.ok,
    /** todavía no hubo ninguna ventana correcta en este intento */
    unseen: ({ context }) => context.seconds === null,
    last: ({ context }) => context.index + 1 >= context.queue.length,
    counting: ({ context }) => context.count > 1,
    beats: ({ context }) => context.options.beats,
    left: ({ event }) => event.type === "COUNT" && event.left > 0,
    hasResults: ({ context }) => context.results.length > 0,
  },
  actions: {
    ready: assign({ ready: true }),
    notReady: assign({ ready: false }),
    load: assign(({ context, event }) => (event.type === "START" ? { options: { ...context.options, ...event.options }, queue: event.items, asked: event.items.length, index: 0, known: !!event.known, results: [] } : {})),
    begin: assign(({ context: c }) => ({ attemptId: c.attemptId + 1, seconds: null, mustRelease: currentItem(c) === c.previous, previous: currentItem(c) ?? null })),
    /** manda la primera ventana correcta del intento, aunque ese sostén se pierda */
    time: assign({ seconds: ({ context, event }) => context.seconds ?? ("seconds" in event ? event.seconds : undefined) ?? null }),
    record: assign(({ context: c }, { ok }: { ok: boolean }) => {
      const item = currentItem(c)!, again = c.index >= c.asked;
      return {
        results: [...c.results, { attemptId: c.attemptId, item, ok, seconds: ok ? c.seconds : null, again, known: c.known }],
        queue: ok || again || !c.options.retryMissed ? c.queue : [...c.queue, item],
      };
    }),
    /** al salir de `success` o `miss`, por el camino que sea: el elemento ya quedó resuelto y no se repite */
    advance: assign({ index: ({ context }) => context.index + 1, known: false }),
    pausedBy: assign({ pausedBy: ({ event }) => (event.type === "PAUSE" ? event.by : event.type === "NOT_READY" ? "camera" : null) }),
    cut: assign({ known: true }),
  },
}).createMachine({
  id: "session",
  context: ({ input }) => ({
    options: { ...SESSION_DEFAULTS, ...input }, ready: false, queue: [], asked: 0, index: 0, attemptId: 0, count: COUNT, seconds: null,
    known: false, mustRelease: false, previous: null, pausedBy: null, results: [],
  }),
  initial: "idle",
  on: { READY: { actions: "ready" }, NOT_READY: { actions: "notReady" } },
  states: {
    idle: { on: { READY: { target: "armed", actions: "ready" } } },
    armed: { on: { START: { guard: "canStart", target: "countdown", actions: "load" }, NOT_READY: { target: "idle", actions: "notReady" } } },
    countdown: {
      entry: assign({ count: COUNT }),
      initial: "tick",
      states: { tick: { after: { second: [
        { guard: "counting", target: "tick", reenter: true, actions: assign({ count: ({ context }) => context.count - 1 }) },
        { target: "#session.attempting" },
      ] } } },
      on: {
        COUNT: [{ guard: and(["beats", "left"]), actions: assign({ count: ({ event }) => event.left }) }, { guard: "beats", target: "attempting" }],
        PAUSE: { target: "paused", actions: "pausedBy" }, NOT_READY: { target: "paused", actions: ["notReady", "pausedBy"] },
        STOP: [{ guard: "hasResults", target: "summary" }, { target: "armed" }],
      },
    },
    attempting: {
      entry: "begin",
      // si la primera ventana correcta ya ocurrió, el intento sigue un poco más; el tiempo que se guarda es el de esa ventana
      after: { limit: { guard: "unseen", target: "miss" }, extended: { target: "miss" } },
      initial: "looking",
      states: {
        looking: { on: { HOLD: { guard: "current", target: "holding", actions: "time" } } },
        holding: {
          after: { [STALL_MS]: "looking" },
          on: { LOST: { guard: "current", target: "looking" } },
        },
      },
      on: {
        RESULT: [{ guard: and(["current", "ok"]), target: "success", actions: "time" }, { guard: "current", target: "miss" }],
        PAUSE: { target: "paused", actions: ["pausedBy", "cut"] }, NOT_READY: { target: "paused", actions: ["notReady", "pausedBy", "cut"] },
        STOP: [{ guard: "hasResults", target: "summary" }, { target: "armed" }],
      },
    },
    success: {
      entry: { type: "record", params: { ok: true } }, exit: "advance",
      after: { success: [{ guard: "last", target: "summary" }, { guard: "beats", target: "countdown" }, { target: "attempting" }] },
      on: settled,
    },
    miss: {
      entry: { type: "record", params: { ok: false } }, exit: "advance",
      after: { miss: [{ guard: "last", target: "summary" }, { guard: "beats", target: "countdown" }, { target: "attempting" }] },
      on: settled,
    },
    paused: {
      exit: assign({ pausedBy: null }),
      on: {
        RESUME: { guard: "ready", target: "countdown" },
        STOP: [{ guard: "hasResults", target: "summary" }, { guard: "ready", target: "armed" }, { target: "idle" }],
      },
    },
    summary: { on: { START: { guard: "canStart", target: "countdown", actions: "load" } } },
  },
});
