/** Estados de la cámara (M04): qué se dice en cada momento, sin parpadeos, y la barra por pasos con "reducir movimiento". */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createActor } from "xstate";
import { practiceMachine } from "@/machines/practice";
import { letterStage, sessionStage, setHold, spellStage, wordStage } from "./stage";
import { handTracker } from "./useLetters";
import { bodyTracker, roomTracker } from "./useWords";

afterEach(() => { vi.unstubAllGlobals(); });
const DENTRO = { present: true, outside: false }, FUERA = { present: false, outside: true }, NADA = { present: false, outside: false };

describe("dónde está la mano", () => {
  it("entrar se nota al instante; un cuadro perdido, no", () => {
    const t = handTracker();
    expect([NADA, FUERA, DENTRO, NADA, NADA, DENTRO, FUERA, DENTRO].map(t)).toEqual(["none", "outside", "in", "in", "in", "in", "in", "in"]);
  });
  it("salir o perderse se nota a los 8 cuadros seguidos, y dice dónde está entonces", () => {
    for (const [f, fin] of [[NADA, "none"], [FUERA, "outside"]] as const) {
      const t = handTracker(); t(DENTRO);
      expect(Array.from({ length: 9 }, () => t(f))).toEqual([...Array(7).fill("in"), fin, fin]);
    }
  });
});

describe("estado que se muestra", () => {
  it("durante el intento manda la mano; fuera de él, solo dice si está en su sitio", () => {
    expect(letterStage("idle", null, "F")).toBeNull();
    expect(letterStage("idle", "in", "F")).toEqual({ kind: "framed" });
    expect(letterStage("attempt", "in", "F")).toEqual({ kind: "looking", item: "F" });
    for (const p of ["idle", "attempt"] as const) {
      expect(letterStage(p, "none", "F")).toEqual({ kind: "nohand", outside: false });
      expect(letterStage(p, "outside", "F")).toEqual({ kind: "nohand", outside: true });
    }
  });
  it("el verde solo sale con un acierto", () => {
    const todos = (["idle", "attempt", "success", "miss"] as const).flatMap((p) => ([null, "in", "outside", "none"] as const).map((s) => [p, letterStage(p, s, "F")?.kind] as const));
    for (const [p, kind] of todos) expect(kind === "success").toBe(p === "success");
  });
  it("solo promete la siguiente si llega sola", () => {
    expect(letterStage("miss", "in", "F")).toEqual({ kind: "miss", next: false });
    expect(letterStage("miss", "in", "F", true)).toEqual({ kind: "miss", next: true });
  });
});

describe("estado de una sesión manos libres", () => {
  const S = { phase: "attempting", holding: false, item: "F", release: false, last: false } as const, FASES = ["idle", "armed", "countdown", "attempting", "success", "miss", "paused", "summary"] as const;
  it("cada fase, con la mano en el recuadro", () => {
    expect(FASES.map((phase) => sessionStage({ ...S, phase }, "in"))).toEqual([{ kind: "framed" }, { kind: "ready", again: false }, { kind: "count" }, { kind: "looking", item: "F", release: false }, { kind: "success" },
      { kind: "miss", next: true }, { kind: "paused" }, { kind: "ready", again: true }]);
    expect(FASES.map((phase) => sessionStage({ ...S, phase }, null))).toEqual(FASES.map(() => null));
  });
  it("en espera, sin mano sigue diciendo cómo empezar; con la mano fuera, que no cuenta", () => {
    for (const phase of ["armed", "summary"] as const) { expect(sessionStage({ ...S, phase }, "none")?.kind).toBe("ready"); expect(sessionStage({ ...S, phase }, "outside")).toEqual({ kind: "nohand", outside: true }); }
  });
  it("durante la letra manda el sostén y, después, la mano; en la última no promete otra", () => {
    expect(sessionStage({ ...S, holding: true }, "none")?.kind).toBe("holding"); expect(sessionStage(S, "none")).toEqual({ kind: "nohand", outside: false });
    expect(sessionStage({ ...S, release: true }, "in")).toMatchObject({ kind: "looking", release: true }); expect(sessionStage({ ...S, phase: "miss", last: true }, "in")).toEqual({ kind: "miss", next: false });
  });
});

describe("estado de una palabra", () => {
  const W = { phase: "attempting", letter: "O", ok: false, release: false, last: false, signed: [1, 4] as [number, number] } as const;
  it("la letra que ya salió se queda en verde hasta el pulso, aunque baje la mano; en pausa, no", () => {
    for (const seen of ["in", "outside", "none"] as const) expect(spellStage({ ...W, ok: true }, seen)).toEqual({ kind: "success" });
    expect(spellStage({ ...W, ok: true }, null)).toBeNull(); expect(spellStage({ ...W, ok: true, phase: "paused" }, "in")).toEqual({ kind: "paused" });
  });
  it("lo demás es lo de una letra: buscar, soltar la repetida y dónde está la mano", () => {
    expect(spellStage(W, "in")).toEqual({ kind: "looking", item: "O", release: false }); expect(spellStage({ ...W, release: true }, "in")).toEqual({ kind: "looking", item: "O", release: true });
    expect(spellStage(W, "outside")).toEqual({ kind: "nohand", outside: true });
  });
  it("al terminar dice cuántas letras salieron, y solo promete otra palabra si viene", () => {
    expect(spellStage({ ...W, phase: "miss" }, "in")).toEqual({ kind: "miss", next: true, word: [1, 4] }); expect(spellStage({ ...W, phase: "miss", last: true }, "in")).toEqual({ kind: "miss", next: false, word: [1, 4] });
    expect(spellStage({ ...W, phase: "success" }, "in")).toEqual({ kind: "success" });
  });
});

it("la barra: continua, por cuartos con reducir movimiento y siempre entre 0 y 1", () => {
  const puestos: string[] = [], el = { style: { setProperty: (k: string, v: string) => { puestos.push(`${k}=${v}`); } } } as unknown as HTMLElement;
  for (const reducir of [false, true]) { vi.stubGlobal("matchMedia", () => ({ matches: reducir })); for (const v of [-1, 0.3, 0.8, 7]) setHold(el, v); }
  expect(puestos).toEqual(["0", "0.3", "0.8", "1", "0", "0.25", "0.75", "1"].map((v) => `--hold=${v}`));
  expect(() => setHold(null, 1)).not.toThrow();
});

describe("motivo final de un intento sin evidencia", () => {
  const final = (motivos: string[]) => {
    vi.useFakeTimers();
    try {
      const a = createActor(practiceMachine, { input: { target: 5, timeoutMs: 7000 } }).start();
      a.send({ type: "START" });
      for (const motivo of motivos) a.send({ type: "DECISION", d: { resultado: "sin_evidencia", motivo } });
      vi.advanceTimersByTime(7000);
      return a.getSnapshot().context.result?.motivo;
    } finally { vi.useRealTimers(); }
  };
  it("si la mano se vio fuera del recuadro, lo dice, aunque al principio o al final no se viera", () => {
    expect(final(["muestra la mano", "fuera_del_recuadro", "muestra la mano"])).toBe("fuera_del_recuadro");
    expect(final(["muestra la mano"])).toBe("muestra la mano");
    expect(final(["mantén la letra quieta", "fuera_del_recuadro"])).toBe("mantén la letra quieta");
  });
  it("una ronda por tiempo se puede detener también entre dos letras", () => {
    const a = createActor(practiceMachine, { input: { target: 5 } }).start();
    a.send({ type: "START" }); a.send({ type: "DECISION", d: { resultado: "correcto" } });
    expect(a.getSnapshot().value).toBe("success");
    a.send({ type: "STOP" });
    expect(a.getSnapshot().value).toBe("waiting");
  });
});

describe("estado de una seña (M09)", () => {
  const S = { phase: "attempting", item: "book", lower: false, signing: false, last: false } as const, FASES = ["idle", "armed", "countdown", "attempting", "success", "miss", "paused", "summary"] as const;
  it("cada fase, con la persona a la vista", () => {
    expect(FASES.map((phase) => wordStage({ ...S, phase }, "ok"))).toEqual([{ kind: "framed" }, { kind: "ready", again: false }, { kind: "count" }, { kind: "looking", item: "book", lower: false, signing: false }, { kind: "success" },
      { kind: "miss", next: true }, { kind: "paused" }, { kind: "ready", again: true }]);
    expect(FASES.map((phase) => wordStage({ ...S, phase }, null))).toEqual(FASES.map(() => null));
  });
  it("si falta la cara o los hombros lo dice antes de empezar y durante la seña, pero no tapa la cuenta, el resultado ni la pausa", () => {
    for (const framing of ["face", "torso", "far"] as const) expect(FASES.filter((phase) => { const x = wordStage({ ...S, phase, signing: true }, framing); return x?.kind === "nohand" && x.framing === framing; })).toEqual(["idle", "armed", "attempting", "summary"]);
  });
  it("tener las manos abajo no es un problema; que falte la cara se avisa a los 8 cuadros, y que vuelva, al instante", () => {
    const t = bodyTracker(), ver = (framing: Parameters<typeof t>[0]["framing"], n = 1) => Array.from({ length: n }, () => t({ framing }));
    expect(ver("hand")).toEqual(["ok"]); expect(ver("face", 9)).toEqual([...Array(7).fill("ok"), "face", "face"]); expect(ver("hand")).toEqual(["ok"]);
    ver("face", 5); expect(ver("ok")).toEqual(["ok"]); expect(ver("face", 7)).toEqual(Array(7).fill("ok"));
  });
});

describe("consejo de encuadre en Word practice (D-PN-14)", () => {
  const ver = (t: ReturnType<typeof roomTracker>, room: "edge" | "low" | null, n: number) => { let r: ReturnType<typeof t> = null; for (let i = 0; i < n; i++) r = t({ room }); return r; };
  it("sale tras un segundo y se quita cuando la persona ya se movió; un momento no lo cambia", () => {
    const t = roomTracker(); expect(ver(t, "edge", 29)).toBeNull(); expect(ver(t, "edge", 1)).toBe("edge");
    expect(ver(t, null, 9)).toBe("edge"); expect(ver(t, "edge", 30)).toBe("edge"); expect(ver(t, null, 21)).toBeNull();
    expect(ver(t, "low", 9)).toBeNull(); expect(ver(t, "low", 21)).toBe("low");
  });
  it("entre dos consejos que se alternan no parpadea", () => {
    const t = roomTracker(), salidos = new Set(Array.from({ length: 90 }, (_, i) => t({ room: i % 2 ? "edge" : "low" }))); expect([...salidos]).toEqual([null]);
  });
});
