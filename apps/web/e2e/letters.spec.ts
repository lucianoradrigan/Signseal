import { expect, test } from "./avatars";

/** Cámara falsa sintética de Chromium (patrón sin personas): la cadena completa corre y dice "no veo la mano". */
test("práctica de letras de punta a punta (sin mano → sin_evidencia) y liberación de cámara", async ({ page }) => {
  await page.goto("/practice/letters?letter=B&debug=1");
  await expect(page.getByTestId("debug-panel")).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId("debug-panel")).toContainText("crossOriginIsolatedtrue");
  await page.getByTestId("start").click();
  const fb = page.getByTestId("feedback");
  await expect(fb).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("pause").click();                               // M06: la siguiente llega sola; en pausa, el motivo se queda
  await expect(fb).toHaveAttribute("data-result", "sin_evidencia");
  await expect(fb).toContainText("Your hand is out of the frame");      // motivo concreto (tabla de I2.3)
  // salir de la ruta libera la cámara
  const tracks = await page.evaluate(() => (document.querySelector("video")!.srcObject as MediaStream).getTracks().length);
  expect(tracks).toBeGreaterThan(0);
  await page.getByRole("link", { name: "Settings" }).first().click();
  await expect(page.locator("h1")).toHaveText("Settings");
  expect(await page.locator("video").count()).toBe(0);
});

test("el visor de la letra se espeja para zurdos", async ({ page }) => {
  await page.goto("/settings");
  await page.getByText("Left", { exact: true }).click();
  await page.goto("/learn/letters/A");
  await expect(page.getByText("Shown for a left-handed signer")).toBeVisible();
});
