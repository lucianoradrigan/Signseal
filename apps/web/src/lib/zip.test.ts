import { describe, expect, it } from "vitest";
import { crc32, zip } from "./zip";

describe("zip mínimo (exportación del registro)", () => {
  it("crc32 estándar", () => { expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926); });
  it("estructura: cabeceras locales, directorio central y fin", () => {
    const z = zip([{ name: "a.json", data: "{}" }, { name: "landmarks/x.f32", data: new Uint8Array(new Float32Array([1, 2]).buffer) }]);
    const v = new DataView(z.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    const end = z.length - 22;
    expect(v.getUint32(end, true)).toBe(0x06054b50);
    expect(v.getUint16(end + 10, true)).toBe(2);
    const cd = v.getUint32(end + 16, true);
    expect(v.getUint32(cd, true)).toBe(0x02014b50);
  });
});
import { unzipStored } from "./zip";
describe("unzipStored", () => {
  it("lee lo que escribe zip()", () => {
    const f = unzipStored(zip([{ name: "a.json", data: "{\"x\":1}" }, { name: "b/c.f32", data: new Uint8Array([1, 2, 3]) }]));
    expect(new TextDecoder().decode(f["a.json"])).toBe("{\"x\":1}");
    expect(Array.from(f["b/c.f32"])).toEqual([1, 2, 3]);
  });
});
