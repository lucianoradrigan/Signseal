import { expect, test } from "@playwright/test";

test("COOP/COEP y crossOriginIsolated en la SPA y en los artefactos", async ({ page, request }) => {
  const r = await request.get("/");
  expect(r.headers()["cross-origin-opener-policy"]).toBe("same-origin");
  expect(r.headers()["cross-origin-embedder-policy"]).toBe("require-corp");
  const a = await request.get("/artifacts/index.json");
  expect(a.headers()["cross-origin-resource-policy"]).toBe("same-origin");
  await page.goto("/");
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  await page.goto("/practice/letters");
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
});

test("artefacto alterado → rechazado por SHA-256", async ({ page }) => {
  await page.route("**/artifacts/modelos-v1.0.1/modelos/m1_letras_v4.onnx", (r) =>
    r.fulfill({ status: 200, body: Buffer.alloc(1024, 7), headers: { "Content-Type": "application/octet-stream", "Cross-Origin-Resource-Policy": "same-origin" } }));
  await page.goto("/settings");
  await page.evaluate(async () => { await caches.delete("signseal-artifacts-v1"); });
  await page.goto("/practice/letters");
  await expect(page.getByRole("alert")).toBeVisible();
});

test("preproc_version distinto → modelo rechazado", async ({ page }) => {
  await page.route("**/artifacts/index.json", async (r) => {
    const res = await r.fetch();
    const j = await res.json();
    j.preproc_version = "asl_preproc online/2";
    await r.fulfill({ response: res, json: j });
  });
  await page.goto("/practice/letters");
  await expect(page.getByRole("alert")).toBeVisible();
});
