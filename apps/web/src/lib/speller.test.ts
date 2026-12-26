/** Practice words (M08): con reloj simulado, letra, pulso y sonido cambian a la vez; sin metrónomo, una letra repetida hay que soltarla. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { applyHandshape, avatarHandPoints, type HandLib, HeldLetterTracker, LETTER_TH_V4, LETTERS24, localOf, setHandOrient, solveLetter } from "@signseal/asl-core";
import type { LetterFrame } from "@signseal/vision";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createActor } from "xstate";
import { COUNT_IN, type Tempo, TEMPO } from "@/lib/beats";
import { Clicks } from "@/lib/clicks";
import { letterIndex } from "@/lib/letters";
import { LEAD_MS, type Spelled, SpellFeed, type SpellView, WordRun } from "@/lib/speller";
import { phaseOf, sessionMachine } from "@/machines/session";

const CINCO = (() => {
  const lib = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../../../tools/avatars/handshapes.json"), "utf8")) as HandLib, p = solveLetter(null, 1, "right");
  setHandOrient(p, "right", { fingers: [0, 1, 0.06], palm: [0, -0.06, 1] }); applyHandshape(p, "right", lib.shapes["5"].shape); return avatarHandPoints(p, "right");
})();
/** puño: no es una mano abierta. Un largo de palma mide 0,1 */
const mano = (x = 0.3) => Array.from({ length: 21 }, (_, j) => [x + 0.002 * j, 0.7 - (0.1 * Math.min(j, 9)) / 9, 0]);
const PANTALLA = 1000 / 60, CAMARA = 1000 / 30;
const M1 = (l: string | null) => (l ? Float32Array.from(LETTERS24, (x) => (x === l ? 0.95 : 0.002)) : null);

/** Web Audio de mentira: su reloj es el mismo, con otro origen. `sonidos`: a qué hora de `performance.now()` suena cada golpe */
let sonidos: { t: number; hz: number }[], audio: AudioContextState;
class Audio {
  state: AudioContextState = "suspended"; onstatechange: (() => void) | null = null; destination = {};
  private t0 = performance.now() - 5000;
  get currentTime() { return (performance.now() - this.t0) / 1000; }
  getOutputTimestamp() { return { contextTime: this.currentTime, performanceTime: performance.now() }; }
  resume() { this.state = audio; return Promise.resolve(); }
  close() { this.state = "closed"; return Promise.resolve(); }
  createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x: unknown) => x }; }
  createOscillator() {
    const t0 = this.t0; let mio: { t: number; hz: number } | null = null;
    return { frequency: { value: 0 }, connect: (x: unknown) => x, stop() {}, onended: null, start(at: number) { sonidos.push(mio = { t: t0 + at * 1000, hz: this.frequency.value }); },
      disconnect() { if (mio && mio.t > performance.now()) sonidos = sonidos.filter((s) => s !== mio); } };
  }
}
beforeEach(() => { vi.useFakeTimers(); vi.advanceTimersByTime(12_345); sonidos = []; audio = "running"; vi.stubGlobal("AudioContext", Audio); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

/**
 * Pantalla de mentira, con las opciones de Practice words: un dibujo cada 1/60 s, que mira el reloj, y una cámara de 30 fps cuyos cuadros llegan `demora` ms
 * después de capturarse. `haz(t, vista)`: qué mano hay en ese momento.
 */
async function pantalla(palabras: string[], tempo: Tempo | null, { demora = 90, sonido = true, dibujo = PANTALLA } = {}) {
  const a = createActor(sessionMachine, { input: { limitMs: null, successMs: 2000, missMs: 2000, retryMissed: false } }).start(); a.send({ type: "READY" });
  const clicks = new Clicks(); if (sonido) await clicks.enable(); sonidos = [];
  const estado = () => phaseOf(a.getSnapshot().value), ctx = () => a.getSnapshot().context, gestos: string[] = [];
  const f = new SpellFeed(a, () => { const e = estado(); gestos.push(e); a.send(e === "armed" || e === "summary" ? { type: "START", items: palabras, options: { beats: !!tempo } } : e === "paused" ? { type: "RESUME" } : { type: "PAUSE", by: "hand" }); }, clicks);
  f.tempo = tempo; f.connect();
  const vistas: { t: number; v: SpellView; e: string; cuenta: number }[] = [], ver = () => { vistas.push({ t: performance.now(), v: f.view, e: estado(), cuenta: ctx().count }); }; f.subscribe(ver);
  const hechas: { word: string; letters: Spelled[]; whole: boolean }[] = []; f.onWord = (word, letters, whole) => { hechas.push({ word, letters, whole }); };
  let cuadro = performance.now(), n = 0; const cola: { llega: number; f: LetterFrame }[] = [];
  const pasar = (ms: number, haz: (t: number, v: SpellView) => string | null = () => null, { x = 0.3, camara = true } = {}) => {
    const fin = performance.now() + ms;
    while (performance.now() < fin - 1e-6) {
      vi.advanceTimersByTime(dibujo); const t = performance.now();
      for (; cuadro <= t; cuadro += CAMARA) {
        if (!camara) continue;
        const que = haz(cuadro, f.view), hand = que === "5" ? CINCO : que ? mano(x) : null;
        cola.push({ llega: cuadro + demora, f: { t: (n++ * 1000) / 30, at: cuadro, attemptId: estado() === "attempting" ? ctx().attemptId : 0, framing: que ? "ok" : "hand", present: !!que, outside: false, hand, probs: M1(que === "5" ? "Y" : que), decision: null, frameIndex: n } });
      }
      while (cola.length && cola[0].llega <= t) f.push(cola.shift()!.f, t);
      if (tempo) f.tick(t);
    }
  };
  const hasta = (e: string, haz?: Parameters<typeof pasar>[1], tope = 60_000) => { const fin = performance.now() + tope; while (estado() !== e && performance.now() < fin) pasar(dibujo, haz); expect(estado()).toBe(e); };
  const empezar = () => { a.send({ type: "START", items: palabras, options: { beats: !!tempo } }); return performance.now(); };
  /** hace la letra que toca en la pantalla, y ninguna durante la cuenta */
  const bien = (_: number, v: SpellView) => (v.letter >= 0 ? v.word[v.letter] : null);
  return { a, f, ctx, estado, gestos, clicks, vistas, hechas, pasar, hasta, empezar, bien, palabra: () => ctx().queue[ctx().index] };
}
type P = Awaited<ReturnType<typeof pantalla>>;
const RITMOS = Object.keys(TEMPO) as Tempo[], ok = (w: string) => [...w].map(() => "ok");

describe("un solo reloj: letra, pulso y sonido", () => {
  /** la primera vez que se vio cada pulso y cada letra, y a qué hora tocaban según `t0` y el ritmo, sin preguntarle a `Beats` */
  function comprobar(p: P, desde: number, t0: number, ritmo: Tempo, letras: string[], margen: number) {
    const T = 60_000 / TEMPO[ritmo], vistas = p.vistas.filter((x) => x.t >= desde);
    for (let k = 0; k < COUNT_IN + letras.length; k++) {
      const toca = t0 + k * T, pulso = vistas.find((x) => x.v.beat === k)!, suena = sonidos.filter((s) => Math.abs(s.t - toca) < T / 2);
      expect(pulso.t - toca).toBeGreaterThanOrEqual(-0.01); expect(pulso.t - toca).toBeLessThanOrEqual(margen);
      expect(suena).toHaveLength(1); expect(Math.abs(suena[0].t - toca)).toBeLessThan(1); expect(suena[0].hz).toBe(k < COUNT_IN ? 660 : 990);
      if (k < COUNT_IN) { expect(pulso.v.letter).toBe(-1); expect(pulso.e).toBe("countdown"); expect(pulso.cuenta).toBe(COUNT_IN - k); }
      else expect(pulso.v.word[pulso.v.letter]).toBe(letras[k - COUNT_IN]);                     // la misma vista trae el pulso y su letra: no hay dos relojes
    }
  }
  it.each(RITMOS.flatMap((ritmo) => [[60, 90], [60, 240], [25, 120]].map(([hz, demora]) => ({ ritmo, hz, demora }))))("$ritmo a $hz Hz, con cuadros que llegan $demora ms después: cada pulso trae su letra y su sonido, con un cuadro de margen", async ({ ritmo, hz, demora }) => {
    const p = await pantalla(["CAT", "BOOK"], ritmo, { demora, dibujo: 1000 / hz }), a = p.empezar();
    p.hasta("success", p.bien); comprobar(p, a, a + LEAD_MS, ritmo, [..."CAT"], 1000 / hz + 1e-6);
    p.hasta("countdown"); const b = performance.now(); p.hasta("summary", p.bien);
    // entre dos palabras la cuenta empieza en un temporizador, así que la segunda se mide contra su primer sonido
    const t0 = sonidos.find((s) => s.t > b - 100 && s.hz === 660)!.t; expect(Math.abs(t0 - b - LEAD_MS)).toBeLessThan(1000 / hz + 1); comprobar(p, b - 50, t0, ritmo, [..."BOOK"], 1000 / hz + 1);
    expect(sonidos).toHaveLength(2 * (COUNT_IN + 1) + 7);                                       // uno por pulso, y el que cierra cada palabra
    expect(p.f.view.words.map((w) => [w.word, ...w.letters.map((x) => x.ok)])).toEqual([["CAT", true, true, true], ["BOOK", true, true, true, true]]);
  });
  it("la letra nunca cambia sin que cambie el pulso; acertar antes la deja verde hasta el siguiente", async () => {
    const p = await pantalla(["HELLO"], "medium"), t0 = p.empezar() + LEAD_MS; p.hasta("success", p.bien);
    const v = p.vistas.map((x) => x.v); for (let i = 1; i < v.length; i++) if (v[i].letter !== v[i - 1].letter) expect(v[i].beat).toBe(v[i - 1].beat + 1);
    const verde = p.vistas.find((x) => x.v.states[0] === "ok")!; expect(verde.t - (t0 + 3000)).toBeLessThan(400); expect(verde.v.letter).toBe(0);
    const sigue = p.vistas.find((x) => x.v.letter === 1)!; expect(sigue.t - verde.t).toBeGreaterThan(600);
  });
  it("un tirón de la pantalla no atrasa lo que sigue ni el sonido", async () => {
    const p = await pantalla(["MOTHER"], "fast"), t0 = p.empezar() + LEAD_MS, T = 60_000 / 106; p.pasar(LEAD_MS + 4 * T + 40, p.bien);
    vi.advanceTimersByTime(300); p.hasta("miss", () => null); expect(sonidos).toHaveLength(COUNT_IN + 7);
    sonidos.forEach((s, k) => { expect(Math.abs(s.t - (t0 + k * T))).toBeLessThan(1); });
    const ultima = p.vistas.find((x) => x.v.letter === 5)!; expect(ultima.t - (t0 + 8 * T)).toBeLessThanOrEqual(PANTALLA + 1e-6);
  });
  it("sin sonido, o si el navegador lo bloquea, la pantalla hace lo mismo", async () => {
    for (const caso of ["apagado", "bloqueado"]) {
      audio = "suspended"; const espera = pantalla(["CAT"], "fast", { sonido: caso === "bloqueado" }); await vi.advanceTimersByTimeAsync(700); const p = await espera;
      expect(p.clicks.state).toBe(caso === "bloqueado" ? "blocked" : "off"); const t0 = p.empezar() + LEAD_MS; p.hasta("success", p.bien);
      expect(sonidos).toEqual([]); expect(p.vistas.find((x) => x.v.letter === 2)!.t - (t0 + (5 * 60_000) / 106)).toBeLessThanOrEqual(PANTALLA + 1e-6);
    }
  });
});

describe("con metrónomo", () => {
  it.each(RITMOS)("%s: si solo sale una letra, las demás quedan marcadas y la palabra sigue; los cuadros tardíos no aprueban la siguiente", async (ritmo) => {
    const p = await pantalla(["WATER", "CAT"], ritmo, { demora: 200 }); p.empezar(); p.hasta("miss", (_, v) => (v.letter === 2 ? "T" : null));
    expect(p.hechas).toHaveLength(1); expect(p.hechas[0].letters.map((x) => x.ok)).toEqual([false, false, true, false, false]);
    expect(p.f.view.states).toEqual(["missed", "missed", "ok", "missed", "missed"]); p.hasta("countdown"); expect(p.palabra()).toBe("CAT"); expect(p.f.view.states).not.toContain("missed");
  });
  it("en una doble, cada letra tiene su pulso: no pide soltarla", async () => { const p = await pantalla(["BOOK"], "medium"); p.empezar(); p.hasta("success", p.bien); expect(p.vistas.some((x) => x.v.release)).toBe(false); });
  it("dice a qué se pareció la que no salió, y no culpa a la mano que venía de la anterior", async () => {
    const p = await pantalla(["CAT"], "medium"); p.empezar(); p.hasta("miss", (_, v) => ["C", "B", "A"][v.letter] ?? null);
    const [, a, t] = p.hechas[0].letters; expect(a.d).toMatchObject({ resultado: "se_parecio_a_otra", parecida: letterIndex("B") }); expect(t.d.parecida).toBe(letterIndex("A"));   // la A sostenida todo el pulso: no hay otra explicación
    const q = await pantalla(["CAT"], "slow"); let desde = 0; q.empezar(); q.hasta("miss", (t, v) => { if (v.letter < 1) desde = t; return v.letter < 1 ? "C" : v.letter === 1 ? (t - desde < 500 ? "C" : "B") : null; });
    expect(q.hechas[0].letters[1].d.parecida).toBe(letterIndex("B"));
  });
  it("pausa: no avanza ni suena nada; al seguir, otra cuenta de 3 y la misma letra, con lo hecho hasta ahí", async () => {
    const p = await pantalla(["WATER"], "medium"); p.empezar(); p.pasar(LEAD_MS + 5700, p.bien); expect(p.f.view.letter).toBe(2);        // el golpe de los 6000 ya está programado
    p.a.send({ type: "PAUSE", by: "button" }); expect(sonidos.every((x) => x.t <= performance.now())).toBe(true); const n = sonidos.length; p.pasar(5000, () => "T"); expect(sonidos).toHaveLength(n); expect(p.f.view).toMatchObject({ letter: 2, states: ["ok", "ok", "open", "open", "open"] });
    p.a.send({ type: "RESUME" }); const t0 = performance.now() + LEAD_MS, antes = p.vistas.length; p.hasta("success", p.bien);
    const v = p.vistas.slice(antes); for (let k = 0; k < 3; k++) expect(v.find((x) => x.v.beat === k && x.e === "countdown")!.v.letter).toBe(-1);
    expect(v.find((x) => x.v.letter >= 0)!.v.letter).toBe(2); expect(v.find((x) => x.v.letter === 2)!.t - (t0 + 3000)).toBeLessThanOrEqual(PANTALLA + 1e-6);
    expect(sonidos.slice(n).map((s) => Math.round((s.t - t0) / 10) / 100 + 0)).toEqual([0, 1, 2, 3, 4, 5, 6]); expect(p.hechas).toHaveLength(1);
  });
  it("pausar con la mano vuelve a la letra en que se abrió, también al final de la palabra", async () => {
    const p = await pantalla(["CAT"], "fast"); p.empezar(); p.hasta("paused", (_, v) => (v.letter >= 1 ? "5" : p.bien(0, v)));
    expect(p.gestos).toEqual(["attempting"]); expect(p.hechas).toEqual([]); expect(p.f.view).toMatchObject({ letter: 1, states: ["ok", "open", "open"] });
    p.pasar(600); p.a.send({ type: "RESUME" }); p.hasta("success", p.bien); expect(p.hechas[0].letters.map((x) => x.ok)).toEqual([true, true, true]);
  });
  it("abrir la mano sin completar el gesto no deja la palabra colgada", async () => {
    const p = await pantalla(["CAT"], "fast"); p.empezar(); let desde = Infinity;
    p.hasta("miss", (t, v) => { if (v.letter === 2) desde = Math.min(desde, t); return t > desde + 1000 ? null : v.letter === 2 ? "5" : p.bien(0, v); }, 8000); expect(p.hechas[0].letters.map((x) => x.ok)).toEqual([true, true, false]);
  });
  it("si la cámara se queda sin cuadros con la mano abriéndose, tampoco", async () => {
    const p = await pantalla(["CAT"], "fast"); p.empezar(); let desde = Infinity; const haz = (t: number, v: SpellView) => { if (v.letter === 2) desde = Math.min(desde, t); return v.letter === 2 ? "5" : p.bien(0, v); };
    while (performance.now() < desde + 400) p.pasar(PANTALLA, haz); expect(p.estado()).toBe("attempting"); p.pasar(2200, undefined, { camara: false }); expect(p.estado()).toBe("miss");
  });
  it("vale la que sale justo antes de su pulso final, y sus cuadros, que llegan con la siguiente, no aprueban la siguiente", async () => {
    const p = await pantalla(["WATER"], "medium", { demora: 200 }), t0 = p.empezar() + LEAD_MS; p.hasta("miss", (t) => (t > t0 + 5750 && t < t0 + 6000 ? "T" : null)); expect(p.hechas[0].letters.map((x) => x.ok)).toEqual([false, false, true, false, false]);
  });
  it("terminar con la palabra a medias guarda las letras resueltas, y no la cuenta como hecha", async () => {
    const p = await pantalla(["CAT", "WATER"], "medium"); p.empezar(); p.hasta("success", p.bien); p.hasta("attempting"); p.pasar(1500, p.bien);
    p.a.send({ type: "PAUSE", by: "button" }); p.a.send({ type: "STOP" }); expect(p.estado()).toBe("summary");
    expect(p.hechas.map((h) => [h.word, h.whole, h.letters.length])).toEqual([["CAT", true, 3], ["WATER", false, 1]]); expect(p.f.view.words.map((w) => w.word)).toEqual(["CAT"]);
  });
});

describe("sin metrónomo", () => {
  it("BOOK no acepta las dos O con una sola pose, y avisa que hay que soltarla", async () => {
    const p = await pantalla(["BOOK"], null); p.empezar(); p.hasta("attempting"); p.pasar(1000, () => "B"); expect(p.f.view.letter).toBe(1);
    p.pasar(10_000, () => "O"); expect(p.f.view).toMatchObject({ letter: 2, release: true, states: ["ok", "ok", "open", "open"] });
    p.pasar(120); p.pasar(1000, () => "O"); expect(p.f.view).toMatchObject({ letter: 2, release: true });                                   // un parpadeo no es soltar
    p.pasar(300); expect(p.f.view.release).toBe(false); expect(p.f.view.letter).toBe(2); p.pasar(1000, () => "O"); expect(p.f.view).toMatchObject({ letter: 3, release: false });
    p.pasar(1000, () => "K"); expect(p.estado()).toBe("success"); expect(p.hechas[0].letters.map((x) => x.letter).join("")).toBe("BOOK");
  });
  it("también vale moverla hacia un lado, cambiar de forma o soltarla en la pausa", async () => {
    const hastaLaDoble = async () => { const p = await pantalla(["BOOK"], null); p.empezar(); p.hasta("attempting"); p.pasar(1000, () => "B"); p.pasar(1000, () => "O"); expect(p.f.view.release).toBe(true); return p; };
    const p = await hastaLaDoble(); p.pasar(1200, () => "O", { x: 0.34 }); expect(p.f.view.letter).toBe(3);
    const q = await hastaLaDoble(); q.pasar(300, () => "C"); q.pasar(1000, () => "O"); expect(q.f.view.letter).toBe(3);
    const r = await hastaLaDoble(); r.a.send({ type: "PAUSE", by: "button" }); r.pasar(400); r.a.send({ type: "RESUME" }); r.hasta("attempting", () => "O"); r.pasar(1000, () => "O"); expect(r.f.view.letter).toBe(3);
  });
  it("si la palabra siguiente empieza con la letra en que terminó la anterior, también hay que soltarla (M11)", async () => {
    const p = await pantalla(["CAT", "TEA"], null); p.empezar(); p.hasta("success", p.bien); p.hasta("attempting", () => "T"); expect(p.palabra()).toBe("TEA");
    p.pasar(5000, () => "T"); expect(p.f.view).toMatchObject({ letter: 0, release: true });
    p.pasar(300); expect(p.f.view.release).toBe(false); p.pasar(1000, () => "T"); expect(p.f.view.letter).toBe(1);
    const q = await pantalla(["CAT", "TEA"], null); q.empezar(); q.hasta("success", q.bien); q.pasar(500); q.hasta("attempting", () => "T"); q.pasar(1000, () => "T"); expect(q.f.view).toMatchObject({ letter: 1, release: false });   // soltarla entre las dos también vale
    const r = await pantalla(["CAT", "DOG"], null); r.empezar(); r.hasta("success", r.bien); r.hasta("attempting", () => "T"); expect(r.f.view.release).toBe(false); r.pasar(1000, () => "D"); expect(r.f.view.letter).toBe(1);
  });
  it("cada letra espera lo que haga falta y la palabra termina sola; la siguiente empieza a los 2 s, sin cuenta", async () => {
    const p = await pantalla(["CAT", "DOG"], null); p.empezar(); p.hasta("attempting"); p.pasar(30_000, () => "B"); expect(p.f.view).toMatchObject({ letter: 0, beat: -1 });
    p.hasta("success", p.bien); const t = performance.now(); p.hasta("attempting"); expect(performance.now() - t).toBeCloseTo(2000, -2); expect(p.palabra()).toBe("DOG"); expect(sonidos).toEqual([]);
    p.hasta("summary", p.bien); expect(p.f.view.words.map((w) => w.word)).toEqual(["CAT", "DOG"]);
  });
  it("la mano abierta no es una Y, aunque M1 lo diga", async () => { const p = await pantalla(["YES"], null); p.empezar(); p.hasta("attempting"); p.pasar(1000, () => "5"); expect(p.f.view.letter).toBe(0); p.pasar(600, () => "Y"); expect(p.f.view.letter).toBe(1); });
  it("saltar marca la letra y sigue; saltar la última cierra la palabra", async () => {
    const p = await pantalla(["CAT"], null); p.empezar(); p.f.skip(); p.hasta("attempting"); expect(p.f.view.letter).toBe(0); p.pasar(600, () => "B"); p.f.skip(); p.pasar(1000, () => "A"); p.f.skip();
    expect(p.estado()).toBe("miss"); expect(p.hechas[0].letters).toMatchObject([{ ok: false, seconds: null, d: { parecida: letterIndex("B") } }, { ok: true }, { ok: false }]); p.f.skip(); expect(p.hechas).toHaveLength(1);
  });
  it("saltar la primera de una doble no pide soltar nada", async () => { const p = await pantalla(["BOOK"], null); p.empezar(); p.hasta("attempting"); p.pasar(800, () => "B"); p.f.skip(); expect(p.f.view).toMatchObject({ letter: 2, release: false }); p.pasar(800, () => "O"); expect(p.f.view.letter).toBe(3); });
  it("solo se comparan los tiempos de las letras que siguen a otra y que ninguna pausa cortó", async () => {
    const p = await pantalla(["WATER"], null); p.empezar(); p.hasta("attempting"); p.pasar(800, () => "W"); p.pasar(800, () => "A"); p.pasar(300); p.a.send({ type: "PAUSE", by: "button" }); p.a.send({ type: "RESUME" });
    p.hasta("success", p.bien); const l = p.hechas[0].letters; expect(l.map((x) => x.timed)).toEqual([false, true, false, true, true]);
    for (const x of l) expect(x.seconds! * 30).toBeCloseTo(Math.round(x.seconds! * 30), 9); expect(Math.abs(l[0].seconds! + l[1].seconds! - 0.8 - 5 / 30)).toBeLessThan(0.1);
  });
  it("en palabras sin dobles, acepta en los mismos cuadros que `HeldLetterTracker`, el de los casos dorados", () => {
    let azar = 7; const r = () => (azar = (azar * 48271) % 2147483647) / 2147483647;
    for (const w of ["CAT", "WATER", "FRIEND", "BACKGROUND"]) for (let vez = 0; vez < 20; vez++) {
      const run = new WordRun(w, LETTER_TH_V4, null), viejo = new HeldLetterTracker([...w].map(letterIndex)), mio: number[] = [], suyo: number[] = [];
      let que = w[0], queda = 0;
      for (let i = 0; i < 900 && !viejo.done; i++) {
        if (queda-- <= 0) { que = r() < 0.75 ? w[viejo.k] : LETTERS24[Math.floor(r() * 24)]; queda = 3 + Math.floor(r() * 12); }
        const H = mano(0.3 + 0.0005 * r()), p = M1(que)!, W = H[0].slice(0, 2);
        const antes = run.letter(0); run.push({ t: i * CAMARA, at: i * CAMARA, attemptId: 1, framing: "ok", present: true, outside: false, hand: H, probs: p, decision: null, frameIndex: i }, i * CAMARA); if (run.letter(0) > antes) mio.push(i);
        if (viejo.push(localOf(H), W, Array.from(p)).length) suyo.push(i);
      }
      expect(mio).toEqual(suyo); expect(viejo.done).toBe(true); expect(run.done(0)).toBe(true);
    }
  });
});

it("la mano abierta empieza la sesión, y desde el resumen empieza otra", async () => {
  const p = await pantalla(["CAT"], "fast"); p.pasar(1000, () => "5"); expect(p.gestos).toEqual(["armed"]); p.hasta("summary", p.bien); expect(p.f.view.words).toHaveLength(1);
  p.pasar(600); p.pasar(1000, () => "5"); expect(p.gestos).toEqual(["armed", "summary"]); expect(p.estado()).toBe("countdown"); expect(p.f.view.words).toEqual([]);
});
