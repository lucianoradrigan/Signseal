import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CSP, CSP_DEV } from "../csp";

const parse = (s: string) => new Map(s.split("; ").map((d) => { const [k, ...v] = d.split(" "); return [k, v] as const; }));

describe("Content-Security-Policy (H11)", () => {
  it("Caddy envía exactamente la política de la app", () => {
    const caddy = readFileSync(path.resolve(import.meta.dirname, "../../../infra/Caddyfile"), "utf8");
    expect([...caddy.matchAll(/^\s*Content-Security-Policy "([^"]+)"/gm)].map((m) => m[1])).toEqual([CSP]);
  });
  it("ninguna directiva admite otro origen, y la red solo llega al propio", () => {
    for (const s of [CSP, CSP_DEV]) {
      for (const v of [...parse(s).values()].flat()) expect(["'self'", "'none'", "'wasm-unsafe-eval'", "'unsafe-inline'", "data:", "blob:"]).toContain(v);
      expect(parse(s).get("connect-src")).toEqual(["'self'", "blob:"]);
    }
  });
  it("en producción no hay scripts ni estilos insertados en la página", () => expect(CSP).not.toContain("unsafe-inline"));
});
