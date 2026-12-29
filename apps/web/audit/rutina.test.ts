import { describe, expect, it } from "vitest";
// @ts-expect-error: programa de línea de comandos, sin tipos
import { cola, falta, peor } from "../../../tools/audit/rutina.mjs";

describe("rutina contra los videos (D-DIC-02)", () => {
  const bien = { forma: 0, palma: 0, lugar: 0, movimiento: 0, contacto: 0 };
  it("manda el peor aspecto", () => { expect(peor(bien)).toBe(0); expect(peor({ ...bien, palma: 2, forma: 1 })).toBe(2); });
  it("no guarda un juicio incompleto ni una diferencia sin nota", () => {
    expect(falta(bien)).toBeNull(); expect(falta({ ...bien, lugar: undefined })).toContain("lugar"); expect(falta({ ...bien, lugar: 3 })).toContain("lugar");
    expect(falta({ ...bien, lugar: 1, nota: " " })).toContain("nota"); expect(falta({ ...bien, lugar: 1, nota: "más abajo" })).toBeNull();
  });
  it("lo que cambió vuelve primero, y lo revisado que sigue igual no vuelve", () => {
    const hoy = Object.fromEntries(["a", "b", "c", "d", "e"].map((p) => [p, { huella: `${p}1` }]));
    expect(cola(hoy, { a: { huella: "a1" }, e: { huella: "e0" } }, { d: 2 }, { b: "AMARILLA", c: "ROJA" })).toEqual(["e", "d", "c", "b"]);
  });
});
