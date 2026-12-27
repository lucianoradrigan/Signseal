/** De los cuadros a la sesión de señas (M09): cuándo se escucha, cuándo cuenta la mano abierta y qué resultado vale. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { applyHandshape, avatarHandPoints, type HandLib, setHandOrient, solveLetter } from "@signseal/asl-core";
import type { WordResultEv, WordsFrame } from "@signseal/vision";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createActor } from "xstate";
import { WordFeed } from "@/lib/wordFeed";
import { phaseOf, sessionMachine } from "@/machines/session";

const CINCO = (() => {
  const lib = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../../../tools/avatars/handshapes.json"), "utf8")) as HandLib, p = solveLetter(null, 1, "right");
  setHandOrient(p, "right", { fingers: [0, 1, 0.06], palm: [0, -0.06, 1] }); applyHandshape(p, "right", lib.shapes["5"].shape); return avatarHandPoints(p, "right");
})();
const PUNO = Array.from({ length: 21 }, (_, j) => [0.002 * j, (-0.1 * Math.min(j, 9)) / 9, 0]);
type Que = "abajo" | "arriba" | "abierta" | "abierta izq";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

/** la máquina de verdad, cuadros a 30 fps y un motor de mentira que anota cuándo empieza a escuchar */
function pantalla(items = ["a", "b", "c"]) {
  const a = createActor(sessionMachine, { input: { limitMs: 15_000, successMs: 2000, missMs: 2000 } }).start();
  const fase = () => phaseOf(a.getSnapshot().value), gestos: string[] = [], oye: { item: string; id: number; t: number }[] = []; let n = 0;
  const f = new WordFeed(a, () => { const e = fase(); gestos.push(e); a.send(e === "paused" ? { type: "RESUME" } : { type: "START", items }); }, (item, id) => oye.push({ item, id, t: n / 30 }));
  const cuadro = (que: Que, active = false) => {
    vi.advanceTimersByTime(1000 / 30);
    const H = que === "abajo" ? null : que === "arriba" ? PUNO : CINCO;
    f.push({ t: (n++ * 1000) / 30, framing: "ok", active, listening: true, hands: que === "abierta izq" ? [H, null] : [null, H], handsUp: que !== "abajo" } satisfies WordsFrame);
  };
  const ver = (que: Que, veces: number, active = false) => { for (let i = 0; i < veces; i++) cuadro(que, active); };
  const hasta = (e: string, que: Que = "abajo") => { for (let i = 0; i < 600 && fase() !== e; i++) cuadro(que); expect(fase()).toBe(e); };
  const cierra = (resultado: WordResultEv["decision"]["resultado"], id = a.getSnapshot().context.attemptId) => f.result({ attemptId: id, decision: { resultado, parecida: null, motivo: "" } });
  return { a, f, fase, gestos, oye, ver, hasta, cierra, c: () => a.getSnapshot().context };
}
const lista = (items?: string[]) => { const p = pantalla(items); p.a.send({ type: "READY" }); return p; };
/** empezada con el botón, con las manos abajo, ya escuchando la primera */
const empezada = (items?: string[]) => { const p = lista(items); p.a.send({ type: "START", items: items ?? ["a", "b", "c"] }); p.hasta("attempting"); p.ver("abajo", 2); return p; };

describe("cuándo se escucha una seña", () => {
  it("con las manos abajo, desde el primer cuadro, una sola vez y con su intento", () => {
    const p = empezada(); p.ver("abajo", 30); expect(p.oye.map(({ item, id }) => [item, id])).toEqual([["a", 1]]); expect(p.f.lower).toBe(false);
  });
  it("si están arriba, pide bajarlas y espera a verlas abajo 4 cuadros seguidos", () => {
    const p = lista(); p.a.send({ type: "START", items: ["a"] }); p.hasta("attempting", "arriba"); p.ver("arriba", 10); expect(p.oye).toEqual([]); expect(p.f.lower).toBe(true);
    p.ver("abajo", 1); expect(p.f.lower).toBe(false); p.ver("abajo", 2);                    // ya no hay nada que pedir, aunque falte confirmarlo p.ver("arriba", 1); expect(p.oye).toEqual([]);                      // MediaPipe las perdió un momento
    p.ver("abajo", 4); expect(p.oye).toHaveLength(1); expect(p.f.lower).toBe(false);
    p.ver("arriba", 5); expect(p.f.lower).toBe(false);                                       // ya es la seña
  });
  it("si no bajan, a los 2 s escucha igual", () => {
    const p = lista(); p.a.send({ type: "START", items: ["a"] }); p.hasta("attempting", "arriba"); p.ver("arriba", 55); expect(p.oye).toEqual([]); p.ver("arriba", 8); expect(p.oye).toHaveLength(1); expect(p.f.lower).toBe(false);
  });
  it("cada palabra se escucha de nuevo, y la que cortó una pausa, también", () => {
    const p = empezada(); p.cierra("correcto"); p.hasta("attempting"); p.ver("abajo", 5);
    p.a.send({ type: "PAUSE", by: "button" }); p.ver("abajo", 5); p.a.send({ type: "RESUME" }); p.hasta("attempting"); p.ver("abajo", 5);
    expect(p.oye.map(({ item, id }) => [item, id])).toEqual([["a", 1], ["b", 2], ["b", 3]]);
  });
  it("la seña en marcha solo se dice durante el intento", () => { const p = empezada(); p.ver("arriba", 3, true); expect(p.f.signing).toBe(true); p.cierra("correcto"); p.ver("arriba", 1, true); expect(p.f.signing).toBe(false); });
});

describe("el resultado", () => {
  it("solo `correcto` es un acierto; `casi` no", () => {
    for (const [r, fase] of [["correcto", "success"], ["casi", "miss"], ["se_parecio_a_otra", "miss"], ["necesita_ajuste", "miss"], ["sin_evidencia", "miss"]] as const) {
      const p = empezada(); expect(p.cierra(r)).toBe(true); expect(p.fase(), r).toBe(fase); expect(p.f.verdict(p.c().results[0]).resultado).toBe(r);
    }
  });
  it("el de otro intento, el que llega en pausa y el segundo no cuentan", () => {
    const p = empezada(); expect(p.cierra("correcto", 0)).toBe(false); expect(p.fase()).toBe("attempting");
    p.a.send({ type: "PAUSE", by: "button" }); expect(p.cierra("correcto")).toBe(false); expect(p.fase()).toBe("paused");
    p.a.send({ type: "RESUME" }); p.hasta("attempting"); expect(p.cierra("correcto", 1)).toBe(false); expect(p.cierra("casi")).toBe(true); expect(p.cierra("correcto")).toBe(false); expect(p.c().results).toHaveLength(1);
  });
  it("si el motor no responde, el límite de la sesión la da por fallada", () => { const p = empezada(["a"]); p.hasta("miss"); expect(p.f.verdict(p.c().results[0])).toEqual({ resultado: "sin_evidencia", motivo: "no se detectó una seña" }); });
});

describe("la mano abierta", () => {
  it("empieza a los 0,8 s, con cualquiera de las dos manos y con su barra", () => {
    for (const m of ["abierta", "abierta izq"] as const) { const p = lista(); p.ver(m, 13); expect(p.f.bar).toBeCloseTo(0.5, 1); expect(p.fase()).toBe("armed"); p.ver(m, 12); expect(p.fase()).toBe("countdown"); p.ver(m, 1); expect(p.f.bar).toBe(0); }
  });
  it("durante la cuenta, la seña y el resultado no pausa nada", () => {
    const p = lista(); p.ver("abierta", 25); p.hasta("attempting", "abierta"); p.ver("abierta", 200); expect(p.fase()).toBe("attempting"); expect(p.f.bar).toBe(0);
    p.cierra("casi"); p.ver("abierta", 50); expect(p.fase()).toBe("miss"); expect(p.gestos).toEqual(["armed"]);
  });
  it("tampoco si se abre en mitad de la seña, después de cerrarla", () => { const p = empezada(); p.ver("arriba", 20, true); p.ver("abierta", 60, true); expect(p.f.bar).toBe(0); expect(p.gestos).toEqual([]); expect(p.fase()).toBe("attempting"); });
  it("si la última seña deja la mano abierta, no empieza otra sesión hasta cerrarla 0,5 s y abrirla de nuevo", () => {
    const p = empezada(["a"]); p.cierra("correcto"); p.hasta("summary", "abierta"); p.ver("abierta", 90); expect(p.fase()).toBe("summary");
    p.ver("abajo", 10); p.ver("abierta", 60); expect(p.fase()).toBe("summary");
    p.ver("abajo", 17); p.ver("abierta", 26); expect(p.fase()).toBe("countdown");
  });
  it("si ya estaba cerrada antes de la pausa, cuenta enseguida", () => { const p = lista(); p.ver("abierta", 25); p.hasta("attempting"); p.ver("abajo", 20); p.a.send({ type: "PAUSE", by: "button" }); p.ver("abierta", 25); expect(p.fase()).toBe("countdown"); expect(p.gestos).toEqual(["armed", "paused"]); });
});

it("el problema de la imagen que explica una seña fallida llega al resultado, también en el resumen", () => {
  const p = empezada(); expect(p.f.result({ attemptId: 1, decision: { resultado: "se_parecio_a_otra", parecida: 4, motivo: "" }, cause: "hand_lost" })).toBe(true);
  expect(p.f.verdict(p.c().results.at(-1)!)).toMatchObject({ resultado: "se_parecio_a_otra", cause: "hand_lost" });
});
