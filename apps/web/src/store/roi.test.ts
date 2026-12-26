/** Recuadros guardados (M02): sobreviven a una recarga, y un almacenamiento roto o prohibido no rompe la práctica. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SavedBox } from "./roi";

const KEY = "signseal.roi.v1", caja: SavedBox = { preset: "webcam", roi: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 } };
const memoria = (m = new Map<string, string>()) => ({ m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
/** como abrir la página de nuevo */
const abrir = async () => { vi.resetModules(); return (await import("./roi")).useRoi; };

beforeEach(() => { vi.stubGlobal("localStorage", memoria()); });
afterEach(() => { vi.unstubAllGlobals(); });

it("cada cámara conserva el suyo al recargar", async () => {
  const a = await abrir();
  a.getState().save("abc|landscape|right", caja);
  a.getState().save("abc|portrait|right", { preset: "mobile", roi: { ...caja.roi, x: 0.5 } });
  const b = await abrir();
  expect(b).not.toBe(a);
  expect(b.getState().boxes).toEqual({ "abc|landscape|right": caja, "abc|portrait|right": { preset: "mobile", roi: { ...caja.roi, x: 0.5 } } });
  b.getState().clear();
  expect((await abrir()).getState().boxes).toEqual({});
});
it("un texto dañado o un recuadro inválido se ignoran", async () => {
  localStorage.setItem(KEY, "{no es json");
  expect((await abrir()).getState().boxes).toEqual({});
  localStorage.setItem(KEY, JSON.stringify({ state: { boxes: { bien: caja, sinRoi: { preset: "webcam" }, nulo: null, texto: { ...caja, roi: { ...caja.roi, w: "1" } }, otro: { ...caja, preset: "tv" } } }, version: 0 }));
  expect((await abrir()).getState().boxes).toEqual({ bien: caja });
});
it("si el navegador no deja leer ni guardar, dura lo que la página", async () => {
  const no = () => { throw new DOMException("no", "SecurityError"); };
  vi.stubGlobal("localStorage", { getItem: no, setItem: no, removeItem: no });
  const s = await abrir();
  expect(() => s.getState().save("k", caja)).not.toThrow();
  expect(s.getState().boxes.k).toEqual(caja);
});
it("la pregunta de si la mano cabe se contesta una vez por cámara, y sigue contestada al recargar (P-ML-04)", async () => {
  const a = await abrir(); a.getState().confirm("abc"); a.getState().confirm("abc");
  expect((await abrir()).getState().asked).toEqual(["abc"]);
  localStorage.setItem(KEY, JSON.stringify({ state: { boxes: { bien: caja } }, version: 0 }));                  // guardado antes de que existiera la pregunta
  expect((await abrir()).getState()).toMatchObject({ asked: [], boxes: { bien: caja } });
  localStorage.setItem(KEY, JSON.stringify({ state: { asked: ["abc", 3, null] }, version: 0 })); const b = await abrir(); expect(b.getState().asked).toEqual(["abc"]);
  b.getState().clear(); expect((await abrir()).getState().asked).toEqual([]);
});
