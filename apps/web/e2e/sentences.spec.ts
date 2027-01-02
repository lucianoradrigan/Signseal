import AxeBuilder from "@axe-core/playwright";
import { expect, quieta, test } from "./avatars";

/** Sentences (D-SEN-05): Text to ASL en el menú, en borrador y sin las preguntas de la prueba. Lo que hace con cada oración lo cubre `sentences_piloto.spec.ts` */
test("Sentences enseña Text to ASL, sin «Coming soon» ni las preguntas de la prueba", async ({ page, request, avatars }) => {
  test.slow(); test.skip(!/json/.test((await request.get("/avatars/private/sentences/index.json")).headers()["content-type"] ?? ""), "necesita los clips de esta máquina");
  if (avatars === "activos") test.info().annotations.push({ type: "glb-ajeno", description: "lo comprueba la propia prueba" });
  const errors: string[] = [], glb: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("request", (r) => { if (r.method() === "GET" && r.url().endsWith(".glb")) glb.push(new URL(r.url()).pathname); });
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/"); await page.getByRole("navigation").getByRole("link", { name: "Sentences", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sentences Draft"); await expect(page.getByText("No fluent signer has reviewed this.")).toBeVisible(); await expect(page.getByText("Coming soon")).toHaveCount(0);
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
  await page.getByTestId("sentence-input").fill("Do you want help?"); await page.getByTestId("sentence-go").click(); await expect.poll(async () => (await page.getByTestId("gloss").locator("li").allTextContents()).join(" ")).toBe("YOU HELP WANT YOU");
  for (const t of ["answers", "blind"]) await expect(page.getByTestId(t)).toHaveCount(0);
  await quieta(page); expect((await new AxeBuilder({ page }).include('[data-testid="text-to-asl"]').analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 }); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  if (avatars === "activos") expect(glb.filter((u) => !/\/models\/avatar_asl_(mujer|hombre)_r4b\.glb$/.test(u))).toEqual([]);
  expect(errors).toEqual([]);
});

test("sin los clips de las oraciones lo dice y ofrece Look up", async ({ page }) => {
  await page.route("**/avatars/private/sentences/index.json", (r) => r.fulfill({ status: 404 })); await page.goto("/sentences");
  await expect(page.getByTestId("no-takes")).toContainText("not included in this version"); await page.getByRole("link", { name: "See a phrase word by word" }).click(); await expect(page).toHaveURL(/look-up/);
});

/** docs/REVISION_ASL.md enlaza cada oración así (D-I8-89) */
test("?text= abre la página con esa oración", async ({ page, request }) => {
  test.skip(!/json/.test((await request.get("/avatars/private/sentences/index.json")).headers()["content-type"] ?? ""), "necesita los clips de esta máquina");
  await page.goto(`/sentences?text=${encodeURIComponent("I don't like coffee.")}`); await expect(page.getByTestId("sentence-input")).toHaveValue("I don't like coffee.");
  await expect.poll(async () => (await page.getByTestId("gloss").locator("li").allTextContents()).join(" ")).toMatch(/NOT LIKE COFFEE$/);
});
