import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { trunkTravel, type RigPose } from "@signseal/asl-core";
import { addAslLights, applyRealism, lowestHand } from "@/avatar/scene";
import { avatarVotes, tally } from "../../avatarVotes";
import { ASL_ACTIVE, ASL_ARMS, ASL_MODELS, ASL_REALISM, ASL_SLEEVES, softJoin } from "./playerPoses";

const giro = (g: number): RigPose => { const a = (g * Math.PI) / 360; return { rot: [[Math.sin(a), 0, 0, Math.cos(a)], [0, 0, 0, 1]], root: [0, 0, 0], face: {} } as unknown as RigPose; };
const raiz = (extras: object) => { const r = new THREE.Group(); Object.assign(r.userData, extras); return r; };

describe("avatares de realismo: los `_r4b` son los activos desde D-I8-91", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("las oraciones usan el mismo par, y sus copias con ?realismo=0", async () => {
    for (const [url, par] of [["/dev/sentences", "_r4b"], ["/dev/sentences?realismo=3", "_r3"], ["/dev/sentences?realismo=2", "_r2"], ["/dev/sentences?realismo=0", "_piloto"]]) { const m = new Map<string, string>(); vi.resetModules(); vi.stubGlobal("location", new URL(url, "http://localhost")); vi.stubGlobal("sessionStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }); expect(Object.values((await import("./pilot")).pilotSigners()).every((u) => u.includes(par))).toBe(true); }
  });
  const elegir = async (url: string, hay = /_r(2|3|4b?)\.glb/) => {
    const m = new Map<string, string>(); vi.resetModules(); vi.stubGlobal("location", new URL(url, "http://localhost")); vi.stubGlobal("sessionStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
    vi.stubGlobal("fetch", vi.fn((u: string) => Promise.resolve(new Response("", { headers: { "content-type": hay.test(u) || !/_r[234]/.test(u) ? "model/gltf-binary" : "text/html" } }))));
    return (await import("./aslModels")).chooseModels();
  };
  it("sin parámetro, los `_r4b`; con ?realismo=3, 2 y 0, los de antes, y se dice; si faltan, los anteriores que haya", async () => {
    for (const u of ["/words", "/words?realismo=1", "/words?realismo=4b"]) expect(await elegir(u)).toEqual({ models: ASL_ACTIVE, preview: null });
    expect(await elegir("/words?realismo=3")).toEqual({ models: ASL_ARMS, preview: "shown" });
    expect(await elegir("/words?realismo=2")).toEqual({ models: ASL_REALISM, preview: "shown" });
    expect(await elegir("/words?realismo=0")).toEqual({ models: ASL_MODELS, preview: "shown" });
    // los `_r4` nunca se activaron: solo con ?realismo=4
    expect(await elegir("/words?realismo=4")).toEqual({ models: ASL_SLEEVES, preview: "shown" });
    // lo que se pidió no está: quedan los de hoy, y se dice
    expect(await elegir("/words?realismo=3", /_r4b/)).toEqual({ models: ASL_ACTIVE, preview: "missing" }); expect(await elegir("/words?realismo=4", /_r(3|4b)/)).toEqual({ models: ASL_ACTIVE, preview: "missing" });
    expect(await elegir("/words?realismo=2", /_r(3|4b)/)).toEqual({ models: ASL_MODELS, preview: "missing" });
    // faltan los activos: los anteriores que haya, del más nuevo al más viejo, y no es una vista previa
    expect(await elegir("/words", /_r[23]/)).toEqual({ models: ASL_ARMS, preview: null }); expect(await elegir("/words", /_r2/)).toEqual({ models: ASL_REALISM, preview: null });
    expect(await elegir("/words", /^$/)).toEqual({ models: ASL_MODELS, preview: null });
  });
  it("sin la marca del GLB no hay sombra ni cambia la luz; con ella, una sola luz la da y las manos no la reciben", () => {
    const r = { shadowMap: { enabled: false }, capabilities: { getMaxAnisotropy: () => 16 } } as unknown as THREE.WebGLRenderer, g = addAslLights(new THREE.Scene()), foto = () => g.children.map((l) => [(l as THREE.Light).intensity, l.castShadow]), antes = foto();
    applyRealism([r], g, raiz({})); expect(foto()).toEqual(antes); expect(r.shadowMap.enabled).toBe(false);
    applyRealism([r], g, raiz({ signseal_realismo: 1 })); expect(r.shadowMap.enabled).toBe(true); expect(g.children.filter((l) => l.castShadow).length).toBe(1);
  });
  it("el encuadre no sigue a la mano baja en los avatares de hoy", () => {
    expect(lowestHand({ root: raiz({}), bones: new Map() } as never, {} as never, [giro(0)])).toBe(Infinity);
  });
});

describe("paso entre señas (softJoin)", () => {
  const pasos = (a: RigPose[], b: RigPose[], n = 8) => { const f = softJoin(a, b, n), w = Array.from({ length: n + 2 }, (_, k) => f(k / (n + 1))); return w.slice(1).map((x, i) => x - w[i]); };
  it("entre dos manos quietas arranca y frena suave", () => { const p = pasos([giro(0), giro(0)], [giro(90), giro(90)]); expect(p[0]).toBeLessThan(0.05); expect(p.at(-1)!).toBeLessThan(0.05); expect(p.reduce((x, y) => x + y, 0)).toBeCloseTo(1); });
  it("si la mano ya viene moviéndose, sigue a esa velocidad", () => { const quieta = pasos([giro(0), giro(0)], [giro(90), giro(90)]), viva = pasos([giro(-10), giro(0)], [giro(90), giro(100)]); expect(viva[0]).toBeGreaterThan(2 * quieta[0]); expect(viva.every((x) => x > 0)).toBe(true); });
  it("nunca se pasa ni retrocede fuera del tramo", () => { const f = softJoin([giro(-90), giro(0)], [giro(5), giro(95)], 8); for (let t = 0; t <= 1; t += 0.05) { expect(f(t)).toBeGreaterThanOrEqual(0); expect(f(t)).toBeLessThanOrEqual(1); } });
});

describe("recorrido vertical sobre el tronco (trunkTravel)", () => {
  it("sin mano en el video no escribe nada", () => { const p = [giro(0), giro(0)]; trunkTravel(p, new Float32Array(2 * 134 * 4).fill(NaN), 1); expect(p.every((x) => x.tall === undefined)).toBe(true); });
});

describe("votos de /dev/avatares", () => {
  const pedir = async (cuerpo: unknown, extra: object = {}) => {
    const dir = mkdtempSync(path.join(tmpdir(), "votos-")), f = path.join(dir, "v.jsonl"), req = Object.assign(new PassThrough(), { method: "POST", url: "/dev-avatares/votes", headers: { host: "localhost:5173", "content-type": "application/json" }, socket: { remoteAddress: "127.0.0.1" } }, extra);
    const res = { statusCode: 0, setHeader() {}, end: () => fin() }; let fin = () => {}; const listo = new Promise<void>((r) => { fin = r; }); let paso = false;
    avatarVotes(f, `${f}2`)(req as never, res as never, () => { paso = true; fin(); }); req.end(JSON.stringify(cuerpo)); await listo;
    let texto = ""; try { texto = readFileSync(f, "utf8"); } catch { /* no se escribió */ } let otro = ""; try { otro = readFileSync(`${f}2`, "utf8"); } catch { /* ni este */ } rmSync(dir, { recursive: true }); return { code: res.statusCode, texto, otro, paso };
  };
  const voto = { word: "tree", avatar: "man", left: "after", choice: "right", note: "" };
  it("guarda qué versión ganó", async () => { const r = await pedir(voto); expect(r.code).toBe(200); expect(JSON.parse(r.texto)).toMatchObject({ word: "tree", better: "before" }); });
  it("el recuento: solo esta tanda, la primera respuesta, y el resultado únicamente con todas", () => {
    const r = { id: "t", regla: { nueva_al_menos: 2, anterior_como_mucho: 1 }, pares: ["a", "b", "c"].map((word) => ({ word, avatar: "man" })) }, v = (word: string, better: string, round = "t") => JSON.stringify({ round, word, avatar: "man", better });
    const dos = [v("a", "after"), v("a", "before"), v("b", "after"), v("c", "after", "otra"), v("z", "after"), "roto"].join("\n");
    expect(tally(dos, r)).toEqual({ done: ["man a", "man b"] });
    expect(tally(`${dos}\n${v("c", "same")}`, r)).toEqual({ done: ["man a", "man b", "man c"], result: { after: 2, before: 0, same: 1 }, propose: true });
    expect(tally([v("a", "after"), v("b", "same"), v("c", "same")].join("\n"), r).propose).toBe(false);
  });
  it("la tanda tiene 20 comparaciones distintas, 10 por avatar", async () => {
    const t = (await import("../../../../tools/audit/voto_avatares.json")).default; expect(new Set(t.pares.map((p) => p.word)).size).toBe(20); for (const q of ["woman", "man"]) expect(t.pares.filter((p) => p.avatar === q)).toHaveLength(10); expect(t.regla).toEqual({ nueva_al_menos: 12, anterior_como_mucho: 4 });
    // ninguna que la app deletree o saque de Words
    const f = (await import("./fidelity.json")).default as { signs: Record<string, string>; signs_i8: Record<string, string> }; for (const p of t.pares) expect({ ...f.signs, ...f.signs_i8 }[`LP:${p.word}`] ?? "sin estado", p.word).toMatch(/ROJA|AMARILLA|VERDE|VALIDADA/);
  });
  it("la tanda de R3: 20 distintas, 10 por avatar, ninguna apartada, y sus votos en otro archivo", async () => {
    const t = (await import("../../../../tools/audit/voto_avatares_r3.json")).default, m = (await import("../../../../tools/audit/r3_muestra.json")).default; expect(new Set(t.pares.map((p) => p.word)).size).toBe(20);
    for (const q of ["woman", "man"]) expect(t.pares.filter((p) => p.avatar === q)).toHaveLength(10); for (const p of t.pares) expect(m.apartadas).not.toContain(p.word);
    const r = await pedir(voto, { url: "/dev-avatares/votes?round=voto_r3" }); expect(r.code).toBe(200); expect(r.texto).toBe(""); expect(JSON.parse(r.otro)).toMatchObject({ round: "voto_r3", better: "before" });
  });
  it("rechaza lo incompleto, otro origen y otra máquina, y deja pasar las demás rutas", async () => {
    expect(await pedir({ ...voto, choice: "x" })).toMatchObject({ code: 400, texto: "" });
    expect((await pedir(voto, { headers: { host: "localhost:5173", origin: "http://otro.example", "content-type": "application/json" } })).code).toBe(404);
    expect((await pedir(voto, { socket: { remoteAddress: "192.168.1.9" } })).code).toBe(404);
    expect((await pedir(voto, { url: "/words" })).paso).toBe(true);
  });
});
