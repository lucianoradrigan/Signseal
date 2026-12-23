import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Lo que sale de los videos con derechos reservados no llega a git, y el JSON versionado solo lleva medidas (regla 4). */
const RAIZ = path.resolve(import.meta.dirname, "../../.."), DOCS = path.join(RAIZ, "docs/audit");
describe("el banco no publica nada de los videos", () => {
  it("la carpeta de láminas está ignorada por git", () => {
    const f = "tools/audit/out/laminas/letra_A.jpg";
    expect(execFileSync("git", ["check-ignore", f], { cwd: RAIZ, encoding: "utf8" }).trim()).toBe(f);
  });
  it.each(readdirSync(DOCS).filter((f) => f.endsWith(".json")))("%s: sin landmarks, rutas ni datos del video", (f) => {
    const texto = readFileSync(path.join(DOCS, f), "utf8");
    expect(texto.match(/"video_id"|"titulo"|youtu\.?be\b.{0,3}[/.]|\.mp4|\.npy|\/mnt\/|\/home\/|data:image/gi) ?? []).toEqual([]);
    const mirar = (x: unknown): void => {
      if (!x || typeof x !== "object") return;
      // una lista larga de números, o listas de puntos, serían coordenadas
      if (Array.isArray(x)) { expect(x.filter((v) => typeof v === "number").length).toBeLessThan(21); expect(x.length > 1 && x.every((v) => Array.isArray(v) && v.every((n) => typeof n === "number"))).toBe(false); }
      Object.values(x).forEach(mirar);
    };
    mirar(JSON.parse(texto));
  });
  it("la medición completa está y dice qué midió", () => {
    const f = path.join(DOCS, "fidelidad_medida.json"); expect(existsSync(f)).toBe(true);
    const j = JSON.parse(readFileSync(f, "utf8")) as { banco: { avatares: Record<string, { sha256: string }>; umbrales: string }; letras: unknown[]; palabras: unknown[] };
    expect(j.banco.avatares.woman.sha256).toMatch(/^[0-9a-f]{64}$/); expect(j.letras).toHaveLength(26); expect(j.palabras.length).toBeGreaterThan(0);
  });
});
