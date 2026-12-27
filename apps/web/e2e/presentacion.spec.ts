import { expect, test } from "./avatars";

/** Lo que se ve sin tocar nada (D-ML-17): controles simples fuera de la práctica, la lista en la palabra elegida y el aviso de versión nueva. */
test("Words: a la vista lo de siempre; lo demás en More controls, que se recuerda", async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem("signseal.settings.v1")) localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: "woman", onboarded: true }, version: 0 })); });
  await page.goto("/words"); await page.getByTestId("category-people-family").click();
  const mas = page.getByTestId("all-controls");
  await expect(mas).toHaveText(/More controls/); await expect(mas).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("repeat-sign")).toBeVisible(); await expect(page.getByTestId("loop")).toBeVisible();
  for (const id of ["prev-frame", "mirror", "cam-hands"]) await expect(page.getByTestId(id)).toHaveCount(0);
  // N05: ya no se abre en WHAT; la palabra elegida es la última de una lista larga, y sigue a la vista al volver a cargar
  await page.getByTestId("words-list").getByRole("button").last().click();
  await mas.click(); for (const id of ["prev-frame", "mirror", "cam-hands"]) await expect(page.getByTestId(id)).toBeVisible();
  await page.reload(); await expect(page.locator("[data-testid=words-list] li:last-child [aria-current]")).toBeInViewport(); await expect(mas).toHaveText(/Fewer controls/, { timeout: 90_000 });
});

test("si el servidor ya tiene otra versión, al volver a la pestaña se avisa", async ({ page }) => {
  // en desarrollo la página no tiene archivo con hash: se lo pone la prueba, y después el servidor entrega otro
  let build = "viejo123";
  await page.clock.install();
  await page.route((u) => u.pathname === "/", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace("</body>", `<!-- /assets/index-${build}.js --></body>`) }); });
  await page.goto("/"); await expect(page.locator("h1")).toBeVisible();
  const volver = async () => { await page.clock.fastForward(61_000); await page.evaluate(() => window.dispatchEvent(new Event("focus"))); };
  const pide = page.waitForResponse((r) => new URL(r.url()).pathname === "/"); await volver(); await pide; await expect(page.getByTestId("new-version")).toHaveCount(0);
  build = "nuevo456"; await volver(); await expect(page.getByTestId("new-version")).toContainText("A new version is ready");
});
