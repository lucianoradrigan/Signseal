import { expect, test } from "@playwright/test";

/** Labs, turnos (beta, NC): apertura explícita con la cámara falsa (PopSign "book", CC BY 4.0). Sin capturas ni trazas. */
test("turnos: abrir y cerrar un turno → decisión v6", async ({ page }) => {
  await page.goto("/labs/turns?debug=1");
  const dl = page.getByTestId("turns-download");
  await expect(dl.or(page.getByTestId("turn-toggle"))).toBeVisible({ timeout: 30_000 });
  if (await dl.isVisible()) await dl.getByRole("button", { name: "Download" }).click();
  const btn = page.getByTestId("turn-toggle");
  await expect(btn).toBeEnabled({ timeout: 180_000 });
  await btn.click();
  await expect(page.getByTestId("turn-open")).toBeVisible();
  await page.waitForTimeout(3000);              // el vídeo dura ~3 s y se repite
  await page.keyboard.press("Space");
  const r = page.getByTestId("turn-result");
  await expect(r).toBeVisible({ timeout: 30_000 });
  const tipo = await r.getAttribute("data-tipo"), motivo = await r.getAttribute("data-motivo");
  console.log("turno:", tipo, motivo, (await r.textContent())?.slice(0, 120));
  expect(["palabra", "deletreo", "no_entendido"]).toContain(tipo);
});
