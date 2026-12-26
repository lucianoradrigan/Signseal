/** Máquina de sesión (M02): cada transición de §5.3 con reloj simulado, sin doble disparo, sin intentos viejos y sin relojes en pausa. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Actor, createActor } from "xstate";
import { currentItem, EXTRA_MS, type PauseReason, type SessionEv, sessionMachine, type SessionOptions } from "@/machines/session";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

type S = Actor<typeof sessionMachine>;
const abrir = (o?: Partial<SessionOptions>): S => createActor(sessionMachine, { input: o }).start();
const estado = (a: S) => { const v = a.getSnapshot().value; return typeof v === "string" ? v : Object.entries(v).map(([k, w]) => (k === "countdown" ? k : `${k}.${w}`))[0]; };
const ctx = (a: S) => a.getSnapshot().context;
const pasa = (ms: number) => vi.advanceTimersByTime(ms);
const relojes = () => vi.getTimerCount();
/** lista y con la cuenta en marcha */
const empezar = (a: S, items = ["F", "A", "B"]) => { a.send({ type: "READY" }); a.send({ type: "START", items }); return a; };
const intentar = (a: S, items?: string[]) => { empezar(a, items); pasa(3000); return a; };
const hold = (a: S, seconds = 1.2, attemptId = ctx(a).attemptId) => a.send({ type: "HOLD", attemptId, seconds });
const lost = (a: S, attemptId = ctx(a).attemptId) => a.send({ type: "LOST", attemptId });
const result = (a: S, ok = true, attemptId = ctx(a).attemptId, seconds?: number) => a.send({ type: "RESULT", ok, attemptId, seconds });
const acertar = (a: S, seconds = 1.2) => { hold(a, seconds); pasa(400); result(a); };

/** cómo llegar a cada estado; el elemento en curso no es el último */
const LLEGAR: Record<string, () => S> = {
  idle: () => abrir(),
  armed: () => { const a = abrir(); a.send({ type: "READY" }); return a; },
  countdown: () => empezar(abrir()),
  "attempting.looking": () => intentar(abrir()),
  "attempting.holding": () => { const a = intentar(abrir()); hold(a); return a; },
  success: () => { const a = intentar(abrir()); acertar(a); return a; },
  miss: () => { const a = intentar(abrir()); pasa(7000); return a; },
  paused: () => { const a = intentar(abrir()); a.send({ type: "PAUSE", by: "button" }); return a; },
  summary: () => { const a = intentar(abrir(), ["F"]); acertar(a); pasa(700); return a; },
};
const EVENTOS: Record<string, (a: S) => SessionEv> = {
  READY: () => ({ type: "READY" }), NOT_READY: () => ({ type: "NOT_READY" }), START: () => ({ type: "START", items: ["C"] }), "START vacío": () => ({ type: "START", items: [] }),
  PAUSE: () => ({ type: "PAUSE", by: "button" }), RESUME: () => ({ type: "RESUME" }), STOP: () => ({ type: "STOP" }),
  HOLD: (a) => ({ type: "HOLD", attemptId: ctx(a).attemptId, seconds: 1 }), LOST: (a) => ({ type: "LOST", attemptId: ctx(a).attemptId }),
  "RESULT bien": (a) => ({ type: "RESULT", attemptId: ctx(a).attemptId, ok: true }), "RESULT mal": (a) => ({ type: "RESULT", attemptId: ctx(a).attemptId, ok: false }),
  "HOLD viejo": (a) => ({ type: "HOLD", attemptId: ctx(a).attemptId - 1, seconds: 1 }), "LOST viejo": (a) => ({ type: "LOST", attemptId: ctx(a).attemptId - 1 }),
  "RESULT viejo": (a) => ({ type: "RESULT", attemptId: ctx(a).attemptId - 1, ok: true }),
};
/** a dónde lleva cada evento; lo que no está aquí no cambia nada */
const TABLA: Record<string, Partial<Record<keyof typeof EVENTOS, string>>> = {
  idle: { READY: "armed" },
  armed: { NOT_READY: "idle", START: "countdown" },
  countdown: { NOT_READY: "paused", PAUSE: "paused", STOP: "armed" },
  "attempting.looking": { NOT_READY: "paused", PAUSE: "paused", STOP: "armed", HOLD: "attempting.holding", "RESULT bien": "success", "RESULT mal": "miss" },
  "attempting.holding": { NOT_READY: "paused", PAUSE: "paused", STOP: "armed", LOST: "attempting.looking", "RESULT bien": "success", "RESULT mal": "miss" },
  success: { NOT_READY: "paused", PAUSE: "paused", STOP: "summary" },
  miss: { NOT_READY: "paused", PAUSE: "paused", STOP: "summary" },
  paused: { RESUME: "countdown", STOP: "armed" },
  summary: { START: "countdown" },
};

describe("tabla completa", () => {
  it.each(Object.keys(LLEGAR).flatMap((s) => Object.keys(EVENTOS).map((e) => [s, e, TABLA[s][e] ?? s] as const)))("%s + %s → %s", (s, e, destino) => {
    const a = LLEGAR[s](); expect(estado(a)).toBe(s);
    const antes = ctx(a);
    a.send(EVENTOS[e](a));
    expect(estado(a)).toBe(destino);
    if (destino === s) expect({ ...ctx(a), ready: antes.ready }).toEqual(antes);
  });
  it.each(["idle", "armed", "paused", "summary"])("en %s no queda ningún reloj", (s) => {
    const a = LLEGAR[s](); expect(relojes()).toBe(0);
    pasa(600_000); expect(estado(a)).toBe(s);
  });
});

describe("tiempos", () => {
  it("cuenta 3, 2, 1 de un segundo, y entonces empieza el primer intento", () => {
    const a = empezar(abrir()), vistos: number[] = [];
    for (let i = 0; i < 3; i++) { expect(estado(a)).toBe("countdown"); vistos.push(ctx(a).count); pasa(1000); }
    expect(vistos).toEqual([3, 2, 1]); expect(estado(a)).toBe("attempting.looking"); expect(ctx(a).attemptId).toBe(1); expect(currentItem(ctx(a))).toBe("F");
  });
  it("sin acierto, falla a los 7 s, muestra el mensaje 1,5 s y sigue", () => {
    const a = intentar(abrir()); pasa(6999); expect(estado(a)).toBe("attempting.looking"); pasa(1); expect(estado(a)).toBe("miss");
    pasa(1499); expect(estado(a)).toBe("miss"); pasa(1); expect(estado(a)).toBe("attempting.looking"); expect(currentItem(ctx(a))).toBe("A");
  });
  it("el verde dura 0,7 s y el reloj del intento siguiente empieza de cero", () => {
    const a = intentar(abrir()); pasa(5000); acertar(a, 5); pasa(699); expect(estado(a)).toBe("success"); pasa(1); expect(estado(a)).toBe("attempting.looking");
    pasa(6999); expect(estado(a)).toBe("attempting.looking"); pasa(1); expect(estado(a)).toBe("miss");
  });
  it("si la primera ventana correcta llegó antes del límite, se puede terminar de sostener, y se guarda el tiempo de esa ventana (P-ML-01)", () => {
    const a = intentar(abrir()); pasa(6900); hold(a, 6.9); pasa(500); expect(estado(a)).toBe("attempting.holding");
    result(a, true, 1, 7.4); expect(estado(a)).toBe("success"); expect(ctx(a).results[0]).toMatchObject({ ok: true, seconds: 6.9 });
  });
  it("sin ninguna ventana correcta antes del límite, no se alarga nada", () => {
    const a = intentar(abrir()); pasa(6999); expect(estado(a)).toBe("attempting.looking"); pasa(1); expect(estado(a)).toBe("miss");
    hold(a, 7.01); result(a, true, 1, 7.4); expect(estado(a)).toBe("miss"); expect(ctx(a).results).toMatchObject([{ ok: false, seconds: null }]);
  });
  it("se alarga 1 s como máximo, aunque el sostén siga en marcha o se haya perdido y vuelto a empezar", () => {
    expect(EXTRA_MS).toBe(1000);
    const a = intentar(abrir()); pasa(6900); hold(a, 6.9); pasa(1099); expect(estado(a)).toBe("attempting.holding"); pasa(1); expect(estado(a)).toBe("miss"); expect(ctx(a).results[0]).toMatchObject({ ok: false, seconds: null });
    const b = intentar(abrir()); pasa(6900); hold(b, 6.9); pasa(300); lost(b); expect(estado(b)).toBe("attempting.looking"); hold(b, 7.3); pasa(400); result(b, true, 1, 7.7); expect(ctx(b).results[0]).toMatchObject({ ok: true, seconds: 6.9 });
    const c = intentar(abrir()); pasa(6900); hold(c, 6.9); lost(c); pasa(1099); expect(estado(c)).toBe("attempting.looking"); pasa(1); expect(estado(c)).toBe("miss");
  });
  it("haber pasado el límite en una letra no afecta a la siguiente", () => {
    const a = intentar(abrir()); pasa(6900); hold(a); pasa(300); result(a); pasa(700); expect(ctx(a)).toMatchObject({ attemptId: 2, seconds: null });
    pasa(6999); expect(estado(a)).toBe("attempting.looking"); pasa(1); expect(estado(a)).toBe("miss");
  });
  it("un sostén sin cuadros no se completa solo ni se queda colgado", () => {
    const a = intentar(abrir()); hold(a); pasa(1999); expect(estado(a)).toBe("attempting.holding"); pasa(1); expect(estado(a)).toBe("attempting.looking");
    pasa(4000); hold(a); pasa(1999); expect(estado(a)).toBe("attempting.holding"); pasa(1); expect(estado(a)).toBe("miss");                // 8 s: también acabó la prórroga
  });
  it("los tiempos se pueden cambiar, y sin límite no falla", () => {
    const a = intentar(abrir({ limitMs: null, successMs: 2000 })); pasa(3_600_000); expect(estado(a)).toBe("attempting.looking");
    result(a, true, 1, 2.5); pasa(1999); expect(estado(a)).toBe("success"); pasa(1); expect(estado(a)).toBe("attempting.looking");
  });
});

describe("un acierto cuenta una vez", () => {
  it("el mismo resultado repetido no se anota dos veces ni aprueba la letra siguiente", () => {
    const a = intentar(abrir()); hold(a); result(a); result(a); result(a, false); expect(ctx(a).results).toHaveLength(1);
    pasa(700); expect(ctx(a).attemptId).toBe(2);
    hold(a, 0.1, 1); result(a, true, 1); result(a, false, 1); expect(estado(a)).toBe("attempting.looking"); expect(ctx(a).results).toHaveLength(1);
  });
  it("los intentos no se repiten de una sesión a otra", () => {
    const a = LLEGAR.summary(), viejo = ctx(a).attemptId;
    a.send({ type: "START", items: ["G"] }); pasa(3000); expect(ctx(a).attemptId).toBe(viejo + 1); expect(ctx(a).results).toEqual([]);
    result(a, true, viejo); expect(estado(a)).toBe("attempting.looking");
  });
  it("el tiempo es el de la primera ventana correcta del intento, aunque ese sostén se pierda", () => {
    const a = intentar(abrir()); hold(a, 1); lost(a); hold(a, 4); result(a, true, 1, 4.4); expect(ctx(a).results[0].seconds).toBe(1);
    pasa(700); result(a, true, 2, 2.2); expect(ctx(a).results[1].seconds).toBe(2.2);                      // sin sostén, el del resultado
    pasa(700); hold(a, 3); pasa(500); lost(a); pasa(7500); expect(ctx(a).results[2]).toMatchObject({ ok: false, seconds: null });
  });
});

describe("pausa", () => {
  it.each(["button", "hand", "hidden", "camera", "box"] as PauseReason[])("por %s: guarda el motivo, no deja relojes y sigue con la misma letra en otro intento", (by) => {
    const a = intentar(abrir()); pasa(6000); hold(a); a.send({ type: "PAUSE", by });
    expect(estado(a)).toBe("paused"); expect(ctx(a).pausedBy).toBe(by); expect(relojes()).toBe(0);
    pasa(600_000); result(a); expect(estado(a)).toBe("paused"); expect(ctx(a).results).toEqual([]);
    a.send({ type: "RESUME" }); expect(ctx(a)).toMatchObject({ pausedBy: null, count: 3, known: true }); expect(currentItem(ctx(a))).toBe("F");
    pasa(3000); expect(ctx(a)).toMatchObject({ attemptId: 2, seconds: null, mustRelease: true });
    result(a, true, 1); expect(estado(a)).toBe("attempting.looking");                                     // del intento cortado
    pasa(6999); expect(estado(a)).toBe("attempting.looking");                                             // y con sus 7 s enteros
    acertar(a, 0.9); expect(ctx(a).results).toEqual([{ attemptId: 2, item: "F", ok: true, seconds: 0.9, again: false, known: true }]);
  });
  it("en la cuenta: empieza de nuevo en 3, y la letra sigue sin haberse visto", () => {
    const a = empezar(abrir()); pasa(2500); a.send({ type: "PAUSE", by: "hidden" }); expect(relojes()).toBe(0);
    a.send({ type: "RESUME" }); expect(ctx(a)).toMatchObject({ count: 3, known: false }); pasa(2999); expect(estado(a)).toBe("countdown"); pasa(1);
    expect(ctx(a)).toMatchObject({ attemptId: 1, mustRelease: false });
  });
  it.each(["success", "miss"])("durante %s: la letra ya resuelta no se repite ni se anota otra vez", (s) => {
    const a = LLEGAR[s](), { results } = ctx(a); expect(results).toHaveLength(1);
    a.send({ type: "PAUSE", by: "button" }); expect(relojes()).toBe(0); a.send({ type: "RESUME" }); pasa(3000);
    expect(currentItem(ctx(a))).toBe("A"); expect(ctx(a).results).toEqual(results); expect(ctx(a).known).toBe(false);
  });
  it("con la última letra ya resuelta no hay nada que pausar: va al resumen", () => {
    for (const e of [{ type: "PAUSE", by: "hidden" }, { type: "NOT_READY" }] as SessionEv[]) { const a = intentar(abrir(), ["F"]); acertar(a); a.send(e); expect(estado(a)).toBe("summary"); expect(relojes()).toBe(0); expect(ctx(a).results).toHaveLength(1); }
  });
  it("cámara cortada: no se puede seguir hasta que vuelva, y volver no reanuda solo", () => {
    const a = intentar(abrir()); a.send({ type: "NOT_READY" }); expect(ctx(a)).toMatchObject({ ready: false, pausedBy: "camera" });
    a.send({ type: "RESUME" }); expect(estado(a)).toBe("paused"); a.send({ type: "READY" }); expect(estado(a)).toBe("paused"); a.send({ type: "RESUME" }); expect(estado(a)).toBe("countdown");
  });
  it("sin cámara no se empieza otra sesión desde el resumen, y terminar en pausa vuelve a esperar la cámara", () => {
    const a = LLEGAR.summary(); a.send({ type: "NOT_READY" }); a.send({ type: "START", items: ["A"] }); expect(estado(a)).toBe("summary");
    a.send({ type: "READY" }); a.send({ type: "START", items: ["A"] }); expect(estado(a)).toBe("countdown");
    const b = intentar(abrir()); b.send({ type: "NOT_READY" }); b.send({ type: "STOP" }); expect(estado(b)).toBe("idle"); b.send({ type: "READY" }); expect(estado(b)).toBe("armed");
  });
});

describe("la sesión", () => {
  it("10 letras seguidas sin nada más que los aciertos, hasta el resumen", () => {
    const items = [..."FABKLMNOPQ"], a = intentar(abrir(), items);
    items.forEach((x, i) => { expect(currentItem(ctx(a))).toBe(x); acertar(a, i + 1); pasa(700); });
    expect(estado(a)).toBe("summary"); expect(relojes()).toBe(0);
    expect(ctx(a).results.map((r) => [r.item, r.ok, r.seconds])).toEqual(items.map((x, i) => [x, true, i + 1]));
  });
  it("las falladas vuelven una vez al final, y no más", () => {
    const a = intentar(abrir(), ["F", "A", "B"]);
    pasa(8500); acertar(a); pasa(700); pasa(8500);                                                       // F mal, A bien, B mal
    expect(currentItem(ctx(a))).toBe("F"); acertar(a); pasa(700); expect(currentItem(ctx(a))).toBe("B"); pasa(8500);
    expect(estado(a)).toBe("summary");
    expect(ctx(a).results.map((r) => `${r.item}${r.ok ? "+" : "-"}${r.again ? "2" : ""}`)).toEqual(["F-", "A+", "B-", "F+2", "B-2"]);
  });
  it("si la primera ya se veía antes de empezar, se anota en ella y en ninguna otra", () => {
    const a = abrir(); a.send({ type: "READY" }); a.send({ type: "START", items: ["F", "A"], known: true });
    expect(ctx(a).known).toBe(true); pasa(3000); acertar(a); pasa(700); acertar(a); pasa(700);
    expect(ctx(a).results.map((r) => r.known)).toEqual([true, false]);
    a.send({ type: "START", items: ["F"] }); expect(ctx(a).known).toBe(false);
  });
  it("sin segunda vuelta, termina en la última", () => {
    const a = intentar(abrir({ retryMissed: false }), ["F"]); pasa(7000); pasa(1500); expect(estado(a)).toBe("summary"); expect(ctx(a).results).toHaveLength(1);
  });
  it("avisa cuando la letra es la misma del intento anterior, también si vuelve o si es otra sesión", () => {
    const a = intentar(abrir(), ["O", "O", "K"]), v: boolean[] = [ctx(a).mustRelease];
    acertar(a); pasa(700); v.push(ctx(a).mustRelease); acertar(a); pasa(700); v.push(ctx(a).mustRelease);
    pasa(8500); v.push(ctx(a).mustRelease);                                                              // K fallada, vuelve enseguida
    acertar(a); pasa(700); expect(estado(a)).toBe("summary"); a.send({ type: "START", items: ["K"] }); pasa(3000); v.push(ctx(a).mustRelease);
    expect(v).toEqual([false, true, false, true, true]);
  });
  it("terminar antes conserva lo hecho", () => {
    const a = intentar(abrir()); acertar(a); pasa(700); a.send({ type: "STOP" }); expect(estado(a)).toBe("summary"); expect(ctx(a).results).toHaveLength(1); expect(relojes()).toBe(0);
  });
});

describe("con metrónomo, la cuenta la lleva el metrónomo", () => {
  const B: Partial<SessionOptions> = { limitMs: null, successMs: 2000, missMs: 2000, retryMissed: false }, abre = () => { const a = abrir(B); a.send({ type: "READY" }); a.send({ type: "START", items: ["CAT", "DOG"], options: { beats: true } }); return a; };
  it("sin sus pulsos no avanza; con ellos, 3, 2, 1 y empieza", () => {
    const a = abre(); pasa(60_000); expect(estado(a)).toBe("countdown"); expect(ctx(a).count).toBe(3);
    for (const left of [2, 1]) { a.send({ type: "COUNT", left }); expect(ctx(a).count).toBe(left); } expect(estado(a)).toBe("countdown");
    a.send({ type: "COUNT", left: 0 }); expect(estado(a)).toBe("attempting.looking"); expect(ctx(a).attemptId).toBe(1);
  });
  it("cada palabra tiene su cuenta, salga o no; después de la última, el resumen", () => {
    const a = abre(); for (const ok of [true, false]) { expect(estado(a)).toBe("countdown"); expect(ctx(a).count).toBe(3); a.send({ type: "COUNT", left: 0 }); result(a, ok); pasa(1999); expect(estado(a)).toBe(ok ? "success" : "miss"); pasa(1); }
    expect(estado(a)).toBe("summary"); expect(ctx(a).results.map((r) => [r.item, r.ok])).toEqual([["CAT", true], ["DOG", false]]); expect(relojes()).toBe(0);
  });
  it("sin metrónomo esos pulsos no hacen nada, y cada sesión puede cambiar de ritmo", () => {
    const a = empezar(abrir(B)); a.send({ type: "COUNT", left: 0 }); expect(estado(a)).toBe("countdown"); expect(ctx(a).count).toBe(3); pasa(3000); result(a); pasa(2000); expect(estado(a)).toBe("attempting.looking");
    a.send({ type: "STOP" }); a.send({ type: "START", items: ["CAT"], options: { beats: true } }); expect(ctx(a).options).toMatchObject({ ...B, beats: true }); pasa(9000); expect(estado(a)).toBe("countdown");
    a.send({ type: "COUNT", left: 0 }); result(a); pasa(2000); a.send({ type: "START", items: ["CAT"], options: { beats: false } }); pasa(3000); expect(estado(a)).toBe("attempting.looking");
  });
});

it("400 sesiones al azar: ningún intento se anota dos veces, y en reposo no corre ningún reloj", () => {
  let s = 20261226; const r = (n: number) => { s = (s * 1664525 + 1013904223) % 2 ** 32; return Math.floor((s / 2 ** 32) * n); };
  const eventos = Object.values(EVENTOS), vistos = new Set<string>();
  for (let k = 0; k < 400; k++) {
    const a = empezar(abrir(), ["F", "A", "F"]);
    for (let i = 0; i < 60; i++) {
      if (r(3)) pasa(r(2500)); else a.send(eventos[r(eventos.length)](a));
      const c = ctx(a), e = estado(a), ids = c.results.map((x) => x.attemptId); vistos.add(e);
      expect(new Set(ids).size).toBe(ids.length); expect(c.results.length).toBeLessThanOrEqual(c.queue.length); expect(c.queue.length).toBeLessThanOrEqual(2 * c.asked);
      expect(ids.every((id) => id <= c.attemptId)).toBe(true); expect(c.results.every((x) => x.ok || x.seconds === null)).toBe(true);
      if (["idle", "armed", "paused", "summary"].includes(e)) expect(relojes()).toBe(0);
      else expect(currentItem(c)).toBeDefined();
    }
    a.stop(); expect(relojes()).toBe(0);
  }
  expect([...vistos].sort()).toEqual(Object.keys(LLEGAR).sort());
});
