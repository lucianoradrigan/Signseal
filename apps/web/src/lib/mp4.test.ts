/** Lector de MP4 del comparador (T18): el número de cuadro es su puesto al verlo, como cuentan OpenCV y ffmpeg. */
import { describe, expect, it } from "vitest";
import { readVideoTrack, runsFor, type VideoTrack } from "./mp4";

const u32 = (...x: number[]) => x.flatMap((n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]), txt = (s: string) => [...s].map((c) => c.charCodeAt(0));
const box = (t: string, ...b: number[][]) => { const x = b.flat(); return [...u32(x.length + 8), ...txt(t), ...x]; }, full = (t: string, ...b: number[][]) => box(t, u32(0), ...b), cero = (n: number) => Array<number>(n).fill(0);
interface Pista { sizes: number[]; stts: number[][]; ctts?: number[][]; stss?: number[]; stsc: number[][]; stco: number[]; elst?: number[][]; entry?: string; cfg?: number[]; hdlr?: string; co64?: boolean }
const trak = (p: Pista) => box("trak",
  ...(p.elst ? [box("edts", full("elst", u32(p.elst.length), u32(...p.elst.flat())))] : []),
  box("mdia", full("hdlr", u32(0), txt(p.hdlr ?? "vide"), cero(13)), box("minf", box("stbl",
    full("stsd", u32(1), box(p.entry ?? "avc1", cero(24), [2, 128, 1, 104], cero(50), p.cfg ?? box("avcC", [1, 0x64, 0, 0x1f, 0xff]))),
    full("stts", u32(p.stts.length, ...p.stts.flat())), ...(p.ctts ? [full("ctts", u32(p.ctts.length, ...p.ctts.flat()))] : []), ...(p.stss ? [full("stss", u32(p.stss.length, ...p.stss))] : []),
    full("stsc", u32(p.stsc.length, ...p.stsc.flat())), full("stsz", u32(0, p.sizes.length, ...p.sizes)), p.co64 ? full("co64", u32(p.stco.length, ...p.stco.flatMap((x) => [0, x]))) : full("stco", u32(p.stco.length, ...p.stco))))));
const mp4 = (...t: number[][]) => new Uint8Array([...box("ftyp", txt("isom")), ...box("moov", ...t)]).buffer;
// I P B B | I P: dos grupos; en el archivo van I0 P3 B1 B2 I4 P5
const B: Pista = { sizes: [10, 20, 30, 40, 50, 60], stts: [[6, 100]], ctts: [[1, 100], [1, 300], [2, 0], [2, 100]], stss: [1, 5], stsc: [[1, 2, 1], [3, 1, 1]], stco: [1000, 2000, 3000, 4000] };

describe("readVideoTrack", () => {
  it("numera en el orden en que se ven, no en el del archivo, y encuentra cada muestra", () => {
    const t = readVideoTrack(mp4(trak({ ...B, sizes: [1], stts: [[1, 1]], ctts: undefined, stco: [9], hdlr: "soun" }), trak(B)));
    expect(t.samples.map((s) => s.frame)).toEqual([0, 3, 1, 2, 4, 5]); expect(t.samples.map((s) => s.offset)).toEqual([1000, 1010, 2000, 2030, 3000, 4000]);
    expect(t.samples.map((s) => s.key)).toEqual([true, false, false, false, true, false]); expect([t.codec, t.width, t.height, t.frames]).toEqual(["avc1.64001f", 640, 360, 6]); expect([...t.description!]).toEqual([1, 0x64, 0, 0x1f, 0xff]);
  });
  it("la lista de edición descarta lo de antes de su comienzo", () => { const t = readVideoTrack(mp4(trak({ ...B, elst: [[500, 200, 65536]] }))); expect(t.samples.map((s) => s.frame)).toEqual([-1, 2, 0, 1, 3, 4]); expect(t.frames).toBe(5); });
  it("una edición vacía al principio no descarta nada", () => expect(readVideoTrack(mp4(trak({ ...B, elst: [[50, -1, 65536], [500, 100, 65536]] }))).frames).toBe(6));
  it("sin stss todas son clave; con co64, las posiciones son las mismas", () => { const t = readVideoTrack(mp4(trak({ ...B, stss: undefined, co64: true }))); expect(t.samples.every((s) => s.key)).toBe(true); expect(t.samples[5].offset).toBe(4000); });
  it("AV1 y VP9", () => {
    expect(readVideoTrack(mp4(trak({ ...B, entry: "av01", cfg: box("av1C", [0x81, 0x08, 0x0c, 0]) }))).codec).toBe("av01.0.08M.08");
    expect(readVideoTrack(mp4(trak({ ...B, entry: "vp09", cfg: box("vpcC", u32(0x01000000), [0, 31, 0x80, 1]) }))).codec).toBe("vp09.00.31.08");
  });
  it.each([["no es un MP4", new Uint8Array(txt("<!doctype html><html></html>")).buffer, /not an MP4/], ["un formato que no se conoce", mp4(trak({ ...B, entry: "hvc1" })), /unsupported video format \(hvc1\)/], ["sin video", mp4(trak({ ...B, hdlr: "soun" })), /no video track/], ["fragmentado", mp4(trak({ ...B, sizes: [] })), /fragmented/]] as [string, ArrayBuffer, RegExp][])("%s: lo dice", (_, b, e) => expect(() => readVideoTrack(b)).toThrow(e));
});

describe("runsFor", () => {
  const t = readVideoTrack(mp4(trak(B)));
  it("empieza en el cuadro clave y no decodifica lo que no hace falta", () => { expect(runsFor(t, [2])).toEqual([[0, 3]]); expect(runsFor(t, [5])).toEqual([[4, 5]]); expect(runsFor(t, [0])).toEqual([[0, 0]]); });
  it("junta tramos seguidos y no repite cuadros", () => { expect(runsFor(t, [2, 5, 2])).toEqual([[0, 5]]); expect(runsFor(t, [0, 5])).toEqual([[0, 0], [4, 5]]); });
  it("un cuadro que se ve antes que su clave necesita el grupo anterior", () => {
    const s = (frame: number, key = false) => ({ offset: 0, size: 1, key, frame }), g: VideoTrack = { codec: "", width: 1, height: 1, frames: 5, samples: [s(0, true), s(1), s(4, true), s(2), s(3)] };
    expect(runsFor(g, [3])).toEqual([[0, 4]]); expect(runsFor(g, [4])).toEqual([[2, 2]]);
  });
  it("un cuadro que no existe no da ningún tramo", () => expect(runsFor(t, [99])).toEqual([]));
});
