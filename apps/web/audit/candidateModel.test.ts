/** N10: el modelo candidato se sirve solo en desarrollo, solo a esta máquina y solo dos archivos. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { candidateModel } from "../candidateModel";

const dir = mkdtempSync(path.join(os.tmpdir(), "signseal-m2-")), m2 = path.join(dir, "m2"), falta = path.join(dir, "nada");
let srv: http.Server, url = "";
beforeAll(async () => {
  mkdirSync(m2); writeFileSync(path.join(dir, "fuera.onnx"), "secreto"); writeFileSync(path.join(m2, "x.onnx"), "modelo"); writeFileSync(path.join(m2, "ficha.json"), JSON.stringify({ onnx: { archivo: "x.onnx" } }));
  srv = http.createServer((q, r) => candidateModel(q.headers["x-sin"] ? falta : m2)(q, r, () => { r.statusCode = 299; r.end("sigue"); }));
  await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok)); url = `http://localhost:${(srv.address() as AddressInfo).port}`;
});
afterAll(() => { srv.close(); rmSync(dir, { recursive: true, force: true }); });
const pide = async (p: string, o: RequestInit = {}) => { const r = await fetch(url.replace("localhost", "127.0.0.1") + p, o); return [r.status, await r.text()]; };

it("sirve la ficha y el ONNX que ella nombra; lo demás de esa ruta, no", async () => {
  expect(await pide("/dev-m2/modelo.onnx")).toEqual([200, "modelo"]); expect((await pide("/dev-m2/ficha.json"))[0]).toBe(200);
  for (const p of ["/dev-m2/x.onnx", "/dev-m2/", "/dev-m2/%2e%2e/fuera.onnx/../../dev-m2/otro"]) expect((await pide(p))[0]).toBe(404);
  expect(await pide("/practice/words?m2=candidato")).toEqual([299, "sigue"]); expect((await pide("/dev-m2/ficha.json", { method: "POST" }))[0]).toBe(405);
});
it("una ficha que apunta fuera de la carpeta no saca nada de otro sitio", async () => {
  const f = path.join(m2, "ficha.json"), antes = readFileSync(f); writeFileSync(f, JSON.stringify({ onnx: { archivo: "../fuera.onnx" } }));
  try { expect(await pide("/dev-m2/modelo.onnx")).toEqual([404, ""]); } finally { writeFileSync(f, antes); }
});
it("a otra máquina, o a través de un proxy, no; sin candidato, 404", async () => {
  expect(await pide("/dev-m2/modelo.onnx", { headers: { "x-forwarded-for": "192.168.1.20" } })).toEqual([404, ""]);
  expect(await pide("/dev-m2/ficha.json", { headers: { "x-sin": "1" } })).toEqual([404, ""]);
});
it("solo lo monta el servidor de desarrollo", () => {
  const c = readFileSync(path.resolve(import.meta.dirname, "../vite.config.ts"), "utf8"), de = c.slice(c.indexOf("const candidate = ")).split("\n")[0];
  expect(de).toContain("configureServer"); expect(de).not.toContain("configurePreviewServer");
});
