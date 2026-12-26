/** Estados de la cámara (M04): qué se dice en cada momento, sin parpadeos, y la barra por pasos con "reducir movimiento". */
import { afterEach, describe, expect, it, vi } from "vitest";
import { createActor } from "xstate";
import { practiceMachine } from "@/machines/practice";
import { letterStage, setHold } from "./stage";
import { handTracker } from "./useLetters";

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
