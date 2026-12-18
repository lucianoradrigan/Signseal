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
  await page.getByTestId("speed-0.25").click();
  await expect(page.getByTestId("speed-0.25")).toHaveAttribute("aria-checked", "true");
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

/** I3: selector de vista recordado en el dispositivo, panel "What to watch" y controles nuevos de la barra. */
test("reproductor I3: vistas, qué mirar, bucle y repetir", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/look-up?q=hello");
  const player = page.getByTestId("sign-player");
  await expect(player.locator("canvas")).toBeVisible();
  await expect(player).toHaveAttribute("data-view", "woman");          // por defecto: avatar GLB (cae a Simple si no carga)
  // Woman / Man: GLB del pipeline de Blender (public/avatars/index.json)
  await expect(page.getByTestId("view-select").locator("option[value=woman]")).toBeEnabled();
  await page.getByTestId("step-mode").check();
  await expect(page.getByTestId("watch-panel")).toContainText("Active hand");
  await expect(page.getByTestId("loop")).toHaveAttribute("aria-pressed", "false");          // sin bucle con movimiento reducido
  await page.getByTestId("loop").click();
  await expect(page.getByTestId("loop")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("repeat-sign").click();
  for (const v of ["woman", "man", "skeleton", "classic", "simple"]) {
    await page.getByTestId("view-select").selectOption(v);
    await expect(player).toHaveAttribute("data-view", v);
  }
  await page.getByTestId("view-select").selectOption("skeleton");
  await page.reload();
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-view", "skeleton");   // recordado en el dispositivo
  // el GLB carga sin el mensaje de error de carga
  await page.getByTestId("view-select").selectOption("woman");
  await page.waitForTimeout(3000);
  await expect(page.getByText("The 3D avatar could not be loaded")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("reproductor I3: si el GLB no carga, aviso y figura simple", async ({ page }) => {
  await page.route("**/avatars/woman.glb", (r) => r.fulfill({ status: 404, body: "" }));
  await page.addInitScript(() => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: "woman", onboarded: true }, version: 0 })));
  await page.goto("/look-up?q=hello");
  await expect(page.getByText("The 3D avatar could not be loaded; showing the simple figure.")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("sign-player").locator("canvas")).toBeVisible();
});
