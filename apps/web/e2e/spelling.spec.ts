import type { Page } from "@playwright/test";
import { conVista, expect, test } from "./avatars";
import { seek, silueta } from "./pixels";

/** Deletreo y modo zurdo en la página de verdad (I8 T09): ritmo, letras dobles y qué mano enseña el recuadro. Solo lee siluetas en memoria. */
const SUBE = 20, listo = (page: Page) => expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
const maximo = async (page: Page) => Number(await page.getByRole("slider", { name: "Position" }).getAttribute("max"));
const abrir = async (page: Page, hand: "left" | "right") => { await page.emulateMedia({ reducedMotion: "reduce" }); await conVista(page, "woman", { dominantHand: hand }); await page.goto("/spelling/words"); await listo(page); };

test("HELLO a 1, 2, 3 y 4 letras por segundo dura lo que debe", async ({ page }) => {
  await abrir(page, "right");
  await page.getByRole("button", { name: "HELLO", exact: true }).click();
  // cuatro intervalos entre las cinco letras, el sostén de la última, y subir y bajar el brazo
  for (const [r, nombre, ultima] of [[1, /Slow/, 18], [2, /Normal/, 9], [3, /Fast/, 6], [4, /Native/, 5]] as const) {
    await page.getByRole("radio", { name: nombre }).first().click();
    await expect.poll(() => maximo(page)).toBe(2 * SUBE + (4 * 30) / r + ultima - 1);
  }
});

test("si la palabra cambia mientras carga el reproductor, no queda un segundo bucle", async ({ page }) => {
  let suelta = () => {}, pedidos = 0; const espera = new Promise<void>((r) => { suelta = r; });
  await page.route(/OutlineEffect/, async (r) => { pedidos++; await espera; await r.continue(); });
  await conVista(page, "woman"); await page.goto("/spelling/words");
  await expect.poll(() => pedidos).toBeGreaterThan(0);
  await page.getByRole("button", { name: "BOOK", exact: true }).click(); await expect(page.getByRole("heading", { name: "BOOK" })).toBeVisible();
  suelta(); await listo(page);
  await page.waitForTimeout(1500);
  await expect(page.getByTestId("sign-player").locator("canvas")).toHaveCount(2);              // el cuerpo y el recuadro de la mano
});

test("zurdo: el recuadro enseña la mano que seña, reflejada, y la doble se corre hacia afuera", async ({ browser, baseURL }, info) => {
  // las dos manos a la vez, en páginas separadas: mismos cuadros, y la izquierda debe ser el reflejo de la derecha
  const legacy = (info.project.use as { avatars?: string }).avatars === "legacy" ? "?avatar=legacy" : "";
  const [D, Z] = await Promise.all((["right", "left"] as const).map(async (hand) => {
    const c = await browser.newContext({ baseURL, reducedMotion: "reduce", ignoreHTTPSErrors: true, viewport: { width: 1000, height: 720 } }), page = await c.newPage();
    await conVista(page, "woman", { dominantHand: hand }); await page.goto(`/spelling/words${legacy}`); await listo(page);
    await page.getByRole("button", { name: "HELLO", exact: true }).click(); await page.getByRole("radio", { name: /Native/ }).first().click();
    await expect.poll(() => maximo(page)).toBe(74); await listo(page);
    const fotos: Awaited<ReturnType<typeof silueta>>[] = [];
    // brazos abajo, primera y segunda L, y otra vez abajo
    for (const t of [0, 37, 44, 74]) { await seek(page, t); await page.waitForTimeout(700); fotos.push(await silueta(page, page.getByTestId("hand-zoom").locator("canvas"))); }
    await c.close(); return fotos;
  }));
  D.forEach((d, i) => {
    const z = Z[i].filas.map((f) => [...f].reverse()); let y = 0, o = 0;
    d.filas.forEach((f, r) => f.forEach((v, c) => { if (v && z[r][c]) y++; if (v || z[r][c]) o++; }));
    expect(o, `cuadro ${i}: hay una mano`).toBeGreaterThan(50); expect(y / o, `cuadro ${i}: la izquierda es el reflejo de la derecha`).toBeGreaterThan(0.8);
  });
  // el borde del meñique, que nunca queda cortado: hacia la izquierda de la pantalla con la derecha, y al revés con la izquierda. Los GLB
  // públicos no traen la mano aparte: su recuadro incluye el cuerpo, que llega siempre al borde, y ahí esta medida no dice nada
  if (legacy) return;
  expect(D[1].x0 - D[2].x0, "diestra: la segunda L se corre").toBeGreaterThan(0.04); expect(Z[2].x1 - Z[1].x1, "zurda: la segunda L se corre").toBeGreaterThan(0.04);
});
