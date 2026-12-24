/** Deletreo (I8 T09, D-I8-19 y D-I8-20): ritmo exacto, letras completas, entrada y salida aparte, y letras dobles que se corren. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { BONE_INDEX, type ClipFile, decodeClip, fk, FR, nFrames, type RigPose } from "@signseal/asl-core";
import { describe, expect, it } from "vitest";
import { type AlphaEntry, letterClip, spellClips, spellTiming } from "@/lib/clips";
import { SPELL_WORDS } from "@/lib/letters";
import { buildPoses, buildSequence, handFollow, isStillLetter, type PlayerClip, REST } from "@/lib/playerPoses";

const PUB = path.resolve(import.meta.dirname, "../../public");
const lib = JSON.parse(readFileSync(path.join(PUB, "avatars/clips.json"), "utf8")) as ClipFile;                      // la biblioteca versionada
const alpha: AlphaEntry[] = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((letra) => ({ letra, mano: Array.from({ length: 21 }, (_, j) => [0.4 + 0.005 * j, 0.7 - 0.01 * j, 0]), ancho: 1, alto: 1 }) as unknown as AlphaEntry);
const armar = (w: string, r: number, rest = true) => buildSequence(spellClips(w, alpha, r), lib, spellTiming(r).trans, rest);
const mano = (p: RigPose) => fk(p).pos[BONE_INDEX.rightHand], lejos = (a: RigPose, b: RigPose) => Math.hypot(...mano(a).map((x, k) => x - mano(b)[k]));
const PALMA = (() => { const f = fk(decodeClip(lib.clips.letter_B)[0]).pos, a = f[BONE_INDEX.rightHand], b = f[BONE_INDEX.rightMiddleProximal]; return Math.hypot(...a.map((x, k) => x - b[k])); })();

describe("ritmo", () => {
  it.each([1, 2, 3, 4])("%i letras por segundo: cada letra empieza en el cuadro más cercano a su hora", (r) => {
    const { hold, trans } = spellTiming(r); let t = 0;
    for (let i = 0; i < 16; i++) { expect(Math.abs(t - (i * 30) / r)).toBeLessThanOrEqual(0.5); expect(hold(i)).toBeGreaterThanOrEqual(3); t += hold(i) + trans; }
  });
  it.each([1, 2, 3, 4])("las 20 palabras van a %i por segundo (± 5 %%)", (r) => {
    for (const w of SPELL_WORDS) if (!/[JZ]/.test(w)) {
      const s = armar(w, r).segments.filter((x) => !x.transition);
      expect(Math.abs((30 * (s.length - 1)) / (s[s.length - 1].start - s[0].start) / r - 1), w).toBeLessThanOrEqual(0.05);
    }
  });
});

describe("la palabra en el reproductor", () => {
  it.each([1, 4])("a %i por segundo, cada letra se ve completa desde su primer cuadro hasta el último", (r) => {
    const q = armar("CHAIR", r), letras = q.segments.filter((x) => !x.transition);
    expect(q.poses).toHaveLength(nFrames(q.frames)); expect(q.slide).toHaveLength(q.poses.length);
    expect(q.segments[0].start).toBe(0); q.segments.slice(1).forEach((s, i) => expect(s.start).toBe(q.segments[i].end)); expect(q.segments[q.segments.length - 1].end).toBe(q.poses.length);
    letras.forEach((s, i) => { const [p] = decodeClip(lib.clips[`letter_${"CHAIR"[i]}`]); for (let t = s.start; t < s.end; t++) expect(q.poses[t].rot).toEqual(p.rot); });
  });
  it("el brazo sube y baja en cuadros aparte, sin saltos, también a 4 por segundo", () => {
    const q = armar("CHAIR", 4), idle = decodeClip(lib.clips.idle)[0];
    expect(q.segments[0]).toEqual({ start: 0, end: REST, clip: 0, transition: true }); expect(q.segments[q.segments.length - 1].end - q.segments[q.segments.length - 1].start).toBe(REST);
    expect(lejos(q.poses[0], idle)).toBeLessThan(0.1 * PALMA); expect(lejos(q.poses[q.poses.length - 1], idle)).toBeLessThan(0.1 * PALMA);
    const paso = (a: number, b: number) => Math.max(...q.poses.slice(a, b).map((p, i) => lejos(p, q.poses[a + i + 1])));
    expect(Math.max(paso(0, REST), paso(q.poses.length - REST - 1, q.poses.length - 1)) / PALMA).toBeLessThan(0.6);     // en los GLB, D-I8-19 pide ≤ 0,5
  });
  it("una letra sola puede quedarse quieta en su sitio", () => {
    const q = armar("B", 1, false); expect(q.segments).toHaveLength(1); expect(new Set(q.poses.map((p) => JSON.stringify(p.rot))).size).toBe(1);
  });
  it("la segunda de una doble se corre hacia afuera, y la cámara sabe cuánto", () => {
    const q = armar("HELLO", 4), [, , a, b] = q.segments.filter((x) => !x.transition), corre = mano(q.poses[a.start])[0] - mano(q.poses[b.start])[0];
    expect(corre / PALMA).toBeGreaterThanOrEqual(0.25);                                          // la derecha de quien seña está en −X
    expect(q.slide[a.start]).toEqual([0, 0, 0]); expect(Math.abs(q.slide[b.start][0] + corre)).toBeLessThan(0.01);
    expect(q.poses[b.start].rot[BONE_INDEX.rightIndexProximal]).toEqual(q.poses[a.start].rot[BONE_INDEX.rightIndexProximal]);
  });
  it("tres iguales se corren cada vez más, y muchas no se alejan sin fin", () => {
    const x = (w: string) => { const q = armar(w, 2); return q.segments.filter((s) => !s.transition).map((s) => q.slide[s.start][0]); };
    const [a, b, c] = x("WWW"); expect(a).toBe(0); expect(b).toBeLessThan(0); expect(c).toBeLessThan(1.5 * b);
    const m = x("AAAAAAA"); expect(m[6]).toBeCloseTo(m[3], 9); expect(x("LAL")).toEqual([0, 0, 0]);
  });
  it("una seña no cambia: ni cuadros de más, ni otras poses", () => {
    const n = 40, frames = new Float32Array(n * FR).fill(0.5), c: PlayerClip = { label: "ZZTEST", kind: "sign", frames, fps: 30, aspect: 1 }, q = buildSequence([c], lib);
    expect(q.segments).toEqual([{ start: 0, end: n, clip: 0, transition: false }]); expect(q.poses).toEqual(buildPoses([c], lib));
    const mixto = buildSequence([letterClip("A", alpha, 10), c], lib); expect(mixto.segments.map((s) => s.end - s.start)).toEqual([REST, 10, 8, n]);
  });
});

describe("cámara del recuadro de la mano", () => {
  it("sigue despacio el trazo de J y Z, llega pronto a una letra quieta y alcanza a la mano si se aleja", () => {
    expect(handFollow(0.02)).toBe(0.05); expect(handFollow(0.02, true)).toBe(0.4); expect(handFollow(0.3)).toBe(1); expect(handFollow(0.3, true)).toBe(1);
    expect([letterClip("J", alpha, 5), letterClip("Z", alpha, 5), letterClip("B", alpha, 5), undefined].map(isStillLetter)).toEqual([false, false, true, false]);
  });
});
