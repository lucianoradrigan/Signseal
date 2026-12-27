import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { CATEGORIES, QUESTIONS } from "../src/lib/categories";
import { conVista, expect, quieta, sinVideos, test } from "./avatars";

/** N05 (D-PN-16): Words por categorías. Se entra por una pregunta, una categoría, la búsqueda o un enlace, y Atrás devuelve a donde se estaba. */
const caja = (page: Page) => page.getByTestId("words-filter"), titulo = (page: Page) => page.getByTestId("word-title"), lista = (page: Page) => page.getByTestId("words-list");
const palabra = (page: Page, w: string) => lista(page).getByRole("button").filter({ has: page.locator(`[data-word="${w}"]`) });
const params = (page: Page) => Object.fromEntries(new URL(page.url()).searchParams);
const inicio = async (page: Page) => { await expect(page.getByTestId("questions")).toBeVisible(); await expect(page.getByTestId("categories")).toBeVisible(); await expect(page.getByTestId("sign-player")).toHaveCount(0); };
test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await conVista(page, "woman"); });

test("la página inicial: búsqueda, preguntas y categorías en su orden, sin la lista de palabras", async ({ page }) => {
  const clips: string[] = []; page.on("request", (r) => { if (r.method() === "GET" && /\.(f16|glb)$/.test(new URL(r.url()).pathname)) clips.push(r.url()); });
  await page.goto("/words"); await inicio(page); await expect(caja(page)).toBeVisible();
  // una tarjeta por pregunta, con su significado y su ejemplo, y las categorías con su cantidad
  const q = page.getByTestId("questions"); await expect(q.getByRole("link")).toHaveCount(QUESTIONS.length);
  for (const [i, x] of QUESTIONS.entries()) { const a = q.getByRole("link").nth(i); await expect(a).toContainText(x.word); await expect(a).toContainText(x.meaning); await expect(a).toContainText(x.example); }
  await expect(page.getByTestId("eyebrow-tip")).toContainText("Lower your eyebrows");
  const nombres = await page.getByTestId("categories").getByRole("link").allTextContents(), orden = CATEGORIES.map((c) => c.name).filter((n) => nombres.some((x) => x.startsWith(n)));
  expect(nombres.map((x) => x.replace(/ \d+ words?$/, ""))).toEqual(orden); expect(nombres.length).toBeGreaterThan(15);
  // la búsqueda va antes que las preguntas, y las preguntas antes que las categorías
  const y = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())!.y; expect(await y(caja(page))).toBeLessThan(await y(q)); expect(await y(q)).toBeLessThan(await y(page.getByTestId("categories")));
  await expect(lista(page)).toHaveCount(0); expect(await page.locator("main *").count()).toBeLessThan(400); expect(clips, "ni clips ni avatares").toEqual([]);
});

test("por una pregunta: su seña, las otras preguntas al lado, y Atrás vuelve", async ({ page }) => {
  await page.goto("/words"); await page.getByTestId("question-where").click();
  await expect(titulo(page)).toHaveText("where"); await expect(titulo(page)).toBeFocused(); await expect(page.getByTestId("category-title")).toContainText("Question words"); expect(params(page).c).toBe("question-words");
  await expect(lista(page).locator("[data-word]")).toHaveText(QUESTIONS.map((q) => q.word)); await expect(page.getByTestId("sign-player")).toBeVisible();
  await palabra(page, "how").click(); await expect(titulo(page)).toHaveText("how");
  await page.goBack(); await inicio(page); expect(params(page)).toEqual({});
  await page.goForward(); await expect(titulo(page)).toHaveText("how");
});

test("por una categoría: su lista y el reproductor; tras varias palabras, un solo Atrás", async ({ page }) => {
  await page.goto("/words"); const a = page.getByTestId("category-animals"), n = Number(/(\d+) words/.exec((await a.textContent())!)![1]);
  await a.click(); await expect(page).toHaveURL(/\/words\?c=animals$/); await expect(lista(page).getByRole("button")).toHaveCount(n); await expect(page.getByTestId("sign-player")).toBeVisible();
  for (const w of ["cat", "dog"]) { await palabra(page, w).click(); await expect(titulo(page)).toHaveText(w); await expect(palabra(page, w)).toHaveAttribute("aria-current", "true"); expect(params(page).c).toBe("animals"); }
  await page.reload(); await expect(titulo(page)).toHaveText("dog"); await expect(palabra(page, "dog")).toBeInViewport();
  await page.goBack(); await inicio(page);
  // el enlace a todas las categorías también vuelve
  await a.click(); await page.getByTestId("all-categories").click(); await inicio(page);
});

test("por la búsqueda: mira en todas las palabras, dice la categoría de cada una, y Atrás devuelve lo escrito", async ({ page }) => {
  const red: string[] = []; page.on("request", (r) => red.push(r.url()));
  await page.goto("/words"); await inicio(page); await caja(page).pressSequentially("dog", { delay: 15 });
  await expect(page.getByTestId("questions")).toHaveCount(0); await expect(page.getByTestId("words-count")).toContainText("found");
  await expect(lista(page).locator("[data-word]").first()).toHaveText("dog"); await expect(palabra(page, "dog")).toContainText("Animals"); await expect(palabra(page, "hot dog")).toContainText("Food & drink");
  await palabra(page, "dog").click(); await expect(titulo(page)).toHaveText("dog"); await expect(caja(page)).toHaveValue("dog");
  // dentro de una palabra se puede seguir buscando; al borrar, queda la categoría de la palabra
  await palabra(page, "hot dog").click(); await expect(titulo(page)).toHaveText("hot dog"); expect(params(page).q).toBe("dog");
  await page.goBack(); await expect(caja(page)).toHaveValue("dog"); await expect(lista(page)).toBeVisible(); await expect(page.getByTestId("sign-player")).toHaveCount(0);
  await caja(page).fill(""); await inicio(page); expect(params(page)).toEqual({});
  await page.getByTestId("category-colors-shapes").click(); await caja(page).fill("mother"); await palabra(page, "mother").click(); await expect(titulo(page)).toHaveText("mother");
  await caja(page).fill(""); await expect(page.getByTestId("category-title")).toContainText("People & family"); await expect(palabra(page, "mother")).toHaveAttribute("aria-current", "true");
  expect(red.filter((u) => /[?&]q=/.test(u)), "lo escrito no viaja").toEqual([]);
  // una letra encuentra muchísimas: se muestran 100 y se dice
  await page.goto("/words"); await caja(page).fill("a"); await expect(page.getByTestId("words-count")).toHaveText(/^Showing 100 of \d+ words/); await expect(lista(page).getByRole("button")).toHaveCount(100);
  await caja(page).fill("zzzz"); await expect(page.getByTestId("words-empty")).toContainText("zzzz");
  // un número en la dirección es texto
  await page.goto("/words?q=12"); await expect(caja(page)).toHaveValue("12");
});

test("por enlace directo: la palabra manda sobre la categoría; lo que no existe se dice", async ({ page }) => {
  await page.goto("/words"); await inicio(page); await caja(page).fill("chicken"); await palabra(page, "chicken").click(); await expect(titulo(page)).toHaveText("chicken"); const id = encodeURIComponent(params(page).w);
  const en = page.getByTestId("category-title");
  await page.goto(`/words?w=${id}`); await expect(titulo(page)).toHaveText("chicken"); await expect(en).toContainText("Food & drink"); await expect(palabra(page, "chicken")).toBeInViewport();
  await page.goto(`/words?c=animals&w=${id}`); await expect(en).toContainText("Animals");                     // también es suya
  await page.goto(`/words?c=work-jobs&w=${id}`); await expect(titulo(page)).toHaveText("chicken"); await expect(en).toContainText("Food & drink");       // no lo es
  await page.getByTestId("word-categories").getByRole("link", { name: "Animals" }).click(); await expect(en).toContainText("Animals"); await expect(titulo(page)).toHaveText("chicken");
  await page.goto("/words?w=no-existe"); await inicio(page); await expect(page.getByTestId("word-missing")).toContainText("isn't in this dictionary");
  await page.goto("/words?c=no-existe"); await inicio(page); await expect(page.getByTestId("word-missing")).toHaveCount(0);
});

test("con teclado, en un celular y accesible", async ({ page }) => {
  await page.goto("/words"); await inicio(page);
  await page.getByTestId("question-who").focus(); await page.keyboard.press("Enter"); await expect(titulo(page)).toHaveText("who"); await expect(titulo(page)).toBeFocused();
  for (const width of [320, 390, 768, 1024, 1366]) for (const r of ["/words", "/words?q=a", "/words?c=holidays-religion"]) {
    await page.setViewportSize({ width, height: 844 }); await page.goto(r); await expect(page.locator(r === "/words" ? "[data-testid=categories]" : "[data-testid=words-list]")).toBeVisible();
    const donde = `${r} a ${width}`; expect(await page.evaluate(() => document.documentElement.scrollWidth), donde).toBeLessThanOrEqual(width);
    if (width !== 390) continue;
    for (const a of await page.locator("main a:visible, main [data-testid=words-list] button:visible").all()) { const b = (await a.boundingBox())!; if (await a.evaluate((e) => !e.closest("p"))) expect(b.height, `${donde}: ${await a.textContent()}`).toBeGreaterThanOrEqual(44); if (r !== "/words") break; }
    await quieta(page); expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id), donde).toEqual([]);
  }
});

test("sin los videos de esta máquina, como en el sitio público: solo las preguntas y categorías que tienen algo", async ({ page }) => {
  await sinVideos(page); await page.goto("/words"); await inicio(page);
  const preguntas = await page.getByTestId("questions").getByRole("link").count(); expect(preguntas).toBeGreaterThan(0); expect(preguntas).toBeLessThan(QUESTIONS.length);
  await expect(page.getByTestId("categories").getByRole("link").filter({ hasText: /(^|\D)0 words/ })).toHaveCount(0); await expect(page.getByTestId("category-other")).toHaveCount(0);
  await page.getByTestId("category-animals").click(); await expect(page.getByTestId("sign-player")).toBeVisible();
  // un enlace a una palabra que aquí no está: se dice, y la categoría se abre igual
  await page.goto("/words?c=animals&w=LP:zebra-no"); await expect(page.getByTestId("word-missing")).toBeVisible(); await expect(page.getByTestId("category-title")).toContainText("Animals");
});
