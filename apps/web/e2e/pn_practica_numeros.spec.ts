import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { conVista, expect, quieta, test } from "./avatars";
import { abrirConManos, grabar, pasos, poner, sinAvatar, toques } from "./manos";
import { vigilar } from "./net";

/**
 * N09 (D-PN-20): Numbers → Practice. Las manos son reales, de ASL-HG (`numeros.json`), y entran por `__signsealHands`: el recuadro, la red de los números, el sostén y la
 * sesión son los de verdad. La cámara pide del 2 al 9; el 1 no llegó a la meta y no se pide.
 */
test.describe.configure({ mode: "parallel" });
const RUTA = "/numbers/practice", PIDE = ["2", "3", "4", "5", "6", "7", "8", "9"], id = (page: Page, t: string) => page.getByTestId(t), camara = (page: Page) => id(page, "camera-stage"), letrero = (page: Page) => id(page, "stage-state"), avance = (page: Page) => id(page, "session-progress"), numero = (page: Page) => id(page, "target-letter"), aviso = (page: Page) => id(page, "live-note");
const en = (page: Page, estado: string, timeout = 15_000) => expect(camara(page)).toHaveAttribute("data-state", estado, { timeout });
/** hace el número que se pide; devuelve cuál era */
async function hacer(page: Page, donde: string | RegExp, mano = "n") {
  await expect(avance(page)).toHaveText(donde, { timeout: 20_000 }); await expect(numero(page)).toBeVisible();
  const n = (await numero(page).textContent())!; await poner(page, mano + n); return n;
}
const estados = async (page: Page) => (await pasos(page)).map((x) => x.estado);
const violaciones = async (page: Page) => (await quieta(page), await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`);

test("una sesión completa, del 2 al 9, sin tocar nada: el 5 se sostiene 3 s y no pausa ni empieza nada; el 1 no se pide", async ({ page, context, baseURL }) => {
  const red = await vigilar(context, page, baseURL!); await sinAvatar(page); await abrirConManos(page, RUTA); await expect(id(page, "numbers-scope")).toContainText("The camera checks 2 to 9");
  await id(page, "start").click(); await grabar(page);
  const hechos: string[] = [];
  for (let i = 1; i <= 8; i++) {
    const n = await hacer(page, `${i} of 8`); hechos.push(n);
    if (n === "5") await page.waitForTimeout(3000);              // el doble de lo que pausa la mano abierta, y sigue en alto mientras se pide el siguiente
  }
  await expect(id(page, "session-score")).toHaveText("8 of 8 numbers signed", { timeout: 20_000 });
  expect([...hechos].sort()).toEqual(PIDE); expect(await toques(page)).toEqual([]);
  const p = await pasos(page), claves = p.filter((x, i) => x.estado !== p[i - 1]?.estado && ["holding", "success"].includes(x.estado));
  expect(claves.map((x) => x.estado)).toEqual(PIDE.flatMap(() => ["holding", "success"]));
  expect(p.map((x) => x.estado)).not.toContain("paused"); expect(p.map((x) => x.estado)).not.toContain("miss");
  expect(p.filter((x, i) => x.estado === "count" && p[i - 1]?.estado !== "count").length).toBeLessThanOrEqual(1);
  // al terminar: cada número con su tiempo y su enlace a Learn. Los tiempos quedan en Progress, y nada salió del navegador
  await expect(id(page, "session-signed").locator("li")).toHaveCount(8); for (const s of await id(page, "session-signed").locator("li").allTextContents()) expect(s).toMatch(/^[2-9]\d\.\d s$/);
  expect(red.fugas).toEqual([]);
  await page.goto("/progress"); await id(page, "times-numbers").click(); await expect(id(page, "times-numbers")).toHaveAttribute("aria-checked", "true"); for (const n of PIDE) await expect(id(page, "times-table").getByRole("rowheader", { name: n, exact: true })).toBeVisible();
});

test("si el 5 es el último, la misma mano no empieza otra sesión; abrirla de nuevo, sí", async ({ page }) => {
  await sinAvatar(page); await page.addInitScript(() => { Math.random = () => 0.999_999; });               // orden fijo: así el 5 queda donde se pueda llevar al final
  await abrirConManos(page, RUTA); await id(page, "start").click();
  // el 5 se falla a propósito: vuelve al final, como segunda vuelta, y es lo último de la sesión
  for (let i = 1; i <= 8; i++) { await expect(avance(page)).toHaveText(`${i} of 8`, { timeout: 25_000 }); await expect(numero(page)).toBeVisible(); const n = (await numero(page).textContent())!; await poner(page, n === "5" ? "n4" : `n${n}`); }
  await expect(avance(page)).toHaveText("Second try: 1 of 1", { timeout: 25_000 }); await expect(numero(page)).toHaveText("5"); await poner(page, "n5");
  await expect(id(page, "session-score")).toHaveText("8 of 8 numbers signed", { timeout: 20_000 }); await page.waitForTimeout(3000); await expect(id(page, "session-score")).toBeVisible();
  await poner(page, null); await page.waitForTimeout(700); await poner(page, "n5"); await en(page, "count");
});

test("con otro número no hay verde, y el resultado dice cuál se vio", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, `${RUTA}?n=7`); await expect(numero(page)).toHaveText("7"); await id(page, "start").click(); await en(page, "nohand"); await grabar(page);
  for (const n of ["n1", "n2", "n3", "n4", "n5", "n6", "n9", "n8"]) { await poner(page, n); await page.waitForTimeout(700); }                       // los ocho caben en un intento
  await en(page, "miss", 20_000); expect(await estados(page)).not.toContain("holding"); expect(await estados(page)).not.toContain("success");
  await expect(id(page, "session-last")).toHaveText("7: missed");
  await id(page, "pause").click(); await expect(id(page, "feedback")).toHaveAttribute("data-result", "se_parecio_a_otra"); await expect(id(page, "feedback")).toContainText(/This looked more like [1-9]/);
});

test("lo mismo con los otros siete: cada uno rechaza a su vecino y acepta el suyo", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, RUTA); await id(page, "start").click();
  const vecino: Record<string, string> = { 2: "n3", 3: "n2", 4: "n5", 5: "n4", 6: "n7", 7: "n8", 8: "n7", 9: "n8" };
  for (let i = 1; i <= 8; i++) {
    await poner(page, null); await expect(avance(page)).toHaveText(`${i} of 8`, { timeout: 20_000 }); await expect(numero(page)).toBeVisible(); const n = (await numero(page).textContent())!;
    await grabar(page); await poner(page, vecino[n]); await page.waitForTimeout(1200); const v = await estados(page); expect(v, `${n} con ${vecino[n]}`).toContain("looking"); expect(v, `${n} con ${vecino[n]}`).not.toContain("holding"); expect(v, `${n} con ${vecino[n]}`).not.toContain("success");
    await poner(page, `n${n}`); await en(page, "success");
  }
});

test("empezar con la mano abierta cuando el primero es el 5: esa mano no vale como respuesta hasta bajarla", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, `${RUTA}?n=5`); await grabar(page); await poner(page, "n5"); await en(page, "count");
  await expect(letrero(page)).toHaveText("Lower your hand, then sign 5", { timeout: 15_000 }); await page.waitForTimeout(2000); await expect(avance(page)).toHaveText("1 of 8");
  expect(await estados(page)).not.toContain("paused"); expect(await estados(page)).not.toContain("success");
  await poner(page, null); await page.waitForTimeout(400); await poner(page, "n5"); await en(page, "success"); await expect(avance(page)).toHaveText("2 of 8"); expect(await toques(page)).toEqual([]);
});

test("cuando se pide el 5 pausan la barra espaciadora y el botón; con otro número, la mano abierta pausa como siempre", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, `${RUTA}?n=5`); await id(page, "start").focus(); await page.keyboard.press("Space"); await en(page, "nohand");
  await page.keyboard.press("Space"); await en(page, "paused"); await poner(page, "n5"); await en(page, "count");                                   // en pausa la mano abierta vuelve a mandar
  await poner(page, null); await en(page, "nohand"); await id(page, "pause").click(); await en(page, "paused"); await id(page, "start").click(); await en(page, "nohand");
  await poner(page, "n5"); await expect(avance(page)).toHaveText("2 of 8", { timeout: 15_000 }); await poner(page, null); await page.waitForTimeout(700);
  await poner(page, "n5"); await en(page, "paused"); await expect(letrero(page)).toHaveText("Paused. Show an open hand to continue");
});

test("con el dorso o con la mano acostada no cuenta, y dice qué hacer", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, `${RUTA}?n=3`); await expect(id(page, "watch-pair")).toContainText("turn it to the camera"); await id(page, "start").click(); await en(page, "nohand"); await grabar(page);
  await poner(page, "dorso3"); await expect(aviso(page)).toHaveText("Turn your palm to the camera"); await page.waitForTimeout(1000);
  await poner(page, "lado3"); await expect(aviso(page)).toHaveText("Point your fingers up"); await page.waitForTimeout(500); await poner(page, "dorso3");
  await en(page, "miss", 20_000); expect(await estados(page)).not.toContain("holding"); await id(page, "pause").click(); await expect(id(page, "feedback")).toContainText(/Turn your palm to it|Point your fingers up/);
  await poner(page, null); await id(page, "end").click(); await expect(id(page, "session-missed")).toContainText(/Your palm was facing you, not the camera|Your hand was tilted/);
});

test("con la izquierda, lo mismo: cuenta la izquierda, y el avatar enseña con esa mano", async ({ page }) => {
  await sinAvatar(page, { dominantHand: "left" }); await abrirConManos(page, RUTA); await id(page, "start").click();
  for (let i = 1; i <= 8; i++) await hacer(page, `${i} of 8`, "izq");
  await expect(id(page, "session-score")).toHaveText("8 of 8 numbers signed", { timeout: 20_000 });
});

test("en un celular cabe todo, sin violaciones de accesibilidad en ningún estado", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await sinAvatar(page); await abrirConManos(page, RUTA);
  const cabe = async (d: string) => { expect(await violaciones(page), d).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth), d).toBeLessThanOrEqual(390); };
  await cabe("listo"); await id(page, "start").click(); await hacer(page, "1 of 8"); await expect(avance(page)).toHaveText("2 of 8", { timeout: 20_000 }); await poner(page, null); await cabe("en marcha");
  await id(page, "pause").click(); await cabe("pausa"); await id(page, "end").click(); await expect(id(page, "session-score")).toHaveText("1 of 1 numbers signed"); await cabe("resumen");
});

test("de Learn a la práctica y de vuelta; el 1, el 0 y el 10 no se ofrecen", async ({ page }) => {
  await conVista(page, "skeleton"); await page.goto("/numbers?n=7"); await id(page, "number-practice").click(); await expect(page).toHaveURL(/\/numbers\/practice\?n=7$/); await expect(numero(page)).toHaveText("7", { timeout: 90_000 });
  await expect(page.locator('[aria-current="page"]').filter({ hasText: "Practice" })).toBeVisible();
  await page.getByRole("link", { name: "See the number 7" }).click(); await expect(page).toHaveURL(/\/numbers\?n=7$/);
  for (const n of [0, 1, 10]) { await page.goto(`/numbers?n=${n}`); await expect(id(page, "number-figure")).toHaveText(String(n)); await expect(id(page, "number-practice"), String(n)).toHaveCount(0); }
  await page.goto(`${RUTA}?n=1`); await expect(id(page, "numbers-scope")).toContainText("doesn't ask for it"); await expect(id(page, "how-it-works")).toBeVisible({ timeout: 90_000 }); await expect(numero(page)).toHaveCount(0);
});

test("sin los videos de referencia la práctica sigue: falta quien lo enseñe, y lo dice", async ({ page }) => {
  await page.route(/\/avatars\/private\//, (r) => r.fulfill({ status: 404, body: "" })); await sinAvatar(page); await abrirConManos(page, RUTA);
  // sin avatar, la explicación cabe entera en su tarjeta y no promete a nadie (N11)
  const como = id(page, "how-it-works"); await expect(como).toContainText("The signer can't show the numbers in this version"); expect(await como.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  await abrirConManos(page, `${RUTA}?n=8`); await expect(id(page, "numbers-scope")).not.toContainText("Learn");      // allí tampoco están (N11)
  await expect(id(page, "number-no-signer")).toContainText("Turn the palm out"); await expect(id(page, "sign-player")).toHaveCount(0);
  await id(page, "start").click(); await hacer(page, "1 of 8"); await expect(avance(page)).toHaveText("2 of 8", { timeout: 20_000 });
});
