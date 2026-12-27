import type { Page } from "@playwright/test";
import { conVista, expect, PALABRA, test } from "./avatars";

/** Sistema visual (M03): la fuente y los íconos salen de este mismo sitio, la letra no mueve nada al cambiar, y el nombre y el selector del reproductor no se tapan (H16). */
const FUENTE = "Atkinson Hyperlegible Next";
const TAMANOS = [[1440, 900], [1366, 768], [820, 1180], [390, 844]] as const;
const caja = async (page: Page, id: string) => (await page.getByTestId(id).first().boundingBox())!;

test("la fuente se carga desde el mismo origen y es la que se ve (H17)", async ({ page, baseURL }) => {
  const pedidas: string[] = [], violaciones: string[] = [];
  page.on("request", (r) => { if (r.resourceType() === "font") pedidas.push(r.url()); });
  page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) violaciones.push(m.text()); });
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate((f) => [...document.fonts].filter((x) => x.family.replace(/"/g, "") === f && x.status === "loaded").length, FUENTE)).toBeGreaterThan(0);
  for (const s of ["body", "h1", "header a", "main a"]) expect(await page.locator(s).first().evaluate((e) => getComputedStyle(e).fontFamily), s).toMatch(new RegExp(`^"?${FUENTE}`));
  expect(pedidas.length).toBeGreaterThan(0);
  for (const u of pedidas) expect(new URL(u).origin).toBe(new URL(baseURL!).origin);
  expect(violaciones).toEqual([]);
});

test("la foca está en la pestaña, en el encabezado y en el manifiesto", async ({ page }) => {
  await page.goto("/no-existe");
  await expect(page.locator("link[rel=icon]")).toHaveAttribute("href", "/favicon.svg");
  await expect.poll(() => page.locator("header img").evaluate((i: HTMLImageElement) => (i.complete ? i.naturalWidth : 0))).toBeGreaterThan(0);
  await expect(page.getByTestId("seal")).toHaveAttribute("data-pose", "wait");
  const ancho = (src: string) => page.evaluate((s) => new Promise<number>((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth); i.onerror = () => ok(0); i.src = s; }), src);
  expect(await ancho((await page.locator("link[rel=apple-touch-icon]").getAttribute("href"))!)).toBe(180);
  const m = await (await page.request.get((await page.locator("link[rel=manifest]").getAttribute("href"))!)).json() as { icons: { src: string; sizes: string }[] };
  for (const i of m.icons.filter((x) => x.sizes !== "any")) expect(await ancho(i.src), i.src).toBe(Number(i.sizes.split("x")[0]));
  expect(m.icons).toHaveLength(3);
});

test("la foca no aparece donde está la cámara o el avatar", async ({ page }) => {
  await conVista(page, "woman");
  for (const r of ["/practice/letters", "/practice/speed", "/practice/spell", "/practice/words", "/spelling", PALABRA, "/numbers", "/numbers/count", "/numbers/practice"]) {
    await page.goto(r); await expect(page.locator("h1").first()).toBeVisible(); await expect(page.getByTestId("seal"), r).toHaveCount(0);
  }
});

test("la letra objetivo ocupa lo mismo sea cual sea, y el botón no dice que enciende la cámara (H15)", async ({ page }) => {
  await conVista(page, "woman");
  const medidas: { w: number; h: number; pie: number }[] = [];
  for (const L of ["I", "W"]) {
    await page.goto(`/practice/letters?letter=${L}`);
    await expect(page.getByTestId("target-letter")).toHaveText(L);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);          // la entrada de la letra dura 200 ms
    const b = await caja(page, "target-letter"); medidas.push({ w: Math.round(b.width), h: Math.round(b.height), pie: Math.round(b.y + b.height) });
    expect(await page.getByTestId("target-letter").evaluate((e) => e.scrollWidth <= e.clientWidth), `${L} cabe en su caja`).toBe(true);
  }
  expect(medidas[0]).toEqual(medidas[1]);
  await expect(page.getByTestId("start")).toHaveText("Start practice");
});

for (const [width, height] of TAMANOS) {
  test(`el nombre de la seña y el selector no se tapan en ${width}×${height} (H16)`, async ({ page }) => {
    await conVista(page, "woman");
    await page.setViewportSize({ width, height });
    for (const r of ["/practice/letters?letter=W", "/practice/spell", "/spelling", "/look-up?q=thank%20you"]) {
      await page.goto(r);
      // M05: en la práctica la referencia va plegada en el celular, y el selector, en "More controls"
      if (r.startsWith("/practice")) { if (width < 768) await page.getByTestId("show-me-how").click(); await page.getByTestId("more-controls").click(); }
      await expect(page.getByTestId("player-label").first()).toContainText(/\d\/\d/);
      const n = await caja(page, "player-label"), s = await caja(page, "view-select"), p = await caja(page, "sign-player");
      const junto = Math.min(n.x + n.width, s.x + s.width) - Math.max(n.x, s.x), alto = Math.min(n.y + n.height, s.y + s.height) - Math.max(n.y, s.y);
      expect(junto > 0 && alto > 0, `${r}: se tapan ${junto.toFixed(0)}×${alto.toFixed(0)} px`).toBe(false);
      for (const b of [n, s]) { expect(b.x, r).toBeGreaterThanOrEqual(p.x - 1); expect(b.x + b.width, r).toBeLessThanOrEqual(p.x + p.width + 1); }
    }
  });
}

test("los contadores usan cifras del mismo ancho (H18)", async ({ page }) => {
  await conVista(page, "woman");
  await page.goto("/spelling");
  const cuenta = page.getByTestId("player-label").locator("span");
  await expect(cuenta).toHaveCSS("font-variant-numeric", "tabular-nums");
  await page.evaluate(() => document.fonts.ready);
  const anchos = await cuenta.evaluate((e) => ["1111", "8888"].map((t) => { const s = document.createElement("span"); s.textContent = t; e.append(s); const w = s.getBoundingClientRect().width; s.remove(); return w; }));
  expect(Math.abs(anchos[0] - anchos[1])).toBeLessThan(0.05);
});

test("en un celular ninguna página se sale de la pantalla, ni antes ni después de cargar el avatar", async ({ page }) => {
  await conVista(page, "woman"); await page.setViewportSize({ width: 390, height: 844 });
  const ancho = () => page.evaluate(() => document.documentElement.scrollWidth);
  for (const r of ["/", "/welcome", "/spelling", "/spelling/words", "/words", PALABRA, "/numbers", "/numbers/count", "/look-up", "/progress", "/settings", "/no-existe"]) {
    await page.goto(r); await expect(page.locator("h1").first()).toBeVisible(); expect(await ancho(), r).toBe(390);
    if (r !== "/words" && /spelling|words|numbers|look-up/.test(r)) { await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 90_000 }); expect(await ancho(), `${r}, con el avatar`).toBe(390); }
  }
});

test("buscar algo que no está lo dice, en Words y en Look up", async ({ page }) => {
  await conVista(page, "woman");
  await page.goto("/words"); await page.getByTestId("words-filter").fill("zzzz"); await expect(page.getByTestId("words-empty")).toContainText("No words match “zzzz”");
  await page.goto("/look-up"); await page.getByPlaceholder("Filter…").fill("zzzz"); await expect(page.getByTestId("dictionary-empty")).toContainText("No signs match “zzzz”");
});

for (const [width, height] of [[820, 1180], [390, 844]]) test(`con una seña elegida, "How it works" termina antes del avatar en ${width}×${height}`, async ({ page }) => {
  await conVista(page, "woman"); await page.setViewportSize({ width, height }); await page.goto("/practice/words?sign=ASLLEX:A_01_027");
  const how = page.getByTestId("how-it-works"), debajo = page.getByTestId(width < 768 ? "show-me-how" : "reference");
  await expect(how).toBeVisible({ timeout: 60_000 }); await expect(debajo).toBeVisible();
  const caja = async (l: typeof how) => (await l.boundingBox())!;
  await expect.poll(async () => { const a = await caja(how); return a.y + a.height - (await caja(debajo)).y; }).toBeLessThanOrEqual(0);
});
