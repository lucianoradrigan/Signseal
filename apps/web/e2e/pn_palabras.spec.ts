import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, quieta, test } from "./avatars";
import { abrirSenas, hacer } from "./cuerpo";
import { sinAvatar } from "./manos";

/**
 * N03: qué dice Word practice cuando el problema está en la imagen, y el interruptor que devuelve todo a como estaba. La persona es sintética (`cuerpo.ts`); la rejilla, el
 * segmentador, M2 y la sesión son los de verdad.
 */
test.describe.configure({ mode: "parallel" });
const consejo = (page: Page) => page.getByTestId("room-advice"), devuelve = (page: Page) => page.getByTestId("feedback"), letrero = (page: Page) => page.getByTestId("stage-state");
const BOOK = "/practice/words?sign=ASLLEX:A_01_027";
const buscando = async (page: Page, donde = "1 of 5") => { await expect(page.getByTestId("session-progress")).toHaveText(donde, { timeout: 30_000 }); await expect(letrero(page)).toHaveText(/^Looking for/, { timeout: 15_000 }); };

test("antes de empezar avisa si las manos se van a salir del cuadro, y deja empezar igual", async ({ page }) => {
  await sinAvatar(page); await abrirSenas(page); await page.waitForTimeout(1500); await expect(consejo(page)).toHaveCount(0);
  await hacer(page, "reposo", { x: 0.39 }); await expect(consejo(page)).toHaveText(/near the edge.*Move toward the middle/);
  expect((await quieta(page), await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
  await hacer(page, "reposo", { x: -0.42 }); await page.waitForTimeout(1200); await expect(consejo(page)).toHaveText(/near the edge/);
  await hacer(page, "reposo", { y: 0.2 }); await expect(consejo(page)).toHaveText(/little room for your hands.*tilt the camera down/);
  await expect(letrero(page)).toHaveText("Show an open hand to start");                                         // no tapa cómo se empieza
  await page.getByTestId("start").click(); await buscando(page); await expect(consejo(page)).toHaveCount(0);      // durante la seña no distrae
  await page.getByTestId("pause").click(); await expect(consejo(page)).toBeVisible();
  await hacer(page, "reposo"); await expect(consejo(page)).toHaveCount(0);
});

test("si la cámara perdió la mano, lo dice en vez de juzgar la seña, también en el resumen", async ({ page }) => {
  await sinAvatar(page); await abrirSenas(page, { ruta: BOOK }); await page.getByTestId("start").click(); await buscando(page);
  await hacer(page, { sena: "milk" }, { tapada: 0.75 });
  await expect(devuelve(page)).toHaveAttribute("data-cause", "hand_lost"); await expect(devuelve(page)).toContainText("The camera lost your hand"); await expect(devuelve(page)).not.toContainText("milk");
  await buscando(page, "2 of 5"); await page.getByTestId("pause").click(); await page.getByTestId("end").click();
  await expect(page.getByTestId("session-missed").locator("li")).toHaveText([/^book.*The camera lost your hand/]);
});

test("si otra seña se vio bien, el mensaje sigue hablando de la seña", async ({ page }) => {
  await sinAvatar(page); await abrirSenas(page, { ruta: BOOK }); await page.getByTestId("start").click(); await buscando(page);
  await hacer(page, { sena: "milk" }); await expect(devuelve(page)).toHaveAttribute("data-result", "se_parecio_a_otra"); await expect(devuelve(page)).not.toHaveAttribute("data-cause"); await expect(devuelve(page)).toContainText("milk");
});

test("?palabras=antes lo apaga todo y se recuerda en la pestaña; con otro valor vuelve", async ({ page }) => {
  const workers: string[] = []; page.on("worker", (w) => workers.push(w.url())); const visiones = () => workers.filter((u) => /vision\.worker/.test(u)).length;
  await sinAvatar(page); await abrirSenas(page, { ruta: "/practice/words?palabras=antes" }); expect(visiones()).toBe(1);
  await hacer(page, "reposo", { x: 0.39 }); await page.waitForTimeout(2000); await expect(consejo(page)).toHaveCount(0);
  await page.goto("/practice/words"); await page.waitForFunction(() => !!window.__signsealBody); await hacer(page, "reposo", { x: 0.39 }); await page.waitForTimeout(2000); await expect(consejo(page)).toHaveCount(0);
  await page.goto("/practice/words?palabras=ahora"); await page.waitForFunction(() => !!window.__signsealBody); await hacer(page, "reposo", { x: 0.39 }); await expect(consejo(page)).toBeVisible();
});

for (const antes of [false, true]) test(antes ? "con ?palabras=antes el avatar sigue moviéndose mientras se firma" : "sin tarjeta gráfica, el avatar se queda quieto mientras se firma y después sigue", async ({ page }) => {
  await page.addInitScript(() => {
    const V = window as unknown as { __dibujos: { firmando: number; todos: number } }, P = WebGL2RenderingContext.prototype, d = P.drawElements; V.__dibujos = { firmando: 0, todos: 0 };
    P.drawElements = function (...x) { V.__dibujos.todos++; if (/^Watching/.test(document.querySelector("[data-testid=stage-state]")?.textContent ?? "")) V.__dibujos.firmando++; d.apply(this, x); };
  });
  const ver = () => page.evaluate(() => (window as unknown as { __dibujos: { firmando: number; todos: number } }).__dibujos);
  await abrirSenas(page, { ruta: antes ? `${BOOK}&palabras=antes` : BOOK }); await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
  await page.getByTestId("start").click(); await buscando(page); await page.waitForTimeout(1500);                              // para que note que dibujar le cuesta
  await hacer(page, { sena: "milk" }); await expect(devuelve(page)).toBeVisible(); const { firmando, todos } = await ver();
  if (antes) expect(firmando).toBeGreaterThan(20); else expect(firmando).toBeLessThan(10);                                   // un cuadro son varios dibujos
  await expect.poll(async () => (await ver()).todos, { timeout: 20_000 }).toBeGreaterThan(todos);
});
