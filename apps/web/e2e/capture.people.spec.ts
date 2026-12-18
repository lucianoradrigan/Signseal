import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const KEY = "e2e-capture-key";

/** /capture de punta a punta: clave, consentimiento, plan mínimo, subida, token una vez, y t3_ingest.py --dry-run. */
test("captura T3 → API → t3_ingest --dry-run", async ({ page }) => {
  await page.goto("/capture?plan=ci");
  await page.getByLabel("Capture key").fill(KEY);
  await page.getByTestId("key-continue").click();
  await page.getByRole("button", { name: "Español" }).click();
  await expect(page.getByText("Texto en borrador", { exact: false }).first()).toBeVisible();
  for (const k of ["edad_adulta", "landmarks", "cara", "reposo_entre_items"]) await page.getByTestId(`consent-${k}`).check();
  await page.getByTestId("consent-continue").click();
  await page.getByTestId("pseudonym").fill("e2e-pato");
  await page.getByTestId("setup-continue").click();
  await page.getByTestId("capture-start").click({ timeout: 180_000 });
  await page.getByTestId("capture-upload").click({ timeout: 120_000 });
  await expect(page.getByTestId("capture-done")).toBeVisible({ timeout: 60_000 });
  const token = await page.getByTestId("token").textContent();
  const id = await page.getByTestId("contribution-id").textContent();
  expect(token!.length).toBeGreaterThanOrEqual(22);
  const dir = path.join(process.env.SIGNSEAL_E2E_TMP!, "api", "contributions", id!);
  const sj = JSON.parse(fs.readFileSync(path.join(dir, "session.json"), "utf8"));
  expect(sj.format).toBe("asl-t3-session/2");
  expect(sj.items.map((i: { bloque: string }) => i.bloque)).toEqual(expect.arrayContaining(["A", "D", "R"]));
  const py = process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python";
  const out = execFileSync(py, ["/home/seven/asl/scripts/t3_ingest.py", "--dry-run", dir], { encoding: "utf8" });
  console.log(out.trim());
  expect(out).toContain("válida (dry-run)");
  // retiro con el token: borra la sesión (no ingerida)
  const r = await page.request.post("/api/v1/consent/withdraw", { data: { id, token_retiro: token } });
  expect((await r.json()).estado).toBe("retirada");
  expect(fs.existsSync(dir)).toBe(false);
});
