/** Sonido del metrónomo (M08): suena a la hora del pulso, una vez, y nunca cambia el ritmo ni falla si el navegador no lo deja. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Beats, COUNT_IN } from "@/lib/beats";
import { Clicks } from "@/lib/clicks";

/** `salida`: lo que tarda el altavoz (s). `marca`: si el navegador da la hora exacta de salida */
let estado: AudioContextState, golpes: { at: number; hz: number; oido: boolean }[], abiertos: Ctx[], salida: number, marca: boolean;
class Ctx {
  state: AudioContextState = "suspended"; onstatechange: (() => void) | null = null; destination = {}; private t0 = performance.now(); get outputLatency() { return salida; } baseLatency = 0;
  constructor() { abiertos.push(this); }
  get currentTime() { return (performance.now() - this.t0) / 1000; }
  getOutputTimestamp() { return marca ? { contextTime: this.currentTime - salida, performanceTime: performance.now() } : { contextTime: 0, performanceTime: 0 }; }
  /** a qué hora de `performance.now()` se oye lo que suena en `at` */
  oye(at: number) { return this.t0 + (at + salida) * 1000; }
  resume() { this.state = estado; return estado === "running" ? Promise.resolve() : new Promise<void>(() => {}); }
  close() { this.state = "closed"; return Promise.resolve(); }
  createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x: unknown) => x }; }
  createOscillator() {
    const g = { at: 0, hz: 0, oido: true }, yo = this;
    return { frequency: { value: 0 }, connect: (x: unknown) => x, stop() {}, onended: null as (() => void) | null, start(at: number) { g.at = yo.oye(at); g.hz = this.frequency.value; golpes.push(g); }, disconnect() { if (g.at > performance.now()) g.oido = false; } };
  }
}
beforeEach(() => { vi.useFakeTimers(); vi.advanceTimersByTime(5000); estado = "running"; golpes = []; abiertos = []; salida = 0; marca = true; vi.stubGlobal("AudioContext", Ctx); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const encendido = async () => { const c = new Clicks(); await c.enable(); golpes = []; return c; };
const andar = (c: Clicks, b: Beats, ms: number, paso = 16) => { for (let t = 0; t < ms; t += paso) { c.plan(b, performance.now()); vi.advanceTimersByTime(paso); } };

describe("a su hora", () => {
  it.each([[0, true], [0.12, true], [0.12, false]])("con un altavoz que tarda %s s (hora exacta: %s), cada pulso se oye en su momento y una sola vez", async (s, m) => {
    salida = s; marca = m; const c = await encendido(), t0 = performance.now() + 200, b = new Beats(t0, "fast", 3); andar(c, b, 6000);
    expect(golpes).toHaveLength(COUNT_IN + 4); golpes.forEach((g, k) => { expect(Math.abs(g.at - b.time(k))).toBeLessThan(1); expect(g.hz).toBe(k < COUNT_IN ? 660 : 990); });
  });
  it("si la pantalla se atasca, lo atrasado no suena tarde", async () => {
    const c = await encendido(), b = new Beats(performance.now() + 200, "fast", 6); andar(c, b, 300); vi.advanceTimersByTime(2000); andar(c, b, 6000);
    for (const g of golpes) expect(Math.min(...Array.from({ length: 10 }, (_, k) => Math.abs(g.at - b.time(k))))).toBeLessThan(31); expect(golpes.length).toBeLessThan(10);
  });
  it("al pausar calla lo que ya estaba programado; al seguir, vuelve a sonar", async () => {
    const c = await encendido(), b = new Beats(performance.now() + 200, "medium", 4); andar(c, b, 1000); expect(golpes).toHaveLength(2); c.cancel(); b.pause(performance.now());
    expect(golpes.map((g) => g.oido)).toEqual([true, false]); vi.advanceTimersByTime(3000); b.resume(performance.now() + 200); andar(c, b, 500); expect(golpes.filter((g) => g.oido)).toHaveLength(2);
  });
});

describe("el botón de sonido", () => {
  it("al encenderlo suena una vez; al apagarlo, nada más", async () => {
    const c = new Clicks(), v: string[] = []; c.subscribe(() => v.push(c.state)); await c.enable(); expect(c.state).toBe("on"); expect(golpes).toHaveLength(1);
    c.disable(); andar(c, new Beats(performance.now() + 100, "fast", 3), 3000); expect(golpes).toHaveLength(1); expect(v).toEqual(["on", "off"]); expect(abiertos).toHaveLength(1);
  });
  it("si el navegador no lo deja, lo dice sin quedarse esperando; el clic siguiente puede activarlo", async () => {
    estado = "suspended"; const c = new Clicks(), e = c.enable(); await vi.advanceTimersByTimeAsync(700); await e; expect(c.state).toBe("blocked"); andar(c, new Beats(performance.now(), "fast", 3), 2000); expect(golpes).toEqual([]);
    estado = "running"; await c.enable(); expect(c.state).toBe("on"); expect(abiertos).toHaveLength(1);
  });
  it("si lo corta a mitad de camino, también lo dice, y se recupera solo", async () => {
    const c = await encendido(); abiertos[0].state = "suspended"; abiertos[0].onstatechange!(); expect(c.state).toBe("blocked"); abiertos[0].state = "running"; abiertos[0].onstatechange!(); expect(c.state).toBe("on");
  });
  it("sin Web Audio no falla: queda como bloqueado", async () => { vi.stubGlobal("AudioContext", undefined); const c = new Clicks(); await c.enable(); expect(c.state).toBe("blocked"); c.cancel(); c.close(); expect(c.state).toBe("off"); });
  it("al salir de la pantalla se cierra, aunque todavía esté esperando permiso", async () => { estado = "suspended"; const c = new Clicks(), e = c.enable(); c.close(); await vi.advanceTimersByTimeAsync(700); await e; expect(c.state).toBe("off"); expect(abiertos[0].state).toBe("closed"); expect(golpes).toEqual([]); });
});
