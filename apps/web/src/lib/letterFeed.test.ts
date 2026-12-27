/** De los cuadros a la sesión (M06): inicio y pausa con la mano, sostén, soltar una letra repetida, cuadros de otro intento y por qué no contó. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { applyHandshape, avatarHandPoints, type HandLib, LETTERS24, setHandOrient, solveLetter } from "@signseal/asl-core";
import { type LetterFrame, MOTIVO_DORSO, NUMBERS9 } from "@signseal/vision";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createActor } from "xstate";
import { LetterFeed, RELEASE, SHORT } from "@/lib/letterFeed";
import { letterIndex, sessionLetters } from "@/lib/letters";
import { sessionMachine } from "@/machines/session";

const CINCO = (() => {
  const lib = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../../../tools/avatars/handshapes.json"), "utf8")) as HandLib, p = solveLetter(null, 1, "right");
  setHandOrient(p, "right", { fingers: [0, 1, 0.06], palm: [0, -0.06, 1] }); applyHandshape(p, "right", lib.shapes["5"].shape); return avatarHandPoints(p, "right");
})();
/** puño: no es una mano abierta. Un largo de palma mide 0,1 */
const mano = (x = 0.3) => Array.from({ length: 21 }, (_, j) => [x + 0.002 * j, 0.7 - (0.1 * Math.min(j, 9)) / 9, 0]);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

const indice9 = (x: string) => NUMBERS9.indexOf(x as "1");
/** pantalla de mentira: la máquina, los cuadros a 30 fps y una ventana de 5 como la del motor. `numeros`: lee la red de los números, y la mano abierta es el 5 */
function pantalla(items = ["F", "A", "B"], frames?: number, numeros = false) {
  const SALIDAS: readonly string[] = numeros ? NUMBERS9 : LETTERS24, indice = numeros ? indice9 : letterIndex;
  const a = createActor(sessionMachine, { input: undefined }).start(); a.send({ type: "READY" });
  const estado = () => { const v = a.getSnapshot().value; return typeof v === "string" ? v : Object.entries(v).map(([k, w]) => (k === "countdown" ? k : `${k}.${w}`))[0]; }, c = () => a.getSnapshot().context;
  const gestos: string[] = [];
  const f = new LetterFeed(a, () => { gestos.push(estado()); const e = estado(); a.send(e === "armed" || e === "summary" ? { type: "START", items } : e === "paused" ? { type: "RESUME" } : { type: "PAUSE", by: "hand" }); }, frames, numeros ? { index: indice9, open: "5" } : undefined);
  let n = 0, id = 0, k = 0, win: (string | null)[] = [];
  /** un cuadro: una letra, "5", o null sin mano. `m1`: lo que dice el modelo, si no es lo que se ve */
  const cuadro = (que: string | null, { m1 = que, x = 0.3, intento, motivo }: { m1?: string | null; x?: number; intento?: number; motivo?: string } = {}) => {
    vi.advanceTimersByTime(1000 / 30);
    const s = a.getSnapshot(), pide = s.matches("attempting") ? SALIDAS[indice(s.context.queue[s.context.index])] : null, actual = pide ? s.context.attemptId : 0;
    if (actual !== id) { id = actual; k = 0; win = []; }
    const mia = pide && (intento ?? id) === id;
    if (mia) { k++; win.push(m1); if (win.length > 5) win.shift(); }
    const w = win, decision: LetterFrame["decision"] = !mia || w.length < 5 ? null : w.includes(null) ? { resultado: "sin_evidencia", motivo: motivo ?? "muestra la mano" }
      : w.every((l) => l === pide) ? { resultado: "correcto", motivo: "" } : { resultado: "se_parecio_a_otra", motivo: "", parecida: indice(w.find((l) => l !== pide)!) };
    f.push({ t: (n * 1000) / 30, at: (n++ * 1000) / 30, attemptId: intento ?? id, framing: que ? "ok" : "hand", present: !!que, outside: false, hand: que === "5" ? CINCO : que ? mano(x) : null,
      probs: !m1 ? null : Float32Array.from(SALIDAS, (l) => (l === m1 ? 0.9 : 0.004)), decision, frameIndex: k });
  };
  const ver = (que: string | null, veces: number, o?: Parameters<typeof cuadro>[1]) => { for (let i = 0; i < veces; i++) cuadro(que, o); };
  return { a, f, c, estado, gestos, ver, hasta: (e: string, que: string | null = null, tope = 400) => { for (let i = 0; i < tope && estado() !== e; i++) cuadro(que); expect(estado()).toBe(e); } };
}
/** la sesión en marcha, sin mano, en la primera letra */
const empezada = (items?: string[], frames?: number) => { const p = pantalla(items, frames); p.a.send({ type: "START", items: items ?? ["F", "A", "B"] }); p.hasta("attempting.looking"); return p; };

describe("la mano abierta", () => {
  it("empieza a los 0,8 s, con su barra, y la misma mano no pausa ni empieza otra vez", () => {
    const p = pantalla(); p.ver("5", 13); expect(p.f.bar).toBeCloseTo(0.5, 1); expect(p.estado()).toBe("armed");
    p.ver("5", 12); expect(p.estado()).toBe("countdown"); expect(p.f.bar).toBe(0);
    p.ver("5", 200); expect(p.gestos).toEqual(["armed"]);
  });
  it("pausa a los 1,5 s, y para seguir hay que cerrarla y abrirla de nuevo", () => {
    const p = empezada(); p.ver("5", 44); expect(p.estado()).toBe("attempting.looking"); p.ver("5", 3); expect(p.estado()).toBe("paused");
    p.ver("5", 90); expect(p.estado()).toBe("paused");
    p.ver(null, 16); p.ver("5", 25); expect(p.estado()).toBe("countdown"); expect(p.gestos).toEqual(["attempting.looking", "paused"]);
  });
  it("ninguna de las 24 letras empieza la sesión", () => { const p = pantalla(); for (const L of LETTERS24) p.ver(L, 40); expect(p.estado()).toBe("armed"); expect(p.f.bar).toBe(0); });
  it("un gesto no empieza en una pantalla y termina en otra", () => {
    const p = empezada(); p.ver("5", 24); p.a.send({ type: "PAUSE", by: "button" }); p.ver("5", 22); expect(p.estado()).toBe("paused"); p.ver("5", 4); expect(p.estado()).toBe("countdown");
  });
  it("M1 la llama Y: ni aprueba la Y, ni empieza su sostén, ni la da por no soltada", () => {
    const p = empezada(["Y", "A"]); p.ver("5", 40, { m1: "Y" }); expect(p.estado()).toBe("attempting.looking"); expect(p.f.verdict({ attemptId: 1, item: "Y", ok: false, seconds: null, again: false, known: false }).resultado).not.toBe("casi");
    p.ver("Y", 6); p.a.send({ type: "PAUSE", by: "button" }); p.ver("5", 30, { m1: "Y" }); expect(p.estado()).toBe("countdown"); p.hasta("attempting.looking", "Y"); p.ver("Y", 6); expect(p.estado()).toBe("attempting.holding");
  });
  it("abrir la mano a mitad del sostén de la Y lo corta, aunque M1 siga diciendo Y", () => {
    const p = empezada(["Y", "A"]); p.ver("Y", 8); expect(p.estado()).toBe("attempting.holding"); p.ver("5", 15, { m1: "Y" }); expect(p.estado()).toBe("attempting.looking"); expect(p.c().results).toEqual([]);
  });
});

describe("el sostén", () => {
  it("ni siquiera uno que venga con la letra aprobada, si es de otro intento", () => {
    const p = empezada(), probs = Float32Array.from(LETTERS24, (l) => (l === "F" ? 0.9 : 0.004));
    for (let i = 0; i < 20; i++) p.f.push({ t: 1e5 + i * 33, at: 1e5 + i * 33, attemptId: 99, framing: "ok", present: true, outside: false, hand: mano(), probs, decision: { resultado: "correcto", motivo: "" }, frameIndex: 5 + i });
    expect(p.estado()).toBe("attempting.looking"); p.ver("F", 5); expect(p.estado()).toBe("attempting.holding");
  });
  it("empieza en la primera ventana correcta, dura 12 cuadros y guarda el tiempo de esa ventana", () => {
    const p = empezada(); p.ver(null, 10); const antes = p.c(); p.ver("F", 5); expect(p.estado()).toBe("attempting.holding"); p.ver("F", 6); expect(p.f.bar).toBeCloseTo(0.5, 9);
    p.ver("F", 5); expect(p.estado()).toBe("attempting.holding"); p.ver("F", 1); expect(p.estado()).toBe("success");
    const cuadros = p.c().results[0].seconds! * 30; expect(p.c().results[0]).toMatchObject({ item: "F", ok: true }); expect(Math.round(cuadros)).toBe(cuadros); expect(cuadros).toBeGreaterThanOrEqual(15); expect(cuadros).toBeLessThanOrEqual(17); expect(antes.attemptId).toBe(1);
  });
  it("admite 2 cuadros perdidos; con 3 vuelve a buscar", () => {
    const p = empezada(); p.ver("F", 8); p.ver(null, 2); p.ver("F", 7); expect(p.estado()).toBe("success");
    const q = empezada(); q.ver("F", 8); q.ver(null, 3); expect(q.estado()).toBe("attempting.looking");
  });
  it("la que sale justo antes de los 7 s se puede terminar; la que sale después, no (P-ML-01)", () => {
    const p = empezada(); p.ver(null, 201); p.ver("F", 5); expect(p.estado()).toBe("attempting.holding"); p.ver("F", 12); expect(p.estado()).toBe("success");
    const { seconds } = p.c().results[0]; expect(seconds).toBeGreaterThan(6.7); expect(seconds).toBeLessThan(7);      // el de la primera ventana, no el del final
    const q = empezada(); q.ver(null, 207); q.ver("F", 17); expect(q.estado()).toBe("miss"); expect(q.c().results[0]).toMatchObject({ ok: false, seconds: null });
  });
  it("sin sostén (Letter speed), la primera ventana correcta es el acierto, con su tiempo", () => {
    const p = empezada(undefined, 0); const k = 5; p.ver("F", k); expect(p.estado()).toBe("success"); expect(p.c().results[0].seconds! * 30).toBeCloseTo(Math.round(p.c().results[0].seconds! * 30), 9);
  });
  it("un cuadro de otro intento no cuenta, aunque muestre la letra", () => {
    const p = empezada(); p.ver("F", 60, { intento: 0 }); expect(p.estado()).toBe("attempting.looking"); expect(p.f.bar).toBe(0);
  });
});

describe("soltar la letra que se repite", () => {
  const cortada = () => { const p = empezada(); p.ver("F", 8); p.a.send({ type: "PAUSE", by: "button" }); return p; };
  it("si la mano nunca bajó, no cuenta y lo dice; al soltarla, sí", () => {
    const p = cortada(); p.ver("F", 20); p.a.send({ type: "RESUME" }); p.hasta("attempting.looking", "F"); p.ver("F", 60);
    expect(p.estado()).toBe("attempting.looking"); expect(p.f.note).toBe(RELEASE);
    p.ver(null, 5); p.ver("F", 17); expect(p.estado()).toBe("success");
  });
  it("también vale soltarla durante la pausa o moverla", () => {
    const p = cortada(); p.ver(null, 6); p.a.send({ type: "RESUME" }); p.hasta("attempting.looking", "F"); p.ver("F", 5); expect(p.estado()).toBe("attempting.holding");
    const q = cortada(); q.a.send({ type: "RESUME" }); q.hasta("attempting.looking", "F"); q.ver("F", 25, { x: 0.34 }); expect(q.estado()).toBe("success");
  });
  it("abrir la mano la suelta; una deriva lenta o un temblor, no (P-ML-02)", () => {
    const p = cortada(); p.a.send({ type: "RESUME" }); p.hasta("attempting.looking", "F"); p.ver("5", 6); p.ver("F", 17); expect(p.estado()).toBe("success");
    const q = cortada(); q.a.send({ type: "RESUME" }); q.hasta("attempting.looking", "F"); for (let i = 0; i < 90; i++) q.ver("F", 1, { x: 0.3 + 0.001 * i + 0.01 * Math.sin(i * 2.1) }); expect(q.f.note).toBe(RELEASE); expect(q.estado()).toBe("attempting.looking");
  });
  it("si la letra no llegó a mostrarse antes de la pausa, no hay nada que soltar", () => {
    const p = empezada(); p.ver(null, 10); p.a.send({ type: "PAUSE", by: "box" }); p.a.send({ type: "RESUME" }); p.hasta("attempting.looking", "F"); p.ver("F", 5); expect(p.estado()).toBe("attempting.holding");
  });
  it("una letra distinta no pide nada", () => { const p = empezada(); p.ver("F", 17); p.hasta("attempting.looking", "F"); p.ver("A", 25); expect(p.c().results.map((r) => r.item)).toEqual(["F", "A"]); });
});

describe("por qué no contó", () => {
  const fallar = (p: ReturnType<typeof pantalla>) => { p.hasta("miss", null, 260); return p.f.verdict(p.c().results.at(-1)!); };
  it("lo más cerca que estuvo, aunque después bajara la mano", () => { const p = empezada(); p.ver("A", 20); expect(fallar(p)).toMatchObject({ resultado: "se_parecio_a_otra", parecida: letterIndex("A") }); });
  it("sin mano, lo dice; y si salió pero no se sostuvo, también", () => {
    expect(fallar(empezada())).toEqual({ resultado: "sin_evidencia", motivo: "muestra la mano" });
    const p = empezada(); p.ver("F", 8); expect(fallar(p)).toEqual({ resultado: "casi", motivo: SHORT });
  });
  it("la mano que venía de la letra anterior no explica el fallo, salvo que nunca cambie", () => {
    const p = empezada(); p.ver("F", 17); p.hasta("attempting.looking", "F"); p.ver("F", 10); expect(fallar(p)).toEqual({ resultado: "sin_evidencia", motivo: "muestra la mano" });
    const q = empezada(); q.ver("F", 17); q.hasta("attempting.looking", "F"); q.hasta("miss", "F", 260); expect(q.f.verdict(q.c().results.at(-1)!)).toMatchObject({ resultado: "se_parecio_a_otra", parecida: letterIndex("F") });
  });
  it("un intento sin ningún cuadro no hereda la explicación del anterior", () => {
    const p = empezada(); p.ver("A", 20); p.hasta("miss", null, 260); vi.advanceTimersByTime(1500 + 7000); expect(p.estado()).toBe("miss"); expect(p.f.verdict(p.c().results.at(-1)!)).toEqual({ resultado: "sin_evidencia", motivo: "muestra la mano" });
  });
  it("el aviso no parpadea: cambia a los 8 cuadros iguales", () => {
    const p = empezada(); p.ver("A", 20); expect(p.f.note).toBeNull(); p.ver(null, 7); expect(p.f.note).toBeNull(); p.ver(null, 1); expect(p.f.note).toBe("muestra la mano"); p.ver("A", 3); expect(p.f.note).toBe("muestra la mano");
  });
});

it("las letras de una sesión son distintas, y la elegida va primero", () => {
  for (let i = 0; i < 50; i++) { const l = sessionLetters(10, "F"); expect(l[0]).toBe("F"); expect(new Set(l).size).toBe(10); expect(new Set(sessionLetters(10)).size).toBe(10); }
  expect(new Set(sessionLetters(24)).size).toBe(24);
});

/** N09 (D-PN-20.9): entre los números, la mano abierta es también el 5 */
describe("cuando se pide el 5", () => {
  const numeros = (items: string[]) => { const p = pantalla(items, undefined, true); p.a.send({ type: "START", items }); p.hasta("attempting.looking"); return p; };
  const pedido = (p: ReturnType<typeof pantalla>) => p.c().queue[p.c().index];
  it("la mano abierta es la respuesta: no pausa, por más que se sostenga, tampoco en la cuenta ni en el resultado", () => {
    const p = pantalla(["5", "7"], undefined, true); p.a.send({ type: "START", items: ["5", "7"] });
    p.hasta("attempting.looking", "5"); p.ver("5", 60); expect(p.gestos).toEqual([]); expect(p.c().results[0]).toMatchObject({ item: "5", ok: true });
    // sigue abierta mientras se pide el 7: no pausa hasta que se cierre y se vuelva a abrir
    p.ver("5", 150); expect(p.gestos).toEqual([]); expect(pedido(p)).toBe("7"); expect(p.estado()).toBe("attempting.looking"); expect(p.c().results).toHaveLength(1);
  });
  it("si el modelo no ve un 5, sostener la mano abierta tampoco pausa: solo no cuenta", () => {
    const p = numeros(["5", "7"]); p.ver("5", 120, { m1: null }); expect(p.gestos).toEqual([]); expect(p.estado()).toBe("attempting.looking"); expect(p.c().results).toEqual([]);
  });
  it("después del 5, la mano que se cierra 0,5 s vuelve a mandar", () => {
    const p = numeros(["5", "7"]); p.ver("5", 45); p.hasta("attempting.looking", "5"); expect(pedido(p)).toBe("7");
    p.ver(null, 17); p.ver("5", 44); expect(p.gestos).toEqual([]); p.ver("5", 4); expect(p.estado()).toBe("paused");
  });
  it("con otro número pedido, la mano abierta pausa como siempre y no da el acierto", () => {
    const p = numeros(["4", "7"]); p.ver("5", 43); expect(p.estado()).toBe("attempting.looking"); expect(p.f.verdict({ attemptId: 1, item: "4", ok: false, seconds: null, again: false, known: false })).toMatchObject({ resultado: "se_parecio_a_otra", parecida: 4 });
    p.ver("5", 4); expect(p.estado()).toBe("paused"); expect(p.c().results).toEqual([]);
  });
  it("si el 5 es el primero, la mano que empezó la sesión no vale como respuesta hasta que se suelta", () => {
    const p = pantalla(["5", "7"], undefined, true); p.ver("5", 25); expect(p.estado()).toBe("countdown"); p.hasta("attempting.looking", "5");
    p.ver("5", 60); expect(p.estado()).toBe("attempting.looking"); expect(p.f.note).toBe(RELEASE); expect(p.c().results).toEqual([]);
    p.ver(null, 12); p.ver("5", 20); expect(p.c().results[0]).toMatchObject({ item: "5", ok: true }); expect(p.gestos).toEqual(["armed"]);
  });
  it("si ya se soltó durante la cuenta, el 5 cuenta a la primera", () => {
    const p = pantalla(["5", "7"], undefined, true); p.ver("5", 25); p.ver(null, 20); p.hasta("attempting.looking"); p.ver("5", 20); expect(p.c().results[0]).toMatchObject({ item: "5", ok: true });
  });
  it("en pausa con el 5 pendiente, la mano abierta reanuda, y tampoco vale todavía como respuesta", () => {
    const p = numeros(["5", "7"]); p.a.send({ type: "PAUSE", by: "button" }); p.ver(null, 5); p.ver("5", 25); expect(p.estado()).toBe("countdown");
    p.hasta("attempting.looking", "5"); p.ver("5", 40); expect(p.c().results).toEqual([]); p.ver(null, 12); p.ver("5", 20); expect(p.c().results[0]).toMatchObject({ item: "5", ok: true });
  });
  it("si es el último, la misma mano no empieza otra sesión desde el resumen", () => {
    const p = numeros(["7", "5"]); p.ver("7", 20); p.hasta("attempting.looking"); p.ver("5", 45); p.hasta("summary", "5"); p.ver("5", 120); expect(p.estado()).toBe("summary"); expect(p.gestos).toEqual([]);
    p.ver(null, 17); p.ver("5", 25); expect(p.estado()).toBe("countdown");
  });
  it("de dorso no cuenta, y el aviso dice por qué", () => {
    const p = numeros(["7", "5"]); p.ver(null, 20); p.ver("7", 30, { m1: null, motivo: MOTIVO_DORSO }); expect(p.f.note).toBe(MOTIVO_DORSO); expect(p.estado()).toBe("attempting.looking");
    expect(p.f.verdict({ attemptId: 1, item: "7", ok: false, seconds: null, again: false, known: false })).toEqual({ resultado: "sin_evidencia", motivo: MOTIVO_DORSO });
  });
});
