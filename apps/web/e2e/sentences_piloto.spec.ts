import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "./avatars";

/** Piloto de Sentences: /dev/sentences, solo en desarrollo. Necesita los clips privados de esta máquina */
const hay = async (r: APIRequestContext) => /json/.test((await r.get("/avatars/private/sentences/index.json")).headers()["content-type"] ?? "");
async function abrir(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });     // empieza en pausa: pasos deterministas
  await page.route("**/dev-sentences/answers", (r) => r.fulfill({ json: { file: "/prueba/respuestas.jsonl" } }));      // nada de la prueba llega al archivo de la persona
  await page.goto("/dev/sentences"); await expect(page.getByTestId("sentence")).toBeVisible();
}
const estados = (page: Page) => page.getByTestId("english").locator("li").evaluateAll((l) => l.map((x) => `${(x as HTMLElement).dataset.word}:${(x as HTMLElement).dataset.status}`).join(" "));
const listo = (page: Page) => expect(page.getByTestId("sign-player").first()).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });

test.beforeEach(async ({ request, avatars }) => { test.skip(avatars === "legacy" || !(await hay(request)), "necesita los clips y los avatares de esta máquina"); });

test("las seis oraciones: estados, glosa y palabra en curso según el cuadro", async ({ page }) => {
  test.slow(); const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  await abrir(page);
  for (const [t, glosa] of [["My son is hungry.", "MY SON HUNGRY"], ["My name is Sara.", "ME NAME S-A-R-A ME"], ["Are you learning ASL?", "YOU ASL LEARN YOU"], ["Do you want help?", "YOU HELP WANT YOU"], ["I'm going to the movies tomorrow.", "TOMORROW I / ME GO MOVIE"], ["Last Saturday I went to the movies.", "PAST SATURDAY I / ME GO MOVIE"]]) {
    await page.getByTestId("examples").getByRole("button", { name: t }).click();
    await expect.poll(async () => (await page.getByTestId("gloss").locator("li").allTextContents()).join(" ")).toBe(glosa); await expect(page.getByTestId("word-by-word")).toHaveCount(0);
  }
  expect(await estados(page)).toBe("Last:changed Saturday:signed I:signed went:changed to:skipped the:skipped movies:simplified");
  const the = page.locator('[data-word="the"]'); await expect(the.locator("del")).toHaveText("the"); await expect(the).toContainText("Not signed in ASL"); await expect(page.getByTestId("why")).toContainText("no separate sign"); await expect(page.getByTestId("why").locator("li", { hasText: "Last" })).toContainText("To be confirmed");
  await listo(page); await expect(page.locator('[data-word="Last"]')).toHaveAttribute("aria-current", "true"); await expect(page.getByTestId("face-now")).toContainText("Topic");
  for (const w of ["Saturday", "I", "went"]) { await page.getByTestId("next-sign").click(); await expect(page.locator(`[data-word="${w}"]`)).toHaveAttribute("aria-current", "true"); }
  await expect(page.getByTestId("face-now")).toContainText("Neutral"); await expect(page.getByTestId("english").locator("[aria-current]")).toHaveCount(1);
  await page.getByRole("button", { name: "Previous sign" }).click(); await expect(page.locator('[data-word="I"]')).toHaveAttribute("aria-current", "true");   // hacia atrás, igual
  expect(errors).toEqual([]);
});

test("texto libre: palabra por palabra, faltantes y límites", async ({ page }) => {
  await abrir(page); const escribe = async (t: string) => { await page.getByTestId("sentence-input").fill(t); await page.getByTestId("sentence-go").click(); };
  await escribe("The spaceship eats"); await expect(page.getByTestId("word-by-word")).toContainText("not ASL grammar");
  await expect(page.locator('[data-word="spaceship"]')).toContainText("No sign in SignSeal yet");
  const store = page.waitForRequest(/gqLwL33hXKg_03220/); await escribe("I need to go to the store"); await store; await expect(page.getByTestId("gloss")).toContainText("STORE");      // su propia seña, no la de SHOP
  await escribe("My son is hungry. Do you want help? My name is Sara. I am tired."); await expect(page.getByTestId("cut")).toBeVisible();
  await page.getByTestId("pick-1").click(); await expect(page.getByTestId("gloss")).toContainText("HELP");
  await expect(page.getByTestId("sentence-input")).toHaveAttribute("maxlength", "200");
});

test("repetir, lento, cara, comparar, Man y respuestas", async ({ page }) => {
  test.slow(); await abrir(page); await listo(page);
  await page.getByTestId("sentence-slow").click(); await expect(page.getByTestId("speed-0.5")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("sentence-face").click(); await expect(page.getByTestId("sentence-face")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("sentence-replay").click(); await expect(page.getByTestId("sign-player")).toHaveAttribute("data-playing", "1"); await page.getByTestId("play").click();
  await page.getByTestId("view-select").selectOption("man"); await listo(page);
  await page.getByTestId("compare-sentence").click(); await expect(page.getByTestId("captured").getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
  const sobra = await page.getByTestId("sign-player").evaluateAll((l) => l.map((x) => { const c = x.querySelector("canvas")!, h = c.parentElement!; return c.clientWidth - h.clientWidth; })); expect(sobra).toHaveLength(2); for (const x of sobra) expect(Math.abs(x)).toBeLessThanOrEqual(2);      // ninguna figura queda cortada
  const save = page.getByTestId("save-answers"); await expect(save).toBeDisabled();
  await page.getByLabel("Partly").check(); await page.getByTestId("wrong").fill("prueba"); await save.click(); await expect(page.getByTestId("saved")).toContainText("Saved on this computer");
});

test("accesible y fuera del menú", async ({ page }) => {
  await abrir(page); const r = await new AxeBuilder({ page }).include('[data-testid="dev-sentences"]').analyze(); expect(r.violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]);
  await expect(page.locator('a[href="/dev/sentences"]')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 }); await page.reload(); await expect(page.getByTestId("sign-player").locator("canvas")).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
