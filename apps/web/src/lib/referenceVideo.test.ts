/** Qué cuadro del video corresponde a cada instante del reproductor (T18; D-I8-62, puntos 1 y 2). */
import type { ClipFile, Frames } from "@signseal/asl-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSequence, type ClipLib, type PlayerClip } from "./playerPoses";
import { findReference, referenceOf } from "./referenceVideo";

const FR = 132 * 4, NTSC = 30000 / 1001, cuadros = (n: number) => new Float32Array(n * FR).fill(0.5) as Frames;
const sena = (g: string, n: number, fps = 30): PlayerClip => ({ label: g, kind: "sign", frames: cuadros(n), fps, id: `LP:${g}`, aspect: 16 / 9, file: `lhts/${g}.f16` }), letra = (L: string, n = 12): PlayerClip => ({ label: L, kind: "letter", frames: cuadros(n), id: L, aspect: 1 });
const LIB = { version: 1, fps: 30, nb: 59, clips: {}, i8: ["A", "J"] } as unknown as ClipLib;
const idx = (...s: [PlayerClip, number, number, number][]) => ({ clips: Object.fromEntries(s.map(([c, i0, n, fps]) => [c.file!, { v: `${c.label}.mp4`, i0, n, fps }])), letters: { A: { v: "abc.mp4", at: [216] }, J: { v: "abc.mp4", at: [10, 10, 11, 12, 13, 13] } } });
const ref = (clips: PlayerClip[], x: Parameters<typeof referenceOf>[3], lib: ClipLib | null = LIB) => { const tl = buildSequence(clips, lib, 8, false); return { tl, r: referenceOf(tl, clips, lib, x)!, T: tl.frames.length / FR }; };

describe("cuadro del video en cada instante", () => {
  it.each([[30, 60], [NTSC, 60]])("a %f fps, el cuadro k del clip es el i0 + k", (fps, n) => {
    const a = sena("a", n, fps), { r, T } = ref([a], idx([a, 20, n, fps])); expect(T).toBe(n);
    for (let t = 0; t < T; t++) expect(r.at(t)).toEqual({ v: "a.mp4", f: 20 + t }); expect(r.at(10.4)!.f).toBe(30); expect(r.at(10.6)!.f).toBe(31); expect(r.frames).toHaveLength(n);
  });
  it.each([24, 25, 50, 59.94])("a %f fps, el mismo instante del video, con medio cuadro de margen", (fps) => {
    const n = Math.round(2 * fps), a = sena("a", n, fps), { r, T } = ref([a], idx([a, 7, n, fps]));
    for (let t = 0; t <= T - 1; t += 0.5) expect(Math.abs(Math.min((n - 1) / fps, t / 30) - (r.at(t)!.f - 7) / fps), `t=${t}`).toBeLessThanOrEqual(0.5 / fps + 1e-6);
    expect(7 + n - 1 - r.at(T - 1)!.f, "llega al final").toBeLessThanOrEqual(fps / 30); expect(r.frames.every((x) => x.f >= 7 && x.f < 7 + n)).toBe(true);
  });
  it("entre dos señas pasa de la última imagen de una a la primera de la otra, en la mitad", () => {
    const a = sena("a", 40), b = sena("b", 30), { tl, r } = ref([a, b], idx([a, 0, 40, 30], [b, 100, 30, 30])), s = tl.segments.filter((g) => !g.transition), hueco = Array.from({ length: s[1].start - s[0].end }, (_, i) => r.at(s[0].end + i)!);
    expect(r.at(s[0].end - 1)).toEqual({ v: "a.mp4", f: 39 }); expect(r.at(s[1].start)).toEqual({ v: "b.mp4", f: 100 }); expect(new Set(hueco.map((x) => `${x.v}${x.f}`))).toEqual(new Set(["a.mp439", "b.mp4100"]));
  });
  it("una seña sin video deja el panel vacío solo en su tramo", () => { const a = sena("a", 40), b = { ...sena("b", 30), file: undefined }, { tl, r } = ref([a, b], idx([a, 0, 40, 30])), s = tl.segments.filter((g) => !g.transition); expect(r.at(5)!.f).toBe(5); expect(r.at(s[1].start + 5)).toBeNull(); });
  it("letras: la quieta tiene un cuadro y la que se mueve recorre los suyos", () => {
    const { tl, r } = ref([letra("A"), letra("J")], idx()), s = tl.segments.filter((g) => !g.transition); expect(r.at(3)).toEqual({ v: "abc.mp4", f: 216 });
    expect([r.at(s[1].start)!.f, r.at(s[1].end - 1)!.f]).toEqual([10, 13]);
  });
  it("sin ningún video no hay comparador", () => { const a = sena("a", 40); expect(referenceOf(buildSequence([a], LIB, 8, false), [a], LIB, {})).toBeNull(); });
});

describe("findReference", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("no pregunta a la red si nada sale de un video de esta máquina", async () => {
    const f = vi.fn(); vi.stubGlobal("fetch", f); const lib = { ...LIB, i8: undefined } as ClipLib & ClipFile, cs = [{ ...sena("a", 40), file: undefined }, letra("A")];
    expect(await findReference(buildSequence(cs, lib, 8, false), cs, lib)).toBeNull(); expect(f).not.toHaveBeenCalled();
  });
  it("una página en lugar del índice (otro servidor) es no tener video", async () => {
    vi.stubGlobal("fetch", async () => new Response("<!doctype html>", { headers: { "content-type": "text/html" } })); const a = sena("a", 40);
    expect(await findReference(buildSequence([a], LIB, 8, false), [a], LIB)).toBeNull();
  });
});

describe("color de los cuadros", () => {
  // un cuadro de 4 × 2 de un solo color, en YUV 4:2:0 con cada formato
  const pinta = async (yuv: [number, number, number], nv12: boolean, cs: { matrix?: string; fullRange?: boolean }) => {
    vi.stubGlobal("self", {}); const { toRgba } = await import("./referenceVideo.worker"); vi.unstubAllGlobals();
    const [y, u, v] = yuv, raw = Uint8Array.from([...Array<number>(8).fill(y), ...(nv12 ? [u, v, u, v] : [u, u, v, v])]), px = new Uint32Array(8);
    toRgba(raw, nv12 ? [{ offset: 0, stride: 4 }, { offset: 8, stride: 4 }] : [{ offset: 0, stride: 4 }, { offset: 8, stride: 2 }, { offset: 10, stride: 2 }], nv12, 4, 2, cs, px);
    expect(new Set(px).size).toBe(1); return [px[0] & 255, (px[0] >> 8) & 255, (px[0] >> 16) & 255, px[0] >>> 24];
  };
  const cerca = (a: number[], b: number[]) => a.forEach((x, i) => expect(Math.abs(x - b[i]), `${a} y ${b}`).toBeLessThanOrEqual(2));
  it.each([true, false])("negro, blanco y rojo en BT.709 y BT.601 (NV12: %s)", async (nv12) => {
    cerca(await pinta([16, 128, 128], nv12, {}), [0, 0, 0, 255]); cerca(await pinta([235, 128, 128], nv12, {}), [255, 255, 255, 255]);
    cerca(await pinta([63, 102, 240], nv12, { matrix: "bt709" }), [255, 0, 0, 255]); cerca(await pinta([81, 90, 240], nv12, { matrix: "smpte170m" }), [255, 0, 0, 255]);
    cerca(await pinta([255, 128, 128], nv12, { fullRange: true }), [255, 255, 255, 255]); cerca(await pinta([100, 128, 128], nv12, { fullRange: true }), [100, 100, 100, 255]);
  });
});
