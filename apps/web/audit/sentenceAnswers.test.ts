import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { sentenceAnswers } from "../sentenceAnswers";

const dir = mkdtempSync(path.join(os.tmpdir(), "signseal-oraciones-")), file = path.join(dir, "x/r.jsonl"); let url = "";
const srv = createServer((q, r) => sentenceAnswers(file)(q, r, () => { r.statusCode = 299; r.end(); }));
beforeAll(async () => { await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok)); url = `http://127.0.0.1:${(srv.address() as { port: number }).port}`; });
afterAll(() => { srv.close(); rmSync(dir, { recursive: true, force: true }); });
const post = (body: string, h: Record<string, string> = { "content-type": "application/json" }) => fetch(`${url}/dev-sentences/answers`, { method: "POST", headers: h, body }).then((r) => r.status);

it("añade una línea por respuesta y no sobrescribe", async () => {
  const a = { text: "My son is hungry.", understood: "partly", wrong: "SON", extra: "no se guarda" };
  expect(await post(JSON.stringify(a))).toBe(200); expect(await post(JSON.stringify({ ...a, understood: "yes" }))).toBe(200);
  const l = readFileSync(file, "utf8").trim().split("\n").map((x) => JSON.parse(x)); expect(l.map((x) => x.understood)).toEqual(["partly", "yes"]); expect(l[0]).not.toHaveProperty("extra");
});
it("rechaza lo demás", async () => {
  expect(await post("{")).toBe(400); expect(await post(JSON.stringify({ text: "x", understood: "maybe" }))).toBe(400); expect(await post(JSON.stringify({ text: "x", understood: "yes" }), { "content-type": "text/plain" })).toBe(405);
  expect(await post(JSON.stringify({ text: "x", understood: "yes" }), { "content-type": "application/json", origin: "http://evil.example" })).toBe(404); expect(await post("x".repeat(20_000))).toBe(413);
  expect((await fetch(`${url}/dev-sentences/otro`)).status).toBe(404); expect((await fetch(`${url}/words`)).status).toBe(299);
});
