/** `?m2=candidato` (N10): cuándo se pide, qué se comprueba y qué pasa si no se puede cargar. */
import { sha256Hex } from "@signseal/asl-core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadCandidate, wantsCandidate } from "./wordCandidate";

const guardado = new Map<string, string>(), ONNX = new Uint8Array([1, 2, 3, 4]);
beforeEach(() => { guardado.clear(); vi.stubGlobal("sessionStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) }); });
afterEach(() => vi.unstubAllGlobals());
const sirve = (sha256: string, ficha = 200) => vi.stubGlobal("fetch", vi.fn(async (u: string) => (u.endsWith("ficha.json") ? new Response(JSON.stringify({ nombre: "x_s0", onnx: { sha256 } }), { status: ficha }) : new Response(ONNX))));

it("solo con ?m2=candidato; se recuerda en la pestaña y otro valor lo quita", () => {
  expect(wantsCandidate("")).toBe(false); expect(wantsCandidate("?m2=otro")).toBe(false);
  expect(wantsCandidate("?m2=candidato")).toBe(true); expect(wantsCandidate("?sign=x")).toBe(true);
  expect(wantsCandidate("?m2=actual")).toBe(false); expect(wantsCandidate("")).toBe(false);
});
it("entrega el modelo solo si su SHA-256 es el de la ficha", async () => {
  sirve(await sha256Hex(ONNX)); expect(await loadCandidate()).toEqual({ info: { name: "x_s0", sha: await sha256Hex(ONNX) }, bytes: ONNX });
  sirve("0".repeat(64)); const r = await loadCandidate(); expect(r.bytes).toBeUndefined(); expect(r.info.error).toMatch(/SHA-256/);
});
it("si no hay candidato, lo dice y no entrega nada", async () => { sirve("", 404); expect(await loadCandidate()).toEqual({ info: { error: "ficha.json: HTTP 404" } }); });
