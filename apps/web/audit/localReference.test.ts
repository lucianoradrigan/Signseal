/** Material privado de esta máquina (T18; D-I8-62): a quién se sirve, qué video corresponde a cada clip y qué entra en el build para publicar. */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { copyPublished, isLocal, isPrivate, plainPath, privateMaterial, referenceVideos } from "../localReference";
import type { LpEntry } from "../src/lib/lifeprint";
import { DATOS, type Entrada, leerDetecciones, original, refLetras, TRAZO, VIDEO } from "./referencia";

const PUB = path.resolve(import.meta.dirname, "../public"), PRIV = path.join(PUB, "avatars/private");
const pide = (remoteAddress: string, headers: Record<string, string> = { host: "localhost:5173" }) => ({ socket: { remoteAddress }, headers });

describe("a quién se sirve lo privado", () => {
  it.each(["127.0.0.1", "::1", "::ffff:127.0.0.1"])("a esta máquina (%s)", (a) => { for (const host of ["localhost", "localhost:5173", "127.0.0.1:5173", "[::1]:5173"]) expect(isLocal(pide(a, { host }))).toBe(true); });
  it.each([
    ["otra máquina", "192.168.1.20", { host: "localhost:5173" }], ["otra máquina con IPv6", "fe80::1", { host: "localhost" }], ["sin dirección", "", { host: "localhost" }],
    ["un nombre ajeno que apunta aquí", "127.0.0.1", { host: "evil.example" }], ["un nombre que empieza igual", "127.0.0.1", { host: "localhost.evil.example" }], ["un proxy en esta máquina", "127.0.0.1", { host: "localhost", "x-forwarded-for": "192.168.1.20" }], ["sin nombre", "127.0.0.1", {}],
  ] as [string, string, Record<string, string>][])("no a %s", (_, a, h) => expect(isLocal(pide(a, h))).toBe(false));

  it.each(["/avatars/private/lhts/index.json", "/avatars/private", "//avatars//private/x", "/avatars/%70rivate/x", "/avatars/%2570rivate/x", "/AVATARS/Private/x", "/avatars/x/../private/x", "/avatars\\private\\x", "/@fs/home/a/apps/web/public/avatars/private/x?import", "/@fs/home/a/tools/audit/out/laminas/x.jpg", "/avatars/%2e/private/x"])("%s es privado", (u) => expect(isPrivate(plainPath(u)!)).toBe(true));
  it.each(["/api/v1/review", "/api/v1/review/items", "//api/v1/review/items", "/api/v1/%72eview/items", "/api/v1/%2572eview/export", "/api/v1/x/../review/items", "/API/v1/Review/items?x=1"])("el modo supervisión también es privado (T19): %s", (u) => {
    expect(isPrivate(plainPath(u)!)).toBe(true); expect(pedir(u, "192.168.1.20")).toMatchObject({ statusCode: 404, sigue: false, cuerpo: "" }); expect(pedir(u).sigue).toBe(true);
  });
  it.each(["/", "/api/v1/health", "/api/v1/reviewer", "/review", "/avatars/clips.json", "/avatars/privateer.json", "/words?w=/avatars/private/"])("%s no", (u) => expect(isPrivate(plainPath(u)!)).toBe(false));
  it("una ruta que no se puede leer no pasa", () => expect(plainPath("/avatars/%E0%A4%A")).toBeNull());

  const pedir = (url: string, de = "127.0.0.1", method = "GET") => { const r = { statusCode: 200, h: {} as Record<string, string>, sigue: false, cuerpo: "" }; privateMaterial("/no/existe")(
    { url, method, ...pide(de) } as never, { set statusCode(c: number) { r.statusCode = c; }, setHeader: (k: string, v: string) => { r.h[k] = v; }, end: (x = "") => { r.cuerpo = x; } } as never, () => { r.sigue = true; }); return r; };
  it("desde la red responde 404 y no llega al servidor de archivos", () => { for (const u of ["/avatars/private/lhts/index.json", "/avatars/private/video/index.json", "/avatars/%70rivate/video/a.mp4"]) expect(pedir(u, "192.168.1.20")).toMatchObject({ statusCode: 404, sigue: false, cuerpo: "" }); });
  it("desde aquí, los clips siguen y un video que no está en el índice no", () => {
    expect(pedir("/avatars/private/lhts/index.json").sigue).toBe(true); expect(pedir("/avatars/private/video/../../../etc/passwd")).toMatchObject({ sigue: true });
    for (const u of ["/avatars/private/video/index.json", "/avatars/private/video/otro.mp4", "/avatars/private/video/%2e%2e%2f%2e%2e%2fx.mp4x"]) { const r = pedir(u); expect(r.cuerpo).toBe(""); if (!r.sigue) expect(r.statusCode).toBe(404); }
    expect(pedir("/avatars/private/video/index.json", "127.0.0.1", "POST").statusCode).toBe(405);
  });
});

describe("build para publicar", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "signseal-publico-")), pub = path.join(dir, "public"), out = path.join(dir, "out"), git = (...a: string[]) => execFileSync("git", a, { cwd: dir });
  beforeAll(() => {
    mkdirSync(path.join(pub, "avatars/private"), { recursive: true }); git("init", "-q");
    for (const f of ["a.txt", "nuevo.txt", "avatars/clips.json", "avatars/private/x.f16"]) writeFileSync(path.join(pub, f), f);
    writeFileSync(path.join(dir, ".gitignore"), "private/\n"); git("add", "public/a.txt", "public/avatars/clips.json");
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  it("copia lo que está en git y nada más, ni lo ignorado ni lo nuevo sin añadir", () => {
    expect(copyPublished(pub, out)).toBe(2);
    expect(readdirSync(out, { recursive: true }).map(String).sort()).toEqual(["a.txt", "avatars", "avatars/clips.json"]);
  });
});

it("el tramo de J y Z es el que siguen sus clips", () => {
  const src = readFileSync(path.resolve(import.meta.dirname, "../localReference.ts"), "utf8"), t = /TRACE: Record<string, number> = \{ J: (\d+), Z: (\d+) \}/.exec(src)!;
  expect([Number(t[1]), Number(t[2])]).toEqual([TRAZO.J[0], TRAZO.Z[0]]);
});

const hay = [path.join(PRIV, "i8/activos.json"), path.join(DATOS, "derived/learnhowtosign/tramos.json"), path.join(DATOS, "videos/Signs")].every(existsSync);
describe.skipIf(!hay)("con los videos de esta máquina", () => {
  if (!hay) { it("necesita el material privado", () => {}); return; } // un describe omitido también ejecuta su cuerpo
  const leer = <T,>(f: string) => JSON.parse(readFileSync(path.join(PRIV, f), "utf8")) as T, { index, files } = referenceVideos(PUB);
  // las palabras visibles, como las arma lib/lifeprint.ts: el clip nuevo trae la suya o conserva la de la palabra
  const lp = leer<{ senas: Entrada[] }>("lifeprint/index.json").senas.map((e) => ({ ...e, fuente: "lifeprint" as const })), ya = new Set(lp.map((e) => e.glosa)), m = leer<{ palabras: Record<string, string> }>("i8/activos.json").palabras;
  const base = [...lp, ...leer<{ senas: Entrada[] }>("lhts/index.json").senas.filter((e) => !ya.has(e.glosa)).map((e) => ({ ...e, fuente: "lhts" as const }))], nuevos = new Map([...new Set(Object.values(m))].map((f) => [f, new Map(leer<{ senas: Entrada[] }>(`i8/${f}`).senas.map((e) => [e.glosa, e]))]));
  const vistas = base.map((e): Entrada => { const x = m[e.glosa] ? nuevos.get(m[e.glosa])?.get(e.glosa) : undefined; return x ? { ...e, ...x, i8: true, fuente: x.fuente ?? (e as LpEntry).fuente } : e; });
  for (const [g, f] of Object.entries(m)) if (!base.some((e) => e.glosa === g)) { const x = nuevos.get(f)?.get(g); if (x) vistas.push({ ...x, i8: true }); }   // las que solo existen en I8 (N06 y N07)
  it("todas las palabras con clip de video tienen su video en el índice", () => { expect(vistas.length).toBeGreaterThan(1900); expect(vistas.filter((e) => !index.clips[e.file]).map((e) => e.glosa)).toEqual([]); });
  it("mismo archivo y mismo primer cuadro que la referencia del banco", () => {
    const malas = vistas.filter((_, i) => i % 7 === 0).flatMap((e) => {
      const d = leerDetecciones(e), o = original(e), x = index.clips[e.file]; if (!d) return [];
      const f = o.fuente === "lhts" ? VIDEO.lhts(o.clip!) : path.isAbsolute(o.archivo!) ? o.archivo! : VIDEO.lifeprint(o.archivo!);
      return x.i0 === d.i0 && files.get(x.v) === f && x.n === e.n ? [] : [`${e.glosa}: ${x.i0} y ${d.i0}`];
    });
    expect(malas).toEqual([]);
  });
  it("las 26 letras: el instante del que salió su mano", () => {
    const refs = refLetras()!; expect(Object.keys(index.letters).sort().join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    for (const [L, r] of Object.entries(refs)) expect(index.letters[L].at[0], L).toBe(Math.round(r.t * 30));
    for (const L of ["J", "Z"]) expect(index.letters[L].at.at(-1)! - index.letters[L].at[0], L).toBe(TRAZO[L][1] - TRAZO[L][0]);
  });
});
