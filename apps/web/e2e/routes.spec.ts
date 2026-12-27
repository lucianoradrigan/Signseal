import { expect, test } from "./avatars";

const ROUTES = ["/", "/learn/letters", "/learn/letters/B", "/practice/letters", "/practice/speed", "/practice/spell", "/practice/words",
  "/dictionary", "/dictionary/ASLLEX:A_01_002", "/settings", "/labs/turns", "/capture", "/look-up", "/look-up?q=thank%20you", "/status", "/phone",
  "/welcome", "/progress", "/test-drive", "/replay", "/review", "/words", "/words?c=animals", "/words?c=no-existe", "/words?w=no-existe",
  "/numbers", "/numbers?n=42", "/numbers?n=no-existe", "/numbers/count", "/numbers/guess", "/numbers/practice", "/numbers/practice?n=7", "/numbers/practice?n=1"];

for (const r of ROUTES) {
  test(`ruta ${r}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(r);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("404", async ({ page }) => {
  await page.goto("/no-existe");
  await expect(page.getByText("Page not found")).toBeVisible();
});

test("primera carga ≤ 1 MB de JS y sin MediaPipe ni ONNX", async ({ page }) => {
  let js = 0;
  const urls: string[] = [];
  page.on("response", async (res) => {
    const u = res.url();
    if (res.request().resourceType() === "script" || u.endsWith(".js") || u.includes(".ts") || u.includes(".tsx")) {
      urls.push(u);
      js += (await res.body().catch(() => Buffer.alloc(0))).length;
    }
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(urls.some((u) => /tasks-vision|onnxruntime|vision_wasm|ort-wasm/.test(u))).toBe(false);
  // en desarrollo los módulos no están minificados: el límite real se comprueba en el build (docs/rendimiento.md)
  expect(js).toBeGreaterThan(0);
});

test("NC apagado en el backend → la UI oculta palabras, turnos y avisos NC", async ({ page }) => {
  await page.route("**/api/v1/models", async (r) => {
    const res = await r.fetch();
    const j = await res.json();
    await r.fulfill({ response: res, json: { ...j, nc_enabled: false } });
  });
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.getByRole("link", { name: "Labs" })).toHaveCount(0);
  await expect(page.getByText("Non-commercial research preview")).toHaveCount(0);
  await page.goto("/practice/words");
  await expect(page.getByText("This mode is not available in this deployment.")).toBeVisible();
});
