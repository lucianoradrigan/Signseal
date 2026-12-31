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

let glb = new Set<string>();
test.beforeEach(async ({ page, request, avatars }) => {
  test.skip(avatars === "legacy" || !(await hay(request)), "necesita los clips y los avatares de esta máquina");
  // el piloto usa copias propias de los avatares: el guardia común no las conoce y aquí se comprueba que no cargue ningún otro
  test.info().annotations.push({ type: "glb-ajeno", description: "copias con más recorrido de cejas, solo del piloto" });
  glb = new Set(); page.on("request", (r) => { const u = new URL(r.url()).pathname; if (r.method() === "GET" && u.endsWith(".glb")) glb.add(u); });
});
test.afterEach(() => { expect([...glb].filter((u) => !/^\/avatars\/private\/sentences\/avatar_asl_(mujer|hombre)_piloto\.glb$/.test(u))).toEqual([]); });

test("las seis oraciones: estados, glosa y palabra en curso según el cuadro", async ({ page }) => {
  test.slow(); const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  await abrir(page);
  for (const [t, glosa] of [["My son is hungry.", "MY SON HUNGRY"], ["My name is Sara.", "ME NAME S-A-R-A ME"], ["Are you learning ASL?", "YOU ASL LEARN YOU"], ["Do you want help?", "YOU HELP WANT YOU"], ["I'm going to the movies tomorrow.", "TOMORROW I / ME GO MOVIE"], ["Last Saturday I went to the movies.", "PAST SATURDAY I / ME GO MOVIE"]]) {
    await page.getByTestId("examples").getByRole("button", { name: t }).click();
    await expect.poll(async () => (await page.getByTestId("gloss").locator("li").allTextContents()).join(" ")).toBe(glosa); await expect(page.getByTestId("guide-order")).toHaveCount(0);
  }
  expect(await estados(page)).toBe("Last:replaced Saturday:signed I:signed went:changed to:inside the:skipped movies:simplified");
  const the = page.locator('[data-word="the"]'); await expect(the.locator("del")).toHaveText("the"); await expect(the).toContainText("Not signed in ASL"); await expect(page.getByTestId("why")).toContainText("no separate sign");
  const last = page.locator('[data-guide="Last"]'), why = last.getByRole("button", { name: /Why/ }); await expect(last).toContainText("signed PAST"); await expect(why).toHaveAttribute("aria-expanded", "false"); await expect(last.getByText("To be confirmed")).toBeHidden();
  await why.focus(); await page.keyboard.press("Enter"); await expect(why).toHaveAttribute("aria-expanded", "true"); await expect(last.getByText("To be confirmed")).toBeVisible(); await expect(last.getByRole("link", { name: /Source/ }).first()).toHaveAttribute("href", /^https:/);
  await listo(page); await expect(page.locator('[data-word="Last"]')).toHaveAttribute("aria-current", "true"); await expect(page.getByTestId("face-now")).toContainText("Topic");
  for (const w of ["Saturday", "I", "went"]) { await page.getByTestId("next-sign").click(); await expect(page.locator(`[data-word="${w}"]`)).toHaveAttribute("aria-current", "true"); }
  await expect(page.getByTestId("face-now")).toContainText("Neutral"); await expect(page.getByTestId("english").locator("[aria-current]")).toHaveCount(1);
  await page.getByRole("button", { name: "Previous sign" }).click(); await expect(page.locator('[data-word="I"]')).toHaveAttribute("aria-current", "true");   // hacia atrás, igual
  expect(errors).toEqual([]);
});

test("texto libre: palabra por palabra, faltantes y límites", async ({ page }) => {
  await abrir(page); const escribe = async (t: string) => { await page.getByTestId("sentence-input").fill(t); await page.getByTestId("sentence-go").click(); };
  await escribe("My spaceship is big because I like it"); await expect(page.getByTestId("guide-order")).toContainText("don't know the ASL order");
  await expect(page.locator('[data-word="spaceship"]')).toContainText("No sign in SignSeal yet"); await expect(page.locator('[data-guide="spaceship"]')).toContainText("fingerspelled"); await expect(page.getByTestId("gloss")).toContainText("S-P-A-C-E-S-H-I-P");
  await escribe("Do you want help"); await expect(page.getByTestId("guide-question")).toBeVisible(); await page.getByTestId("try-question").click(); await expect(page.getByTestId("sentence-input")).toHaveValue("Do you want help?"); await expect(page.getByTestId("guide-question")).toHaveCount(0);
  await escribe("I bought a watch"); await expect(page.getByTestId("guide-sense")).toContainText("watch"); await expect(page.locator('[data-guide="watch"]')).toContainText("a wristwatch");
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

test("prueba a ciegas de las cejas: diez clips sin texto que las delate, con los avatares del piloto", async ({ page }) => {
  test.slow(); const sent: string[] = []; page.on("request", (r) => { if (r.url().endsWith("/answers")) sent.push(r.postData() ?? ""); });
  await abrir(page); const b = page.getByTestId("blind"); await page.getByTestId("blind-start").click();
  await expect(b.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 }); await expect(b).toContainText("Clip 1 of 10"); await expect(b).not.toContainText(/hungry|Question|Topic/i);
  for (let i = 0; i < 10; i++) { await expect(b).toContainText(`Clip ${i + 1} of 10`); await page.getByTestId("blind-up").click(); }
  await expect(page.getByTestId("blind-result")).toContainText("4 of 10 right"); expect(sent).toHaveLength(10); expect(JSON.parse(sent[1])).toMatchObject({ gloss: "still", wrong: "up", understood: "no" });
});
