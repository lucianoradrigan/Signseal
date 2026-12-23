import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Chip, FR, nFrames } from "@signseal/asl-core";
import { atPlayerSpeed, chipClips, signClip } from "@/lib/clips";
import type { LpEntry } from "@/lib/lifeprint";
import type { Sign } from "@/lib/signs";

/** H1 (I8 T03): Words y Look up llevan el fps del video hasta el reproductor. */
const NTSC = 30000 / 1001;
const sign = (g: string): Sign => ({ sign_id: `LP:${g}`, glosa: g, variantes_de_glosa: [g], plantilla_validada: false, plantilla: null, limitacion: null });
const entry = (g: string, n: number, fps: number): LpEntry => ({ glosa: g, file: `lhts/${g}.f16`, n, fps, aspect: 16 / 9, sign_id: null, titulo: "", video_id: "" });
const f16 = (n: number) => new Uint16Array(n * FR).fill(0x3800).buffer;          // 0x3800 = 0,5
const words: [string, number, number][] = [["w24", 49, 24], ["w25", 51, 25], ["w29", 60, NTSC], ["w60", 121, 60]];
const lp = new Map(words.map(([g, n, fps]) => [`LP:${g}`, entry(g, n, fps)]));
const errorCuadros = (mostrados: number, n: number, fps: number) => Math.abs((mostrados - 1) / 30 - (n - 1) / fps) * 30;

afterEach(() => vi.unstubAllGlobals());
const servir = (ok = true) => vi.stubGlobal("fetch", async (u: string) => {
  const w = words.find(([g]) => u.endsWith(`/${g}.f16`));
  return w && ok ? new Response(f16(w[1])) : new Response("", { status: 404 });
});

describe("velocidad de los clips de video", () => {
  for (const [g, n, fps] of words) it(`Words: ${fps.toFixed(2)} fps, misma duración que el video (±1 cuadro)`, async () => {
    servir();
    const c = await signClip(sign(g), lp.get(`LP:${g}`), "pkg");
    expect(c.fps).toBe(fps);
    expect(errorCuadros(nFrames(atPlayerSpeed(c).frames), n, fps)).toBeLessThanOrEqual(1);
  });

  it("Look up: en una frase, cada seña lleva el fps de su propio video", async () => {
    servir();
    const chips = words.map(([g]) => ({ kind: "sign", sign_id: `LP:${g}`, gloss: g.toUpperCase() }) as unknown as Chip);
    const out = await chipClips(chips, { signs: words.map(([g]) => sign(g)), byId: lp, alpha: [], pkg: "pkg", hold: 15 });
    expect(out.map((c) => [c.chip, c.label, c.id])).toEqual(words.map(([g], i) => [i, g.toUpperCase(), `LP:${g}`]));
    out.forEach((c, i) => expect(errorCuadros(nFrames(atPlayerSpeed(c).frames), words[i][1], words[i][2])).toBeLessThanOrEqual(1));
  });

  it("aplicarla dos veces no vuelve a cambiar la velocidad", async () => {
    servir();
    const c = atPlayerSpeed(await signClip(sign("w60"), lp.get("LP:w60"), "pkg"));
    expect(atPlayerSpeed(c)).toBe(c);
  });

  it("si falta el archivo del clip, avisa en vez de mostrar basura", async () => {
    servir(false);
    await expect(signClip(sign("w24"), lp.get("LP:w24"), "pkg")).rejects.toThrow("no reference clip");
  });
});

// Clips reales de esta máquina (fuera de git): solo se leen los índices.
const PRIV = path.resolve(import.meta.dirname, "../../public/avatars/private");
const indices = ["lifeprint", "lhts"].map((d) => path.join(PRIV, d, "index.json"));
describe.skipIf(!indices.every(existsSync))("clips reales de esta máquina", () => {
  it("todos duran lo mismo que su video (±1 cuadro)", () => {
    const todos = indices.flatMap((f) => (JSON.parse(readFileSync(f, "utf8")) as { senas: LpEntry[] }).senas);
    const mal = (e: LpEntry, n: number) => errorCuadros(n, e.n, e.fps) > 1;
    const tras = todos.map((e) => nFrames(atPlayerSpeed({ label: e.glosa, kind: "sign", frames: new Float32Array(e.n * FR), fps: e.fps }).frames));
    const cambian = todos.filter((e, i) => tras[i] !== e.n);
    console.info(`[T03] ${todos.length} clips; antes fuera de ±1 cuadro: ${todos.filter((e) => mal(e, e.n)).length}; cambian de velocidad: ${cambian.length}`
      + ` (${cambian.map((e) => `${e.glosa}: ${e.n} → ${tras[todos.indexOf(e)]} cuadros`).join("; ")})`);
    expect(todos.filter((e, i) => mal(e, tras[i])).map((e) => e.glosa)).toEqual([]);
  });
});
