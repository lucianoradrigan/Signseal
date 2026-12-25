import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
// @ts-expect-error módulo de Node sin tipos
import { approvedLevel } from "../../../tools/audit/aprobaciones.mjs";

/** De lo que aprueba la persona al estado de la app (T20; D-I8-64, punto 8): nunca sin aprobación, y nunca si cambió lo que se vio */
const R = path.resolve(import.meta.dirname, "../../.."), T = mkdtempSync(path.join(os.tmpdir(), "signseal-apr-")), h = (c: string) => c.repeat(64);
afterAll(() => rmSync(T, { recursive: true, force: true }));
type Tabla = Record<"letters" | "letters_i8" | "signs" | "signs_i8", Record<string, string>>;
const M = JSON.parse(readFileSync(path.join(R, "docs/audit/fidelidad_medida.json"), "utf8")) as { banco: { avatares: Record<"woman" | "man", { sha256: string }> }; letras: { glosa: string; fuente: string; sha256: string }[]; palabras: { id: string; i8?: boolean; sha256: string }[] };
const glb = { woman: M.banco.avatares.woman.sha256, man: M.banco.avatares.man.sha256 };
function estados(approvals: unknown[], avatars: Record<string, string> = glb): Tabla {
  const f = path.join(T, "a.json"); writeFileSync(f, JSON.stringify({ avatars, approvals }));
  return JSON.parse(execFileSync("node", [path.join(R, "tools/audit/estados.mjs"), "--mostrar"], { encoding: "utf8", maxBuffer: 1e8, env: { ...process.env, SIGNSEAL_APROBACIONES: f } })) as Tabla;
}

describe("aprobaciones de la persona en los estados", () => {
  const a = { avatars: { woman: h("a"), man: h("b") }, approvals: [{ kind: "letter", id: "B", level: "VALIDADA", clip_sha256: h("c") }] }, g = { woman: { sha256: h("a") }, man: { sha256: h("b") } }, x = { sha256: "c".repeat(12) };
  it("vale con el mismo clip y los mismos GLB, y con nada más", () => {
    expect(approvedLevel(a, "letter", "B", x, g)).toBe("VALIDADA");
    expect([approvedLevel(a, "letter", "B", { sha256: "d".repeat(12) }, g), approvedLevel(a, "sign", "B", x, g), approvedLevel(a, "letter", "C", x, g), approvedLevel(a, "letter", "B", x, { ...g, man: { sha256: h("9") } }), approvedLevel(a, "letter", "B", x, {}), approvedLevel(a, "letter", "B", { sha256: "" }, g), approvedLevel(a, "letter", "B", {}, g)]).toEqual(Array(7).fill(null));
    expect(approvedLevel({ ...a, approvals: [{ ...a.approvals[0], level: "ROJA" }] }, "letter", "B", x, g)).toBeNull();
  });
  it("una letra y una palabra aprobadas cambian solo su estado; al cambiar el clip o un GLB vuelven al automático", () => {
    const L = M.letras.find((y) => y.fuente === "clip i8")!, W = M.palabras.find((y) => y.i8 && !["DELETREADA", "TITULO"].includes(estadoDe(y.id)))!, full = (s: string) => s + "0".repeat(64 - s.length), base = estados([]);
    function estadoDe(id: string) { return (JSON.parse(readFileSync(path.join(R, "apps/web/src/lib/fidelity.json"), "utf8")) as Tabla).signs_i8[id]; }
    const ok = [{ kind: "letter", id: L.glosa, level: "VERDE", clip_sha256: full(L.sha256) }, { kind: "sign", id: W.id, level: "VALIDADA", clip_sha256: full(W.sha256) }], t = estados(ok);
    expect([t.letters_i8[L.glosa], t.signs_i8[W.id]]).toEqual(["VERDE", "VALIDADA"]);
    expect({ ...t, letters_i8: { ...t.letters_i8, [L.glosa]: base.letters_i8[L.glosa] }, signs_i8: { ...t.signs_i8, [W.id]: base.signs_i8[W.id] } }).toEqual(base);
    expect(estados(ok.map((y) => ({ ...y, clip_sha256: h("0") })))).toEqual(base); expect(estados(ok, { ...glb, man: h("0") })).toEqual(base);
    expect(Object.values({ ...base.letters_i8, ...base.signs_i8 }).filter((e) => e === "VERDE" || e === "VALIDADA")).toEqual([]);
  });
});
