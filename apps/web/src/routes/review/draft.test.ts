import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReviewInput } from "@signseal/contracts";
import { ApiError, type Card } from "./api";
import { clean, Draft, type Fields, keptFor, unsaved, WAIT } from "./draft";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear(); vi.useFakeTimers();
  // Object.keys(localStorage) da las claves guardadas, como en el navegador
  vi.stubGlobal("localStorage", new Proxy({}, { get: (_, k) => ({ getItem: (x: string) => store.get(x) ?? null, setItem: (x: string, v: string) => void store.set(x, v), removeItem: (x: string) => void store.delete(x) })[k as string], ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }));
});
const T = { kind: "letter", id: "T" } as const, F: Fields = { verdict: "needs_correction", text: "", part: null, hand: null, severity: null, fluent: null, context: { avatar: "woman", clip_sha256: null, playback_sha256: null, glb_sha256: null } };
function api(o: { slow?: number; fail?: () => ApiError | null } = {}) {
  const calls: [string, string][] = [], go = async (kind: string, x: ReviewInput) => { calls.push([kind, x.text]); if (o.slow) await new Promise((r) => setTimeout(r, o.slow)); const e = o.fail?.(); if (e) throw e; return { id: "abc", ...x } as unknown as Card; };
  return { calls, create: (x: ReviewInput) => go("create", x), edit: (_: string, x: ReviewInput) => go("edit", x), remove: async (id: string) => { calls.push(["remove", id]); } };
}

describe("guardado de una corrección (T20)", () => {
  it("se crea una vez y después se edita; sin texto no se guarda", async () => {
    const a = api(), d = new Draft(a, "ana", T, F);
    d.update({ part: "movement" }); await vi.advanceTimersByTimeAsync(WAIT); expect([a.calls, d.state]).toEqual([[], "empty"]);
    d.update({ text: "ha" }); await vi.advanceTimersByTimeAsync(WAIT / 2); d.update({ text: "hacia arriba" }); await vi.advanceTimersByTimeAsync(WAIT);
    expect([a.calls, d.state, d.id]).toEqual([[["create", "hacia arriba"]], "saved", "abc"]);
    d.update({ text: "hacia abajo" }); expect(d.state).toBe("pending"); await vi.advanceTimersByTimeAsync(WAIT); expect(a.calls.at(-1)).toEqual(["edit", "hacia abajo"]);
  });
  it("lo que se escribe mientras se guarda se manda después, sin crear otra ficha", async () => {
    const a = api({ slow: 500 }), d = new Draft(a, "ana", T, F);
    d.update({ text: "uno" }); const f = d.flush(); d.update({ text: "uno dos" }); expect(d.flush()).toBe(f); await vi.advanceTimersByTimeAsync(2000);
    expect(await f).toBe(true); expect(a.calls).toEqual([["create", "uno"], ["edit", "uno dos"]]); expect(d.state).toBe("saved");
  });
  it("si falla, no dice que se guardó y el texto queda en el navegador hasta que se guarda", async () => {
    let down = true; const a = api({ fail: () => (down ? new ApiError("no", 0) : null) }), d = new Draft(a, "ana", T, F);
    d.update({ text: "más alto" }); await vi.advanceTimersByTimeAsync(WAIT); expect([d.state, d.dirty, d.conflict]).toEqual(["error", true, false]);
    expect(unsaved("ana")).toEqual([T]); expect(unsaved("beto")).toEqual([]); expect(keptFor("ana", T)!.fields.text).toBe("más alto");
    down = false; expect(await d.flush()).toBe(true); expect([d.state, unsaved("ana")]).toEqual(["saved", []]);
  });
  it("si la ficha ya no se puede editar, lo escrito pasa a una nueva", async () => {
    let shut = false; const a = api({ fail: () => (shut ? new ApiError("this correction is in_progress", 409) : null) }), d = new Draft(a, "ana", T, F);
    d.update({ text: "uno" }); await vi.advanceTimersByTimeAsync(WAIT); shut = true; d.update({ text: "uno dos" }); await vi.advanceTimersByTimeAsync(WAIT); expect([d.state, d.conflict]).toEqual(["error", true]);
    shut = false; expect(await d.asNew()).toBe(true); expect(a.calls.at(-1)).toEqual(["create", "uno dos"]);
  });
  it("descartar borra la ficha, aunque se estuviera guardando", async () => {
    const a = api({ slow: 500 }), d = new Draft(a, "ana", T, F);
    d.update({ text: "uno" }); void d.flush(); d.update({ text: "uno dos" }); const x = d.discard(); await vi.advanceTimersByTimeAsync(2000); await x;
    expect(a.calls).toEqual([["create", "uno"], ["remove", "abc"]]); expect(unsaved("ana")).toEqual([]);
  });
  it("quita lo que el formato no admite y deja lo demás", () => {
    expect(clean("a\r\nb\u001b[2J \u202e oculto\ttab")).toBe("a\nb[2J  oculto\ttab"); expect(clean("🧏‍♀️ ñ")).toBe("🧏‍♀️ ñ"); expect(clean("x".repeat(3999) + "🧏")).toBe("x".repeat(3999));
  });
});
