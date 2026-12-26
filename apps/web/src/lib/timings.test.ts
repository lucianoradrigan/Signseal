/** Tope de la base de tiempos (M07). Guardar, recargar y borrar se prueban en el navegador: `e2e/practica_tiempos.spec.ts`. */
import { expect, it } from "vitest";
import { CAP, overflow } from "@/lib/timings";

const fila = (id: number, latency_ms: number | null, hand: "left" | "right" = "right") =>
  ({ id, letter: "F", mode: "letters" as const, hand, at: new Date(Date.UTC(2026, 11, 26, 0, 0, id)).toISOString(), avatar: true, ...(latency_ms === null ? { ok: false as const, latency_ms } : { ok: true as const, latency_ms }) });

it("hasta 200 no sobra ninguno; después, los más antiguos, lleguen en el orden que lleguen", () => {
  const xs = Array.from({ length: CAP }, (_, i) => fila(i, 3000 - i));
  expect(CAP).toBe(200); expect(overflow(xs)).toEqual([]);
  expect(overflow([...xs, fila(200, 2000)])).toEqual([0]); expect(overflow([fila(201, 2000), fila(200, null), ...xs].reverse())).toEqual([0, 1]);
});
it("la mejor marca de cada mano no se borra, aunque sea la más antigua", () => {
  const xs = [fila(0, 500), fila(1, 700, "left"), fila(2, null), ...Array.from({ length: CAP }, (_, i) => fila(i + 3, 2000 + i, i % 2 ? "left" : "right"))];
  expect(overflow(xs)).toEqual([2, 3, 4]);
});
