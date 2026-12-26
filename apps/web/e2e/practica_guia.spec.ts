/** Letter speed con cronómetro, guía que se oculta y ángulos que cambian solos (D-ML-15). */
import { conVista, expect, test } from "./avatars";
import { abrirConManos, poner, sinAvatar } from "./manos";

test("Letter speed: 3-2-1, cronómetro que corre y tiempo final", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/speed");
  await expect(page.getByTestId("clock")).toHaveCount(0);
  await page.getByTestId("start").click(); await expect(page.getByTestId("countdown")).toHaveText("3");
  await expect(page.getByTestId("clock")).toHaveCount(0);
  const reloj = page.getByTestId("clock"); await expect(reloj).toHaveText(/^1\.\d s$/);
  await poner(page, await page.getByTestId("target-letter").textContent());
  await expect(page.getByTestId("camera-stage")).toHaveAttribute("data-state", "success");
  await expect(reloj).toHaveText(/^\d\.\d\d s$/);
  const t = (await reloj.textContent())!.replace(" s", ""); await expect(page.getByTestId("session-last")).toContainText(t);
});
test("Practice letters no lleva cronómetro", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/letters"); await page.getByTestId("start").click();
  await expect(page.getByTestId("target-letter")).toBeVisible(); await expect(page.getByTestId("clock")).toHaveCount(0);
});
test("la guía se oculta, se recuerda y vuelve; la cámara no se mueve", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/speed");
  const cam = page.getByTestId("camera-stage"), boton = page.getByTestId("guide-toggle"), antes = await cam.boundingBox();
  await expect(boton).toHaveText("Hide guide"); await boton.click(); await expect(boton).toHaveText("Show guide");
  await expect(page.getByTestId("sign-player")).toHaveCount(0); expect(await cam.boundingBox()).toEqual(antes);
  await page.getByTestId("start").click(); await expect(page.getByTestId("target-letter")).toBeVisible(); await expect(page.getByTestId("guide-hidden")).toBeVisible();
  await page.goto("/practice/letters"); await expect(page.getByTestId("guide-toggle")).toHaveText("Show guide"); await expect(page.getByTestId("sign-player")).toHaveCount(0);
  await page.getByTestId("guide-toggle").click(); await expect(page.getByTestId("sign-player")).toHaveCount(1);
});
test("el ángulo de la mano cambia solo; elegir una vista lo detiene y el botón lo reanuda", async ({ page }) => {
  await conVista(page, "woman"); await page.goto("/practice/letters?letter=F");
  const vista = page.getByTestId("hand-camera"), solo = page.getByTestId("auto-angles");
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 90_000 });
  await expect(solo).toHaveAttribute("aria-pressed", "true"); await expect(vista).toHaveAttribute("data-view", "side"); await expect(vista).toHaveAttribute("data-view", "palm");
  await page.getByTestId("hand-view-top").click(); await expect(solo).toHaveAttribute("aria-pressed", "false");
  await page.waitForTimeout(4000); await expect(vista).toHaveAttribute("data-view", "top");
  await solo.click(); await expect(vista).toHaveAttribute("data-view", "front");
});
test("con 'reducir movimiento' los ángulos no cambian solos", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await conVista(page, "woman"); await page.goto("/practice/letters?letter=F");
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 90_000 });
  await expect(page.getByTestId("auto-angles")).toHaveCount(0); await page.waitForTimeout(4000); await expect(page.getByTestId("hand-camera")).toHaveAttribute("data-view", "front");
});
