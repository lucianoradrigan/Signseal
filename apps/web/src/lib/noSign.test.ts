/** P-21 (I8, T14): una palabra cuyo video no muestra su seña se deletrea con un aviso; nunca se ve la seña británica ni la de otra palabra. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { lexIndex, resolveText } from "@signseal/asl-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import tabla from "./fidelity.json";
import { type LpEntry, loadLifeprint, withLifeprint } from "./lifeprint";
import type { Sign } from "./signs";

const e = (glosa: string, mas: Partial<LpEntry> = {}): LpEntry => ({ glosa, file: `lhts/${glosa}.f16`, n: 30, fps: 30, aspect: 1.5, sign_id: null, titulo: glosa, video_id: "v", fuente: "lhts", ...mas });
const s = (sign_id: string, glosa: string, variantes_de_glosa = [glosa]): Sign => ({ sign_id, glosa, variantes_de_glosa, plantilla_validada: false, plantilla: "p.f16", limitacion: null });
const indice = (x: { all: Sign[]; spelled: Set<string> }) => lexIndex(x.all.map((y) => (x.spelled.has(y.sign_id) ? { ...y, spell: true } : y)));
const ver = (q: string, idx: ReturnType<typeof indice>) => resolveText(q, idx).map((c) => (c.kind === "sign" ? c.gloss : `${c.letters.join("")}:${c.reason}`));

describe("palabras sin una seña que mostrar (P-21)", () => {
  const ocultar = (x: LpEntry) => (x.glosa === "tips" ? "title" as const : /^(game|good afternoon|begin)$/.test(x.glosa) ? "spelled" as const : null);
  const x = withLifeprint([s("S:game", "game"), s("S:go", "go"), s("S:play", "play", ["play", "game"])], [e("game"), e("go"), e("play"), e("good"), e("good afternoon"), e("tips")], ocultar);
  it("siguen en la lista, sin clip; un título no sale", () => {
    expect(x.all.map((y) => y.glosa)).toEqual(["game", "go", "play", "good", "good afternoon"]);
    expect([...x.spelled]).toEqual(["S:game", "LP:good afternoon"]);
    expect([...x.byId.keys()]).toEqual(["S:go", "S:play", "LP:good"]);
  });
  it("Look up las deletrea enteras y avisa, aunque otra seña tenga el mismo nombre como variante o exista la mitad de la frase", () => {
    const idx = indice(x);
    expect(ver("game", idx)).toEqual(["GAME:no_sign"]);
    expect(ver("Good afternoon!", idx)).toEqual(["GOODAFTERNOON:no_sign"]);
    expect(ver("good play tips", idx)).toEqual(["good", "play", "TIPS:not_in_lexicon"]);
  });
  it("si otro video sí muestra la seña del diccionario, vale ese", () => {
    const y = withLifeprint([s("S:begin", "begin")], [e("begin", { sign_id: "S:begin" }), e("start", { sign_id: "S:begin" })], ocultar);
    expect(y.byId.get("S:begin")!.glosa).toBe("start"); expect(y.spelled.size).toBe(0);
  });
});

const PUB = path.resolve(import.meta.dirname, "../../public"), REF = path.resolve(PUB, "../../../docs/audit"), hay = existsSync(path.join(PUB, "avatars/private/lhts/index.json")), MANIFIESTO = "/avatars/private/i8/activos.json";
describe.skipIf(!hay)("con los videos de esta máquina", () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const json = <T,>(f: string) => JSON.parse(readFileSync(f, "utf8")) as T;
  const refs = json<{ palabras: { glosa: string; motivo: string; no_sale?: boolean }[] }>(path.join(REF, "referencias.json")).palabras;
  const rehechas = new Set(json<{ lotes: { palabras: { glosa: string; resultado: string; desde: string }[] }[] }>(path.join(REF, "lotes.json")).lotes.flatMap((l) => l.palabras).filter((p) => p.resultado === "activada" && p.desde === "otro video").map((p) => p.glosa));
  const cargar = async (manifiesto: boolean) => {
    vi.stubGlobal("fetch", async (u: string) => { const f = path.join(PUB, u); return existsSync(f) && (manifiesto || u !== MANIFIESTO) ? new Response(readFileSync(f), { headers: { "content-type": "application/json" } }) : new Response(null, { status: 404 }); });
    return withLifeprint([], await loadLifeprint());
  };
  it.each([[true, "lo que se ve hoy"], [false, "si se borra el manifiesto, tampoco"]])("ninguna muestra el video equivocado (manifiesto: %s, %s)", async (con) => {
    const x = await cargar(con), idx = indice(x), glosas = new Set(x.all.map((y) => y.glosa)), deletreadas = new Set([...x.spelled].map((id) => x.all.find((y) => y.sign_id === id)!.glosa));
    const malas = refs.filter((r) => !con || !rehechas.has(r.glosa));
    for (const r of malas) {
      expect([...x.byId.values()].some((y) => y.glosa === r.glosa), `${r.glosa} no debe tener clip`).toBe(false);
      expect(glosas.has(r.glosa), r.glosa).toBe(!r.no_sale); expect(deletreadas.has(r.glosa), r.glosa).toBe(!r.no_sale);
      if (!r.no_sale && r.glosa.length > 1) expect(ver(r.glosa, idx), r.glosa).toEqual([`${r.glosa.toUpperCase().replace(/[^A-Z]/g, "")}:no_sign`]);
    }
    expect(x.spelled.size).toBe(malas.filter((r) => !r.no_sale).length);
    for (const g of ["apartment", "good afternoon"]) expect(deletreadas.has(g), `${g}: era la seña británica`).toBe(true);
    if (con) expect(Object.values(tabla.signs_i8).filter((v) => v === "TITULO").length + Object.entries(tabla.signs).filter(([k, v]) => v === "TITULO" && !(k in tabla.signs_i8)).length).toBe(refs.filter((r) => r.no_sale).length);
  });
});
