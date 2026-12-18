import { expect, test } from "@playwright/test";

/** Texto → Seña (I2.2): chips, aviso de gramática, reproductor paso a paso y "Practice this sign". Sin cámara. */
test("Texto → Seña: frase con seña, deletreo y número", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });      // el reproductor arranca en pausa: pasos deterministas
  await page.goto("/look-up");
  await page.getByTestId("lookup-input").fill("Thank you, Ana! 2 dogs");
  await page.getByTestId("lookup-go").click();
  const chips = page.getByTestId("chips").locator("li");
  await expect(chips).toHaveCount(4);
  await expect(chips.nth(0)).toContainText("thank you");
  await expect(chips.nth(1)).toContainText("A-N-A");
  await expect(chips.nth(2)).toContainText("number, fingerspelled");
  await expect(page.getByText("Word-by-word signing, not ASL grammar")).toBeVisible();
  await expect(page.getByText("Reference not yet validated by a Deaf signer")).toBeVisible();
  await expect(page.getByTestId("sign-player").locator("canvas")).toBeVisible();
  await expect(page.getByTestId("player-label")).toContainText("thank you");
  // paso a paso: siguiente seña → letra A, con su botón de práctica
  await page.getByTestId("step-mode").check();
  await page.getByTestId("speed").selectOption("0.25");
  await page.getByTestId("next-sign").click();
  await expect(page.getByTestId("player-label")).toContainText("Letter A");
  await expect(page.getByTestId("practice-this")).toHaveAttribute("href", /letters\?letter=A/);
  // keyframes: avanzar no rompe
  await page.getByTestId("next-key").click();
  expect(errors).toEqual([]);
});

test("Texto → Seña: J/Z con aviso de movimiento", async ({ page }) => {
  await page.goto("/look-up?q=jazz");
  await expect(page.getByTestId("chips")).toContainText("J-A-Z-Z");
  await expect(page.getByText("J and Z move in real fingerspelling")).toBeVisible();
  await expect(page.getByText("Letter with movement, shown as static for now")).toBeVisible();
});

test("diccionario integrado: buscar → ver", async ({ page }) => {
  await page.goto("/look-up");
  await page.getByPlaceholder("Filter…").fill("mother");
  await page.getByRole("button", { name: "mother", exact: true }).click();
  await expect(page).toHaveURL(/look-up\?q=mother/);
  await expect(page.getByTestId("practice-this")).toHaveAttribute("href", /practice\/words\?sign=ASLLEX/);
});
