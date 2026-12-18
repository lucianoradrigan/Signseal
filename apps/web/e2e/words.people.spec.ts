import { expect, test } from "@playwright/test";

/** Cámara falsa = vídeo PopSign "book" (CC BY 4.0) rellenado a horizontal. Sin capturas ni trazas (proyecto people). */
test("palabras: descarga diferida, Holistic + M2, decisión", async ({ page }) => {
  await page.goto("/practice/words?sign=ASLLEX:A_01_027&debug=1");
  const dl = page.getByTestId("words-download");
  await expect(dl.or(page.getByTestId("debug-panel"))).toBeVisible({ timeout: 30_000 });
  if (await dl.isVisible()) {
    await expect(dl).toContainText("MB");
    await dl.getByRole("button", { name: "Download" }).click();
  }
  await expect(page.getByTestId("debug-panel")).toBeVisible({ timeout: 180_000 });
  await page.getByTestId("start").click();
  const fb = page.getByTestId("feedback");
  await expect(fb).toBeVisible({ timeout: 60_000 });
  const res = await fb.getAttribute("data-result");
  console.log("resultado palabras (book):", res, await fb.textContent());
  expect(["correcto", "casi", "se_parecio_a_otra", "necesita_ajuste", "sin_evidencia"]).toContain(res);
  await expect(page.getByText("reference not yet validated by a Deaf signer", { exact: false })).toBeVisible();
});
