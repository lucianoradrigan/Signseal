/** P y O: la guía las muestra giradas y la pantalla dice cómo girar la mano (D-ML-16). G y H: solo la indicación; las cuatro, también al deletrear (D-ML-18). */
import { conVista, expect, test } from "./avatars";
import { abrirConManos, poner, sinAvatar } from "./manos";

test.describe.configure({ mode: "parallel" });
for (const [L, texto] of [["P", "index finger pointing across your body"], ["O", "sees the hole of the O"], ["G", "keep your thumb close to it"], ["H", "index and middle fingers across your body"]] as const) {
  test(`${L}: la indicación está antes y durante el intento, y la letra sigue contando`, async ({ page }) => {
    await sinAvatar(page); await abrirConManos(page, `/practice/letters?letter=${L}`);
    await expect(page.getByTestId("watch-pair")).toContainText(texto); await page.getByTestId("start").click();
    await expect(page.getByTestId("camera-stage")).toHaveAttribute("data-state", "nohand"); await expect(page.getByText(texto, { exact: false })).toHaveCount(1); await expect(page.getByText(texto, { exact: false })).toBeInViewport();
    await poner(page, L); await expect(page.getByTestId("camera-stage")).toHaveAttribute("data-state", "success");
  });
  if (L === "P" || L === "O") for (const hand of ["right", "left"]) test(`${L}, mano ${hand}: la guía arranca girada`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 }); await conVista(page, "woman", { angles: false, dominantHand: hand }); await page.goto(`/practice/letters?letter=${L}`);
    await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready"); await expect(page.getByTestId("hand-camera")).toHaveAttribute("data-following", "0");
    if (process.env.S) { await page.waitForTimeout(2500); await page.locator("[data-testid=sign-player] > div:nth-child(2)").screenshot({ path: `${process.env.S}/py_${L}_${hand}.png` }); }
  });
}
test("las demás letras siguen de frente", async ({ page }) => {
  await conVista(page, "woman", { angles: false }); await page.goto("/practice/letters?letter=F");
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready"); await expect(page.getByTestId("hand-camera")).toHaveAttribute("data-following", "1");
});
test("al deletrear, la indicación acompaña a su letra, y sin ella el sitio queda reservado", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/spell"); await page.getByTestId("spell-custom").fill("DOG"); await page.getByTestId("spell-use").click();
  const tip = page.getByTestId("spell-tip"), letra = page.getByTestId("target-letter"); await expect(tip).toHaveCount(0); await page.getByTestId("start").click();
  await expect(letra).toHaveAttribute("data-item", "0-0", { timeout: 15_000 }); await expect(tip).toHaveAttribute("data-letter", ""); await expect(tip).toBeHidden(); const alto = (await tip.boundingBox())!.height;
  await poner(page, "D"); await expect(tip).toContainText("sees the hole of the O"); expect(Math.abs((await tip.boundingBox())!.height - alto)).toBeLessThan(2);
  await poner(page, "O"); await expect(tip).toContainText("keep your thumb close to it"); await poner(page, "G"); await expect(page.getByTestId("camera-stage")).toHaveAttribute("data-state", "success");
});
test("con metrónomo no hay indicación: no daría tiempo a leerla", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/spell"); await page.getByTestId("spell-custom").fill("GO"); await page.getByTestId("spell-use").click();
  await page.getByRole("radio", { name: /Slow/ }).check(); await page.getByTestId("start").click(); await expect(page.getByTestId("target-letter")).toHaveAttribute("data-item", "0-0", { timeout: 15_000 }); await expect(page.getByTestId("spell-tip")).toHaveCount(0);
});
