import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepAwake, openCamera } from "../src/camera";

/** Salir en cualquier momento del arranque no deja la cámara encendida ni la pantalla bloqueada (H12). */
class Pista { readyState = "live"; stop() { this.readyState = "ended"; } getSettings() { return { width: 960, height: 540, frameRate: 30 }; } }
const flujo = () => { const t = new Pista(); return { t, getTracks: () => [t], getVideoTracks: () => [t] }; };
const promesa = <T,>() => { let ok!: (v: T) => void, no!: (e: unknown) => void; const p = new Promise<T>((a, b) => { ok = a; no = b; }); return { p, ok, no }; };
const turno = () => new Promise((r) => setTimeout(r, 0));
const cortado = () => new DOMException("The play() request was interrupted because the media was removed from the document.", "AbortError");

let getUserMedia: ReturnType<typeof vi.fn>, request: ReturnType<typeof vi.fn>;
beforeEach(() => { getUserMedia = vi.fn(); request = vi.fn(); vi.stubGlobal("navigator", { mediaDevices: { getUserMedia }, wakeLock: { request } }); });
afterEach(() => { vi.unstubAllGlobals(); });
const video = (play: () => Promise<void>) => ({ srcObject: null as unknown, muted: false, playsInline: false, play, videoWidth: 960, videoHeight: 540 }) as unknown as HTMLVideoElement;

describe("openCamera", () => {
  it("si play() falla, apaga la cámara y conserva el error", async () => {
    const s = flujo(), v = video(() => Promise.reject(cortado())); getUserMedia.mockResolvedValue(s);
    await expect(openCamera(v, "hd", new AbortController().signal)).rejects.toThrow("interrupted");
    expect(s.t.readyState).toBe("ended"); expect(v.srcObject).toBeNull();
  });
  it("si se sale mientras se pide el permiso, apaga la cámara al recibirla y no la muestra", async () => {
    const s = flujo(), g = promesa<unknown>(), play = vi.fn(async () => {}), v = video(play), ac = new AbortController(); getUserMedia.mockReturnValue(g.p);
    const r = openCamera(v, "hd", ac.signal), fin = expect(r).rejects.toMatchObject({ name: "AbortError" });
    ac.abort(); g.ok(s); await fin;
    expect(s.t.readyState).toBe("ended"); expect(v.srcObject).toBeNull(); expect(play).not.toHaveBeenCalled();
  });
  it("si se sale mientras arranca el video, la apaga en ese instante, sin esperar a play()", async () => {
    const s = flujo(), p = promesa<void>(), v = video(() => p.p), ac = new AbortController(); getUserMedia.mockResolvedValue(s);
    const r = openCamera(v, "hd", ac.signal), fin = expect(r).rejects.toBeDefined();
    await turno(); expect(s.t.readyState).toBe("live");
    ac.abort(); expect(s.t.readyState).toBe("ended");
    p.ok(); await fin;
  });
  it("ya encendida, salir la apaga, y no toca el video si otro intento ya puso su cámara", async () => {
    const s = flujo(), v = video(async () => {}), ac = new AbortController(); getUserMedia.mockResolvedValue(s);
    await openCamera(v, "hd", ac.signal); expect(v.srcObject).toBe(s);
    const otra = flujo(); v.srcObject = otra as unknown as MediaStream;
    ac.abort(); expect(s.t.readyState).toBe("ended"); expect(v.srcObject).toBe(otra); expect(otra.t.readyState).toBe("live");
  });
  it("si ya se salió, ni siquiera pide la cámara", async () => {
    await expect(openCamera(video(async () => {}), "hd", AbortSignal.abort())).rejects.toMatchObject({ name: "AbortError" });
    expect(getUserMedia).not.toHaveBeenCalled();
  });
});

describe("keepAwake", () => {
  it("si se sale mientras se pide, suelta el bloqueo al recibirlo", async () => {
    const g = promesa<unknown>(), release = vi.fn(async () => {}), ac = new AbortController(); request.mockReturnValue(g.p);
    const r = keepAwake(ac.signal); ac.abort(); g.ok({ release }); await r;
    expect(release).toHaveBeenCalledTimes(1);
  });
  it("lo suelta al salir, y no antes", async () => {
    const release = vi.fn(async () => {}), ac = new AbortController(); request.mockResolvedValue({ release });
    await keepAwake(ac.signal); expect(release).not.toHaveBeenCalled();
    ac.abort(); expect(release).toHaveBeenCalledTimes(1);
  });
  it("al volver a la pestaña lo pide de nuevo, porque el navegador lo soltó al ocultarla; después de salir, no", async () => {
    const doc = Object.assign(new EventTarget(), { hidden: false }), ver = (hidden: boolean) => { doc.hidden = hidden; doc.dispatchEvent(new Event("visibilitychange")); return turno(); };
    vi.stubGlobal("document", doc);
    const locks: { release: ReturnType<typeof vi.fn> }[] = [], ac = new AbortController(); request.mockImplementation(async () => { const l = { release: vi.fn(async () => {}) }; locks.push(l); return l; });
    await keepAwake(ac.signal); await ver(true); expect(locks).toHaveLength(1);
    await ver(false); expect(locks).toHaveLength(2);
    ac.abort(); expect(locks[1].release).toHaveBeenCalledTimes(1);
    await ver(true); await ver(false); expect(locks).toHaveLength(2);
  });
  it("sin Wake Lock o si se niega, sigue sin error", async () => {
    request.mockRejectedValue(new DOMException("no", "NotAllowedError")); await keepAwake(new AbortController().signal);
    vi.stubGlobal("navigator", {}); await keepAwake(new AbortController().signal);
  });
});
