/**
 * Lo justo de un MP4 para decodificar cuadros sueltos con WebCodecs (I8, T18): la pista de video, dónde está cada muestra, cuáles son clave y en qué
 * orden se ven. El número de cuadro es su puesto en ese orden, que es como los contaron OpenCV y ffmpeg al sacar los landmarks. Sin MP4 fragmentado.
 */
export interface Sample { offset: number; size: number; key: boolean; /** puesto en el orden en que se ven; -1 si la lista de edición lo descarta */ frame: number }
export interface VideoTrack { codec: string; description?: Uint8Array; width: number; height: number; /** en el orden en que se decodifican */ samples: Sample[]; frames: number }

type Box = { type: string; a: number; z: number };
export function readVideoTrack(buf: ArrayBuffer): VideoTrack {
  const d = new DataView(buf), u8 = new Uint8Array(buf), type = (o: number) => String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]);
  const boxes = (a: number, z: number): Box[] => {
    const out: Box[] = [];
    for (let o = a; o + 8 <= z;) { let n = d.getUint32(o), h = 8; if (n === 1) { n = Number(d.getBigUint64(o + 8)); h = 16; } else if (n === 0) n = z - o; if (n < h || o + n > z) break; out.push({ type: type(o + 4), a: o + h, z: o + n }); o += n; }
    return out;
  };
  const find = (b: Box | undefined, ...names: string[]): Box | undefined => names.reduce<Box | undefined>((x, n) => x && boxes(x.a, x.z).find((y) => y.type === n), b);
  const moov = boxes(0, buf.byteLength).find((b) => b.type === "moov"); if (!moov) throw new Error("not an MP4 file");
  const trak = boxes(moov.a, moov.z).filter((b) => b.type === "trak").find((t) => { const h = find(t, "mdia", "hdlr"); return h && type(h.a + 8) === "vide"; });
  const stbl = find(trak, "mdia", "minf", "stbl"), stsd = find(stbl, "stsd"); if (!stbl || !stsd) throw new Error("no video track");
  const get = (n: string) => find(stbl, n), rows = (b: Box) => d.getUint32(b.a + 4);

  // tamaños, tiempos (dts + ctts) y claves, en orden de decodificación
  const stsz = get("stsz")!, same = d.getUint32(stsz.a + 4), N = d.getUint32(stsz.a + 8), size = (i: number) => same || d.getUint32(stsz.a + 12 + i * 4), pts = new Float64Array(N);
  if (!N) throw new Error("fragmented MP4 files are not supported");
  const stts = get("stts")!; for (let r = 0, i = 0, t = 0; r < rows(stts); r++) for (let k = d.getUint32(stts.a + 8 + r * 8), dt = d.getUint32(stts.a + 12 + r * 8); k > 0 && i < N; k--) { pts[i++] = t; t += dt; }
  const ctts = get("ctts"); if (ctts) for (let r = 0, i = 0; r < rows(ctts); r++) for (let k = d.getUint32(ctts.a + 8 + r * 8), c = d.getInt32(ctts.a + 12 + r * 8); k > 0 && i < N; k--) pts[i++] += c;
  const stss = get("stss"), keys = stss && new Set(Array.from({ length: rows(stss) }, (_, r) => d.getUint32(stss.a + 8 + r * 4) - 1));
  // dónde está cada muestra
  const stsc = get("stsc")!, stco = get("stco"), co = stco ?? get("co64")!, chunks = rows(co), offset = new Float64Array(N);
  for (let r = 0, i = 0; r < rows(stsc); r++) {
    const o = stsc.a + 8 + r * 12, first = d.getUint32(o), per = d.getUint32(o + 4), last = r + 1 < rows(stsc) ? d.getUint32(o + 12) - 1 : chunks;
    for (let c = first; c <= last; c++) { let p = stco ? d.getUint32(co.a + 8 + (c - 1) * 4) : Number(d.getBigUint64(co.a + 8 + (c - 1) * 8)); for (let k = 0; k < per && i < N; k++) { offset[i] = p; p += size(i++); } }
  }
  // lista de edición: lo que queda antes de su comienzo no se ve ni se cuenta
  const elst = find(trak, "edts", "elst"); let from = -Infinity;
  if (elst) { const v1 = u8[elst.a] === 1; for (let r = 0; r < rows(elst); r++) { const o = elst.a + 8 + r * (v1 ? 20 : 12), m = v1 ? Number(d.getBigInt64(o + 8)) : d.getInt32(o + 4); if (m >= 0) { from = m; break; } } }
  const order = Array.from(pts.keys()).filter((i) => pts[i] >= from).sort((x, y) => pts[x] - pts[y]), frame = new Int32Array(N).fill(-1); order.forEach((i, k) => { frame[i] = k; });

  const e = stsd.a + 8, entry = type(e + 4), cfg = boxes(e + 8 + 78, e + d.getUint32(e)), box = (n: string) => cfg.find((b) => b.type === n), hex = (o: number) => u8[o].toString(16).padStart(2, "0"), two = (n: number) => String(n).padStart(2, "0");
  let codec = "", description: Uint8Array | undefined;
  if (/^avc[13]$/.test(entry) && box("avcC")) { const b = box("avcC")!; codec = `avc1.${hex(b.a + 1)}${hex(b.a + 2)}${hex(b.a + 3)}`; description = u8.slice(b.a, b.z); }
  else if (entry === "av01" && box("av1C")) { const b = box("av1C")!, p = u8[b.a + 1], q = u8[b.a + 2]; codec = `av01.${p >> 5}.${two(p & 31)}${q >> 7 ? "H" : "M"}.${q & 0x40 ? (q & 0x20 ? 12 : 10) : "08"}`; }
  else if (entry === "vp09" && box("vpcC")) { const b = box("vpcC")!; codec = `vp09.${two(u8[b.a + 4])}.${two(u8[b.a + 5])}.${two(u8[b.a + 6] >> 4)}`; }
  else throw new Error(`unsupported video format (${entry})`);
  return { codec, description, width: d.getUint16(e + 8 + 24), height: d.getUint16(e + 8 + 26), frames: order.length,
    samples: Array.from({ length: N }, (_, i) => ({ offset: offset[i], size: size(i), key: keys ? keys.has(i) : true, frame: frame[i] })) };
}

/**
 * Tramos de muestras que hay que decodificar para ver esos cuadros, cada uno desde un cuadro clave. Un cuadro que se ve antes que la clave que lo
 * precede en el archivo necesita también el grupo anterior.
 */
export function runsFor(t: VideoTrack, frames: Iterable<number>): [number, number][] {
  const at = new Map(t.samples.flatMap((s, i) => (s.frame >= 0 ? [[s.frame, i] as const] : []))), runs: [number, number][] = [];
  for (const i of [...new Set(frames)].flatMap((f) => at.get(f) ?? []).sort((a, b) => a - b)) {
    let k = i; while (k > 0 && !(t.samples[k].key && t.samples[k].frame <= t.samples[i].frame)) k--;
    const u = runs.at(-1); if (u && k <= u[1] + 1) u[1] = Math.max(u[1], i); else runs.push([k, i]);
  }
  return runs;
}
