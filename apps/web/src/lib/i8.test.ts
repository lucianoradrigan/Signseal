/** I8: `private/i8/activos.json` elige versiones nuevas letra por letra y palabra por palabra, y borrarlo devuelve exactamente lo de antes. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { ClipFile } from "@signseal/asl-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const PUB = path.resolve(import.meta.dirname, "../../public"), MANIFIESTO = "/avatars/private/i8/activos.json", ARCHIVO = "/avatars/private/i8/letras/clips_i8.json";
const clip = (n: number) => ({ n: 1, q: [n] }), lib = (c: Record<string, number>) => ({ version: 1, fps: 30, nb: 59, clips: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, clip(v)])) });
const BASE = { "/avatars/clips.json": lib({ idle: 0, letter_A: 1, letter_T: 1, sign_X: 1 }), "/avatars/private/letras/clips.json": lib({ letter_A: 2, letter_T: 2 }) };
const I8 = { [ARCHIVO]: lib({ letter_A: 3, letter_T: 3 }) };

const servir = (leer: (u: string) => unknown) => vi.stubGlobal("fetch", async (u: string) => { const x = leer(u); return x === undefined ? new Response("<!doctype html>", { headers: { "content-type": "text/html" } }) : new Response(JSON.stringify(x), { headers: { "content-type": "application/json" } }); });
/** la biblioteca que arma la app con esos archivos; `loadClipLib` la guarda, así que cada vez se carga el módulo de nuevo */
async function app(leer: (u: string) => unknown) {
  servir(leer);
  const m = await import("./playerPoses");
  return { lib: await m.loadClipLib(), isI8: m.isI8 };
}
const con = (a: Record<string, unknown>) => app((u) => a[u]);
beforeEach(() => { vi.resetModules(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("manifiesto de versiones nuevas (I8)", () => {
  it("sin manifiesto, todo queda como estaba", async () => {
    const { lib: l, isI8 } = await con({ ...BASE, ...I8 });
    expect(l).toEqual({ ...BASE["/avatars/clips.json"], clips: { idle: clip(0), letter_A: clip(2), letter_T: clip(2), sign_X: clip(1) } });
    expect(isI8(l, { kind: "letter", label: "T" })).toBe(false);
  });
  it("cambia solo las letras elegidas", async () => {
    const { lib: l, isI8 } = await con({ ...BASE, ...I8, [MANIFIESTO]: { letras: { T: "letras/clips_i8.json" } } });
    expect(l!.clips).toEqual({ idle: clip(0), letter_A: clip(2), letter_T: clip(3), sign_X: clip(1) });
    expect([isI8(l, { kind: "letter", label: "t" }), isI8(l, { kind: "letter", label: "A" }), isI8(l, { kind: "sign", label: "T" })]).toEqual([true, false, false]);
  });
  it.each([["falta el archivo", { letras: { T: "letras/otro.json" } }], ["falta la letra", { letras: { B: "letras/clips_i8.json" } }], ["la ruta sale de la carpeta", { letras: { T: "../letras/clips_i8.json", A: "https://example.com/x.json" } }], ["el manifiesto no tiene letras", {}], ["el manifiesto está mal escrito", { letras: { T: 3 } }]])("%s: queda la letra de siempre", async (_, m) => {
    const { lib: l } = await con({ ...BASE, ...I8, [MANIFIESTO]: m });
    expect(l!.clips).toEqual({ idle: clip(0), letter_A: clip(2), letter_T: clip(2), sign_X: clip(1) }); expect(l!.i8 ?? []).toEqual([]);
  });

  const enDisco = (u: string) => path.join(PUB, u), real = [MANIFIESTO, ARCHIVO, "/avatars/private/letras/clips.json"].every((u) => existsSync(enDisco(u)));
  describe.skipIf(!real)("con los archivos de esta máquina", () => {
    const json = (u: string) => (existsSync(enDisco(u)) ? JSON.parse(readFileSync(enDisco(u), "utf8")) as ClipFile : undefined);
    it("borrar el manifiesto devuelve las 26 letras de antes", async () => {
      const { lib: l } = await app((u) => (u === MANIFIESTO ? undefined : json(u)));
      const antes = json("/avatars/private/letras/clips.json")!.clips; expect(Object.keys(antes)).toHaveLength(26);
      expect(l!.clips).toEqual({ ...json("/avatars/clips.json")!.clips, ...antes }); expect(l!.i8).toBeUndefined();
    });
    it("con el manifiesto, cada letra activa está medida con el clip que se ve", async () => {
      const { lib: l } = await app(json), { createHash } = await import("node:crypto");
      const m = JSON.parse(readFileSync(path.resolve(PUB, "../../../docs/audit/fidelidad_medida.json"), "utf8")) as { letras: { glosa: string; fuente: string; sha256: string }[] };
      const medidas = m.letras.filter((x) => x.fuente === "clip i8").map((x) => [x.glosa, x.sha256]);
      expect(medidas).toEqual([...l!.i8!].sort().map((L) => [L, createHash("sha256").update(JSON.stringify(l!.clips[`letter_${L}`])).digest("hex").slice(0, 12)]));
    });
  });
});

describe("manifiesto de versiones nuevas: palabras (T10)", () => {
  const LP = "/avatars/private/lifeprint/index.json", LH = "/avatars/private/lhts/index.json", NUEVO = "/avatars/private/i8/palabras/indice.json";
  const e = (glosa: string, file: string, n: number, mas = {}) => ({ glosa, file, n, fps: 30, aspect: 1.5, sign_id: null, titulo: glosa, video_id: "v", ...mas });
  const ANTES = { [LP]: { senas: [e("mother", "lifeprint/mother.f16", 40, { sign_id: "S:1" })] }, [LH]: { senas: [e("deposit", "lhts/a.f16", 96, { variantes: ["deposit", "put down"] }), e("mother", "lhts/b.f16", 50)] } };
  const INDICE = { [NUEVO]: { senas: [e("deposit", "i8/palabras/a.f16", 140, { sign_id: "S:otra", fps: 24 }), e("thank you", "i8/palabras/t.f16", 60, { fuente: "lifeprint" }), e("mother", "lifeprint/../x.f16", 1)] } };
  const lista = async (a: Record<string, unknown>) => { servir((u) => a[u]); return (await import("./lifeprint")).loadLifeprint(); };
  const DE_ANTES = [{ ...ANTES[LP].senas[0], fuente: "lifeprint" }, { ...ANTES[LH].senas[0], fuente: "lhts" }];
  const palabras = (p: Record<string, unknown>) => ({ ...ANTES, ...INDICE, [MANIFIESTO]: { palabras: p } });

  it("sin manifiesto, quedan los clips de siempre", async () => expect(await lista({ ...ANTES, ...INDICE })).toEqual(DE_ANTES));
  it("cambia solo el movimiento de las palabras elegidas y añade las que faltaban", async () => {
    const x = await lista(palabras({ deposit: "palabras/indice.json", "thank you": "palabras/indice.json" }));
    expect(x).toEqual([DE_ANTES[0], { ...DE_ANTES[1], file: "i8/palabras/a.f16", n: 140, fps: 24, i8: true }, { ...INDICE[NUEVO].senas[1], i8: true }]);
  });
  it.each([["falta el índice", { deposit: "palabras/otro.json" }], ["falta la palabra", { banana: "palabras/indice.json" }], ["la ruta sale de la carpeta", { deposit: "../lhts/index.json" }], ["el clip sale de la carpeta", { mother: "palabras/indice.json" }], ["está mal escrito", { deposit: 3 }]])("%s: queda el clip de siempre", async (_, p) => expect(await lista(palabras(p))).toEqual(DE_ANTES));
  it("sin los videos de referencia no añade nada: sigue el diccionario completo", async () => expect(await lista({ ...INDICE, [MANIFIESTO]: { palabras: { "thank you": "palabras/indice.json" } } })).toEqual([]));

  const enDisco = (u: string) => path.join(PUB, u), hay = (u: string) => existsSync(enDisco(u)), json = (u: string) => (hay(u) ? JSON.parse(readFileSync(enDisco(u), "utf8")) as { senas: { glosa: string; file: string; n: number }[] } : undefined);
  describe.skipIf(![MANIFIESTO, NUEVO, LP, LH].every(hay))("con los archivos de esta máquina", () => {
    const enMaquina = async (leer: typeof json) => { servir(leer); return (await import("./lifeprint")).loadLifeprint(); };
    it("borrar el manifiesto devuelve los clips de antes", async () => {
      const x = await enMaquina((u) => (u === MANIFIESTO ? undefined : json(u))), ya = new Set(json(LP)!.senas.map((y) => y.glosa));
      expect(x.some((y) => y.i8)).toBe(false);
      expect(x.map((y) => y.file)).toEqual([...json(LP)!.senas, ...json(LH)!.senas.filter((y) => !ya.has(y.glosa))].map((y) => y.file));
    });
    it("con el manifiesto, cada palabra activa está medida con el clip que se ve", async () => {
      const { createHash } = await import("node:crypto"), x = (await enMaquina(json)).filter((y) => y.i8);
      const m = JSON.parse(readFileSync(path.resolve(PUB, "../../../docs/audit/fidelidad_medida.json"), "utf8")) as { palabras: { id: string; sha256: string; i8?: boolean }[] };
      const sha = (f: string) => createHash("sha256").update(readFileSync(path.join(PUB, "avatars/private", f))).digest("hex").slice(0, 12);
      expect(x.length).toBeGreaterThan(0);
      expect(m.palabras.filter((y) => y.i8).map((y) => [y.id, y.sha256]).sort()).toEqual(x.map((y) => [`LP:${y.glosa}`, sha(y.file)]).sort());
    });
  });
});
