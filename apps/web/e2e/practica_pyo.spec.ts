/** P y O: la guía las muestra giradas y la pantalla dice cómo girar la mano (D-ML-16). */
import { conVista, expect, test } from "./avatars";
import { abrirConManos, poner, sinAvatar } from "./manos";

test.describe.configure({ mode: "parallel" });
for (const [L, texto] of [["P", "index finger pointing across your body"], ["O", "sees the hole of the O"]] as const) {
  test(`${L}: la indicación está antes y durante el intento, y la letra sigue contando`, async ({ page }) => {
    await sinAvatar(page); await abrirConManos(page, `/practice/letters?letter=${L}`);
    await expect(page.getByTestId("watch-pair")).toContainText(texto); await page.getByTestId("start").click();
    await expect(page.getByTestId("camera-stage")).toHaveAttribute("data-state", "nohand"); await expect(page.getByText(texto, { exact: false })).toHaveCount(1); await expect(page.getByText(texto, { exact: false })).toBeInViewport();
    await poner(page, L); await expect(page.getByTestId("camera-stage")).toHaveAttribute("data-state", "success");
  });
  for (const hand of ["right", "left"]) test(`${L}, mano ${hand}: la guía arranca girada`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 }); await conVista(page, "woman", { angles: false, dominantHand: hand }); await page.goto(`/practice/letters?letter=${L}`);
    await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready"); await expect(page.getByTestId("hand-camera")).toHaveAttribute("data-following", "0");
    if (process.env.S) { await page.waitForTimeout(2500); await page.locator("[data-testid=sign-player] > div:nth-child(2)").screenshot({ path: `${process.env.S}/py_${L}_${hand}.png` }); }
  });
}
test("las demás letras siguen de frente", async ({ page }) => {
  await conVista(page, "woman", { angles: false }); await page.goto("/practice/letters?letter=F");
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready"); await expect(page.getByTestId("hand-camera")).toHaveAttribute("data-following", "1");
});
