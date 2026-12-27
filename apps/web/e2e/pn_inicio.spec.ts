import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { type Available, LIMITS, ROADMAP } from "../src/lib/roadmap";
import { conVista, expect, quieta, test } from "./avatars";

/** N04 (D-PN-15): Settings como engranaje, y el inicio con lo que funciona hoy, lo que está en curso y lo que viene. */
const available = ROADMAP.filter((x): x is Available => x.state === "available");
const enlace = (x: Available) => ({ name: `${x.name} ${x.text}`, exact: true });     // lo que oye un lector de pantalla es lo mismo que se ve
const gear = (page: Page) => page.locator("header").getByRole("link", { name: "Settings", exact: true });   // por rol: lo que está oculto no cuenta
const enSettings = async (page: Page) => { await expect(page).toHaveURL(/\/settings/); await expect(page.locator("h1")).toHaveText("Settings"); };

test("engranaje: 48 px, a la derecha de todo, con nombre y página activa; se abre con ratón y con teclado", async ({ page }) => {
  await conVista(page, "woman"); await page.setViewportSize({ width: 1366, height: 768 }); await page.goto("/");
  await expect(page.locator("header").getByRole("link", { name: "Labs" })).toBeVisible();
  await expect(gear(page)).toHaveCount(1); await expect(gear(page)).toHaveAttribute("title", "Settings"); await expect(gear(page)).toHaveText("");
  await expect(gear(page)).not.toHaveAttribute("aria-current");
  const b = (await gear(page).boundingBox())!; expect([b.width, b.height]).toEqual([48, 48]);
  for (const a of await page.locator("header a:visible").all()) { const o = (await a.boundingBox())!; expect(o.x + o.width).toBeLessThanOrEqual(b.x + b.width); }
  await gear(page).click(); await enSettings(page); await expect(gear(page)).toHaveAttribute("aria-current", "page");
  // con teclado, desde el principio de la página
  await page.goto("/"); await expect(page.locator("header").getByRole("link", { name: "Labs" })).toBeVisible();
  for (let i = 0; i < 12 && !(await gear(page).evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(gear(page)).toBeFocused(); expect(await gear(page).evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
  await page.keyboard.press("Enter"); await enSettings(page);
});

test("en el celular, Settings está en el menú con ícono y palabra, y se abre con teclado y tocando", async ({ page }) => {
  await conVista(page, "woman"); await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/");
  const menu = page.getByRole("button", { name: "Menu" });
  await expect(gear(page)).toHaveCount(0);
  await menu.focus(); await page.keyboard.press("Enter"); await expect(gear(page)).toBeVisible();
  await expect(gear(page)).toHaveText("Settings"); await expect(gear(page).locator("svg")).toBeVisible();
  for (let i = 0; i < 12 && !(await gear(page).evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
  await page.keyboard.press("Enter"); await enSettings(page); await expect(menu).toHaveAttribute("aria-expanded", "false");
  await page.goto("/"); await menu.click(); await gear(page).click(); await enSettings(page);
  await menu.click(); await expect(gear(page)).toHaveAttribute("aria-current", "page");
});

test("nada se desborda a 320, 390, 768, 1024 y 1366 px, con el menú abierto o en una línea", async ({ page }) => {
  await conVista(page, "woman");
  for (const width of [320, 390, 768, 1024, 1366]) for (const ruta of ["/", "/settings"]) {
    await page.setViewportSize({ width, height: 900 }); await page.goto(ruta); await expect(page.locator("h1")).toBeVisible();
    if (width < 768) await page.getByRole("button", { name: "Menu" }).click();
    await expect(gear(page)).toBeVisible(); const donde = `${ruta} a ${width}`;
    expect(await page.evaluate(() => document.documentElement.scrollWidth), donde).toBeLessThanOrEqual(width);
    if (width >= 768) expect((await page.locator("header").boundingBox())!.height, donde).toBeLessThanOrEqual(66);
    const fuera = await page.locator("header a:visible, main a:visible, main p:visible, main h2:visible, main h3:visible").evaluateAll((es) => es.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent));
    expect(fuera, donde).toEqual([]);
  }
});

test("el inicio muestra roadmap.ts: solo lo disponible lleva enlace, y cada enlace abre", async ({ page, request }) => {
  // N08: Numbers necesita los clips de esta máquina; donde no están, se muestra sin enlace
  const hay = /json/.test((await request.head("/avatars/private/i8/activos.json")).headers()["content-type"] ?? ""), abre = available.filter((x) => hay || !x.videos);
  await conVista(page, "woman"); await page.goto("/");
  const col = (s: string) => page.getByTestId(`roadmap-${s}`);
  await expect(col("available").getByRole("link", { name: "Word practice" })).toBeVisible();
  for (const [s, titulo] of [["available", "Available now"], ["in_progress", "In progress"], ["planned", "Planned"]] as const) {
    await expect(col(s).getByRole("heading", { level: 3 })).toHaveText(titulo);
    const suyos = ROADMAP.filter((x) => x.state === s);
    await expect(col(s).getByRole("listitem")).toHaveCount(suyos.length);
    for (const x of suyos) await expect(col(s).getByRole("listitem").filter({ has: page.getByText(x.name, { exact: true }) })).toContainText(x.text);
    await expect(col(s).getByRole("link")).toHaveCount(s === "available" ? abre.length : 0);
  }
  for (const x of LIMITS) await expect(page.getByTestId("scope-notice")).toContainText(x.text);
  await quieta(page);
  expect((await new AxeBuilder({ page }).include("[data-testid=roadmap]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
  for (const x of abre) {
    await page.goto("/"); const a = col("available").getByRole("link", enlace(x)); await a.click();
    await expect(page, x.id).toHaveURL((u) => u.pathname === x.to); await expect(page.locator("h1").first(), x.id).toBeVisible();
    await expect(page.getByText("Page not found"), x.id).toHaveCount(0);
  }
});

test("con los modelos no comerciales apagados, el inicio no ofrece lo que los usa", async ({ page }) => {
  await page.route("**/api/v1/models", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, json: { ...await res.json(), nc_enabled: false } }); });
  const listo = page.waitForResponse("**/api/v1/models"); await page.goto("/"); await listo;
  await expect(page.getByTestId("roadmap-available").getByRole("link", { name: "Dictionary" })).toBeVisible();
  for (const x of ROADMAP.filter((y) => y.nc)) await expect(page.getByTestId("roadmap").getByText(x.name, { exact: true })).toHaveCount(0);
  await expect(page.getByTestId("scope-notice")).not.toContainText("laptop");
});

test("en un celular, lo que pide laptop se dice y no lleva enlace", async ({ page }) => {
  await page.addInitScript(() => {
    const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (q === "(pointer: coarse)" ? { ...mm("all"), matches: true } as MediaQueryList : mm(q));
    for (const k of ["width", "height"] as const) Object.defineProperty(screen, k, { get: () => (k === "width" ? 390 : 844) });
  });
  await conVista(page, "woman"); await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/");
  const col = page.getByTestId("roadmap-available");
  for (const x of available.filter((y) => y.laptop)) {
    await expect(col.getByRole("listitem").filter({ has: page.getByText(x.name, { exact: true }) })).toContainText("Needs a laptop.");
    await expect(col.getByRole("link", { name: x.name })).toHaveCount(0);
  }
  await expect(col.getByRole("link", { name: "Letter practice" })).toBeVisible();
});
