/** Varios workers de MediaPipe que se turnan los cuadros (D-PN-14): los resultados salen en orden y ninguno que falle detiene a los demás. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VisionOut } from "../src/protocol";
import { VisionClient } from "../src/runtime";

/** worker de mentira: anota lo que recibe y contesta cuando la prueba quiere */
class Falso {
  static todos: Falso[] = []; static fallan: number[] = []; static callan: number[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null; onerror: ((e: { message: string }) => void) | null = null; cuadros: number[] = []; cerrado = false; n = Falso.todos.push(this) - 1;
  postMessage(m: { type: string; seq: number }) {
    if (m.type === "init" && !Falso.callan.includes(this.n)) queueMicrotask(() => this.dice(Falso.fallan.includes(this.n) ? { type: "error", message: "sin memoria" } : { type: "ready", info: { delegate: "CPU" } }));
    if (m.type === "frame") this.cuadros.push(m.seq);
  }
  terminate() { this.cerrado = true; }
  dice(data: unknown) { this.onmessage?.({ data }); }
  responde(seq: number) { this.dice({ type: "landmarks", seq, ts: seq * 33, w: 1, h: 1, ms: 70 } satisfies VisionOut); }
}
beforeEach(() => { Falso.todos = []; Falso.fallan = []; Falso.callan = []; vi.stubGlobal("Worker", Falso); });
afterEach(() => { vi.unstubAllGlobals(); });
const abrir = async (n?: number) => { const v = new VisionClient(n), salen: number[] = []; await v.init("holistic", "", new Uint8Array(), new Uint8Array()); v.onLandmarks((o) => salen.push(o.seq)); return { v, salen, da: (...s: number[]) => { for (const k of s) v.send({} as ImageBitmap, k * 33, 1, 1, k); } }; };

describe("workers de visión que se turnan", () => {
  it("cada cuadro va al que está más libre, y salen en el orden en que se mandaron", async () => {
    const { v, salen, da } = await abrir(2), [a, b] = Falso.todos; da(1, 2, 3);
    expect([a.cuadros, b.cuadros, v.busy, v.size]).toEqual([[1, 3], [2], 3, 2]);
    b.responde(2); expect(salen).toEqual([]);                      // llegó antes que el 1: lo espera
    a.responde(1); expect(salen).toEqual([1, 2]); expect(v.busy).toBe(1);
    da(4); expect(b.cuadros).toEqual([2, 4]); a.responde(3); b.responde(4); expect(salen).toEqual([1, 2, 3, 4]);
  });
  it("con uno, igual que antes", async () => {
    const { v, salen, da } = await abrir(), [a] = Falso.todos; da(1, 2); expect(Falso.todos).toHaveLength(1); expect(v.busy).toBe(2);
    a.responde(1); a.responde(2); expect(salen).toEqual([1, 2]); expect(v.busy).toBe(0);
  });
  it("un cuadro que falla se salta: los siguientes salen", async () => {
    const { v, salen, da } = await abrir(2), [a, b] = Falso.todos, errores: string[] = []; v.onError((e) => errores.push(e.message)); da(1, 2, 3);
    b.responde(2); a.dice({ type: "error", message: "graph", seq: 1 }); expect(salen).toEqual([2]); a.responde(3); expect(salen).toEqual([2, 3]); expect(v.busy).toBe(0); expect(errores).toEqual(["graph"]);
  });
  it("si el segundo no arranca, se sigue con el primero; si falla el primero, no hay visión", async () => {
    Falso.fallan = [1]; const { v, salen, da } = await abrir(2), [a, b] = Falso.todos; expect([v.size, b.cerrado]).toEqual([1, true]); da(1, 2); a.responde(1); a.responde(2); expect(salen).toEqual([1, 2]);
    Falso.todos = []; Falso.fallan = [0]; await expect(abrir(2)).rejects.toThrow("sin memoria");
  });
  it("si uno se cae en marcha, sus cuadros se pierden y se sigue con el otro; el último sí es un error", async () => {
    const { v, salen, da } = await abrir(2), [a, b] = Falso.todos, errores: string[] = []; v.onError((e) => errores.push(e.message)); da(1, 2, 3);
    b.responde(2); a.onerror!({ message: "caído" }); expect(salen).toEqual([2]); expect([v.busy, v.size, a.cerrado, errores]).toEqual([0, 1, true, []]);
    da(4); expect(b.cuadros).toEqual([2, 4]); b.responde(4); expect(salen).toEqual([2, 4]); b.onerror!({ message: "caído" }); expect(errores).toEqual(["caído"]);
  });
  it("si el segundo no contesta al arrancar, no se le espera para siempre", async () => {
    vi.useFakeTimers(); Falso.callan = [1]; const p = abrir(2); await vi.advanceTimersByTimeAsync(10_000); const { v } = await p; expect([v.size, Falso.todos[1].cerrado]).toEqual([1, true]); vi.useRealTimers();
  });
});
