import { expect, test } from "@playwright/test";

/** I6: /dev/avatar existe solo en desarrollo (contra producción no corre). Sin modelo: tarjeta y Retry; los controles están. */
test.skip(!!process.env.SIGNSEAL_E2E_BASE, "/dev/avatar solo existe en el servidor de desarrollo");
test("/dev/avatar: banco de pruebas sin modelo", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(m.text()); });
  await page.goto("/dev/avatar");
  await expect(page.getByTestId("dev-avatar")).toBeVisible();
  await expect(page.getByTestId("preset-select").locator("option")).toHaveCount(14);
  await expect(page.getByTestId("hand-left").locator("option")).toHaveCount(10);
  await expect(page.getByRole("slider")).toHaveCount(52);
  await expect(page.getByTestId("asl-avatar")).toHaveAttribute("data-avatar", /ready|error/, { timeout: 60_000 });
  if ((await page.getByTestId("asl-avatar").getAttribute("data-avatar")) === "error") await expect(page.getByTestId("asl-avatar-retry")).toBeVisible();
  await page.goto("/look-up");                                     // cambiar de página sin errores
  await expect(page.getByTestId("sign-player")).toBeVisible();
  expect(errors).toEqual([]);
});
