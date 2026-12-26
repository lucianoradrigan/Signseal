import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { conVista, expect, quieta, test } from "./avatars";
import { abrirConManos, grabar, pasos, poner, sinAvatar, toques } from "./manos";

/**
 * Practice letters manos libres (M06). La cámara es la sintética de Chromium, y las manos entran en el motor por `__signsealHands`: la rejilla de 30 fps, el
 * recuadro, M1, el sostén y la sesión son los de verdad.
 */
test.describe.configure({ mode: "parallel" });          // con --workers=4 van varias a la vez; con uno, en orden
const camara = (page: Page) => page.getByTestId("camera-stage"), letrero = (page: Page) => page.getByTestId("stage-state"), avance = (page: Page) => page.getByTestId("session-progress"), letra = (page: Page) => page.getByTestId("target-letter");
const en = (page: Page, estado: string, timeout = 15_000) => expect(camara(page)).toHaveAttribute("data-state", estado, { timeout });
const ocultar = (page: Page, si: boolean) => page.evaluate((si) => { Object.defineProperty(document, "hidden", { configurable: true, value: si }); Object.defineProperty(document, "visibilityState", { configurable: true, value: si ? "hidden" : "visible" }); document.dispatchEvent(new Event("visibilitychange")); }, si);
/** hace la letra que se pide; devuelve cuál era */
async function hacer(page: Page, donde: string | RegExp) {
  await expect(avance(page)).toHaveText(donde, { timeout: 20_000 }); await expect(letra(page)).toBeVisible();
  const L = (await letra(page).textContent())!; await poner(page, L); return L;
}
const violaciones = async (page: Page) => (await quieta(page), await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`);

test("10 letras seguidas sin tocar nada después del botón, y la primera es la de la dirección", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/letters?letter=F");
  await expect(letra(page)).toHaveText("F"); await expect(letrero(page)).toHaveText("Show an open hand to start");
  await page.getByTestId("start").click(); await grabar(page);
  const hechas: string[] = [];
  for (let i = 1; i <= 10; i++) hechas.push(await hacer(page, `${i} of 10`));
  await expect(page.getByTestId("session-score")).toHaveText("10 of 10 letters signed");
  expect(await toques(page)).toEqual([]);
  expect(hechas[0]).toBe("F"); expect(new Set(hechas).size).toBe(10);
  // el orden de cada letra: se busca, se sostiene 0,4 s y queda verde 0,7 s
  const p = await pasos(page), claves = p.filter((x, i) => x.estado !== p[i - 1]?.estado && ["holding", "success"].includes(x.estado));
  expect(claves.map((x) => x.estado)).toEqual(hechas.flatMap(() => ["holding", "success"]));
  for (const x of p.filter((x) => x.estado === "success")) {
    const i = p.indexOf(x), sostuvo = x.t - p.findLast((y, j) => j < i && y.estado === "holding" && p[j - 1].estado !== "holding")!.t, verde = p.find((y, j) => j > i && y.estado !== "success")!.t - x.t;
    expect(sostuvo, x.letra!).toBeGreaterThan(0.33); expect(sostuvo).toBeLessThan(1); expect(verde).toBeGreaterThan(0.6); expect(verde).toBeLessThan(1.1);
  }
  // al terminar: la foca celebra, el avatar no está, y cada letra tiene su tiempo
  await expect(page.getByTestId("seal")).toHaveAttribute("data-pose", "celebrate"); await expect(page.getByTestId("sign-player")).toHaveCount(0);
  await expect(letra(page)).toHaveText("10/10"); await expect(letrero(page)).toHaveText("Show an open hand to go again");
  await expect(page.getByTestId("session-signed").locator("li")).toHaveCount(10); await expect(page.getByTestId("session-missed")).toHaveCount(0);
  for (const s of await page.getByTestId("session-signed").locator("li").allTextContents()) expect(s).toMatch(/^[A-Y]\d\.\d s$/);
});

test("empieza, pausa y sigue con la mano abierta, una sola vez cada una y sin un solo clic", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/letters"); await grabar(page);
  await expect(letra(page)).toHaveCount(0); await expect(page.getByTestId("how-it-works")).toBeVisible();       // la letra no se adelanta
  await poner(page, "B"); await page.waitForTimeout(1500); await en(page, "ready");                              // la B no empieza
  await poner(page, "5", 2); await expect(letrero(page)).toHaveText("Your hand is outside the box"); await page.waitForTimeout(1500); await en(page, "nohand");      // fuera del recuadro, tampoco
  await poner(page, "5"); await en(page, "count");
  await expect(letra(page)).toHaveCount(0);
  await expect(avance(page)).toHaveText("1 of 10"); await expect(letra(page)).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(2000); await expect(camara(page)).not.toHaveAttribute("data-state", "paused");       // la mano que empezó, si sigue abierta, no pausa
  const L = (await letra(page).textContent())!;
  await poner(page, null); await page.waitForTimeout(700); await poner(page, "5");
  await en(page, "paused"); await expect(letrero(page)).toHaveText("Paused. Show an open hand to continue");
  await page.waitForTimeout(1500); await en(page, "paused");                                                     // ni la que pausó la reanuda
  await poner(page, null); await page.waitForTimeout(700); await poner(page, "5"); await en(page, "count");
  await poner(page, null); await expect(letra(page)).toHaveText(L, { timeout: 10_000 }); await expect(avance(page)).toHaveText("1 of 10");
  const p = await pasos(page);
  expect(p.filter((x, i) => x.estado === "count" && p[i - 1]?.estado !== "count")).toHaveLength(2);
  expect(p.filter((x) => x.cuenta).map((x) => x.cuenta)).toEqual(["3", "2", "1", "3", "2", "1"]);
  expect(await toques(page)).toEqual([]);
});

test("ocultar la pestaña pausa la sesión, en la cuenta y en una letra, y no acumula fallos", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/letters?letter=F");
  await page.getByTestId("start").click(); await en(page, "count");
  await ocultar(page, true); await page.waitForTimeout(4000); await ocultar(page, false);
  await en(page, "paused"); await expect(page.getByText("Paused because you left this tab.")).toBeVisible();
  await page.getByTestId("start").click(); await expect(letra(page)).toBeVisible(); await expect(page.getByTestId("countdown")).toHaveCount(0, { timeout: 10_000 });
  await ocultar(page, true); await page.waitForTimeout(9000);                                                    // más que el límite y el mensaje juntos
  await ocultar(page, false); await page.waitForTimeout(500);
  await en(page, "paused"); await expect(avance(page)).toHaveText("1 of 10"); await expect(page.getByTestId("session-last")).toHaveCount(0);
  await page.getByTestId("start").click(); await hacer(page, "1 of 10"); await expect(avance(page)).toHaveText("2 of 10", { timeout: 20_000 });
  await expect(page.getByTestId("session-last")).toHaveText(/^F: \d\.\d s$/);
});

test("la barra espaciadora empieza, pausa y sigue; con el foco en el reproductor, manda el reproductor", async ({ page }) => {
  await conVista(page, "woman"); await abrirConManos(page, "/practice/letters?letter=F");
  const jugador = page.getByTestId("sign-player"); await expect(jugador).toHaveAttribute("data-avatar", "ready", { timeout: 90_000 });
  const y = () => page.evaluate(() => scrollY), alto = await y();
  await page.getByRole("link", { name: "Practice letters" }).focus();                                           // así queda el foco al llegar por la pestaña
  await page.keyboard.press("Space"); await en(page, "count");
  await page.keyboard.press("Space"); await en(page, "paused");
  await page.keyboard.down("Space"); for (let i = 0; i < 5; i++) await page.keyboard.down("Space"); await page.keyboard.up("Space");        // sostenida: una vez
  await en(page, "count"); expect(await y()).toBe(alto);
  await page.getByTestId("hand-zoom").focus();
  const antes = await jugador.getAttribute("data-playing");
  await page.keyboard.press("Space"); await expect(jugador).not.toHaveAttribute("data-playing", antes!); await expect(camara(page)).not.toHaveAttribute("data-state", "paused");
  await page.getByTestId("pause").focus(); await page.keyboard.press("Space"); await en(page, "paused");         // en el botón, una sola vez
  await expect(page.getByTestId("start")).toBeFocused();                                                         // y el foco no se pierde
});

test("las falladas vuelven una vez al final; el resumen dice por qué, y ahí y en la pausa se puede avisar de un problema", async ({ page }) => {
  await sinAvatar(page, { logAttempts: true }); await abrirConManos(page, "/practice/letters?letter=F");
  await page.getByTestId("start").click();
  await expect(avance(page)).toHaveText("1 of 10"); await expect(page.getByTestId("report-problem")).toHaveCount(0);
  await poner(page, "A"); await expect(page.getByTestId("feedback")).toBeVisible({ timeout: 20_000 });            // otra letra, a propósito
  await expect(letrero(page)).toHaveText("Not this time. Next one coming up"); await expect(page.getByTestId("report-problem")).toHaveCount(0);
  await poner(page, null); await expect(avance(page)).toHaveText("2 of 10");                                     // sigue sola
  await page.getByTestId("pause").click(); await expect(page.getByTestId("feedback")).toHaveAttribute("data-result", "se_parecio_a_otra"); await expect(page.getByTestId("feedback")).toContainText("This looked more like A");
  await expect(page.getByTestId("report-problem")).toBeVisible();
  const segunda = (await letra(page).textContent())!; expect(segunda).not.toBe("F");
  await page.getByTestId("start").click(); await hacer(page, "2 of 10");
  await poner(page, null);                                                                                       // sin mano
  const G = await expect(letra(page)).toHaveText(segunda, { timeout: 10_000 }).then(() => segunda);
  await expect(avance(page)).toHaveText("3 of 10", { timeout: 25_000 });
  for (let i = 3; i <= 10; i++) await hacer(page, `${i} of 10`);
  await expect(avance(page)).toHaveText("Second try: 1 of 2", { timeout: 20_000 }); await poner(page, null); await expect(letra(page)).toHaveText("F"); await poner(page, "F");
  await expect(avance(page)).toHaveText("Second try: 2 of 2"); await expect(letra(page)).toHaveText(G); await poner(page, null);
  await expect(page.getByTestId("session-score")).toHaveText("9 of 10 letters signed", { timeout: 20_000 });
  await expect(page.getByTestId("session-missed").locator("li")).toHaveText([new RegExp(`^${G}We couldn't see your hand`)]);
  await expect(page.getByTestId("session-signed").locator("li").filter({ hasText: "2nd try" })).toHaveText(/^F/);
  await page.getByTestId("report-problem").click(); await expect(page.getByTestId("report-which").locator("option")).toHaveCount(12);
  await page.getByTestId("report-which").selectOption({ label: "F" }); await page.getByTestId("report-app_wrong").check(); await page.getByTestId("report-send").click(); await expect(page.getByText("Your note is saved", { exact: false })).toBeVisible();
  const guardados = await page.evaluate(() => new Promise<{ target: string; result: string; report?: { kind: string } }[]>((ok) => { const o = indexedDB.open("signseal-log", 1); o.onsuccess = () => { const r = o.result.transaction("attempts").objectStore("attempts").getAll(); r.onsuccess = () => ok(r.result); }; }));
  expect(guardados).toHaveLength(12); expect(guardados.filter((g) => g.report)).toMatchObject([{ target: "F", result: "se_parecio_a_otra", report: { kind: "app_wrong" } }]);
});

test("un destello no aprueba: hay que sostener 0,4 s", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/letters?letter=F");
  await page.getByTestId("start").click(); await en(page, "nohand"); await grabar(page);
  // la mano se quita desde la página en cuanto empieza el sostén
  await page.evaluate(() => { const e = document.querySelector("[data-testid=camera-stage]") as HTMLElement; new MutationObserver((_, o) => { if (e.dataset.state === "holding") { o.disconnect(); setTimeout(() => window.__signsealHands!(null), 130); } }).observe(e, { attributes: true }); });
  await poner(page, "F");
  await expect.poll(async () => (await pasos(page)).some((x) => x.estado === "holding")).toBe(true); await page.waitForTimeout(1000);
  expect((await pasos(page)).map((x) => x.estado)).not.toContain("success"); await expect(avance(page)).toHaveText("1 of 10");
  await poner(page, "F"); await expect(avance(page)).toHaveText("2 of 10");
});

test("la misma letra después de una pausa pide soltarla", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/letters?letter=F");
  await page.getByTestId("start").click(); await en(page, "nohand"); await poner(page, "F"); await en(page, "holding");
  await page.getByTestId("pause").click(); await en(page, "paused"); await page.getByTestId("start").click();
  await expect(letrero(page)).toHaveText("Same letter again: release and repeat", { timeout: 10_000 });
  await page.waitForTimeout(1500); await expect(avance(page)).toHaveText("1 of 10");
  await poner(page, null); await page.waitForTimeout(400); await poner(page, "F"); await expect(avance(page)).toHaveText("2 of 10");
});

test("abrir la mano durante la Y pausa, no la aprueba: M1 la confunde con una Y", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/letters?letter=Y");
  await page.getByTestId("start").click(); await en(page, "nohand"); await grabar(page); await poner(page, "5"); await en(page, "paused");
  const vistos = (await pasos(page)).map((x) => x.estado); expect(vistos).not.toContain("holding"); expect(vistos).not.toContain("success");
});

test("si la cámara se corta, la sesión queda en pausa y sigue al volver", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/letters?letter=F");
  const pista = (e: string) => page.evaluate((e) => { (document.querySelector("video")!.srcObject as MediaStream).getTracks()[0].dispatchEvent(new Event(e)); }, e);
  await page.getByTestId("start").click(); await en(page, "nohand");
  await pista("mute"); await en(page, "paused"); await expect(page.getByText("The camera isn't sending images", { exact: false })).toBeVisible(); await expect(page.getByTestId("start")).toBeDisabled();
  await page.keyboard.press("Space"); await en(page, "paused");
  await pista("unmute"); await expect(page.getByTestId("start")).toBeEnabled(); await page.getByTestId("start").click(); await en(page, "nohand");
  await pista("ended"); await expect(page.getByRole("alert")).toContainText("The camera stopped"); await expect(page.getByTestId("start")).toBeDisabled();
  expect(await page.evaluate(() => document.querySelector("video")!.srcObject)).toBeNull();
  await page.getByRole("button", { name: "Try again" }).click(); await expect(page.getByTestId("start")).toBeEnabled({ timeout: 60_000 }); await expect(page.getByTestId("start")).toHaveText("Resume");
  await page.getByTestId("start").click(); await expect(letra(page)).toHaveText("F"); await expect(avance(page)).toHaveText("1 of 10");
});

test("terminar antes: con letras hechas va al resumen, y sin ninguna vuelve al comienzo; sin violaciones de accesibilidad en ningún estado", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/letters");
  expect(await violaciones(page), "listo").toEqual([]);
  await page.getByTestId("start").click(); await page.getByTestId("pause").click(); await expect(page.getByTestId("how-it-works")).toBeVisible();       // en la cuenta, la letra aún no se vio
  await page.getByTestId("end").click(); await en(page, "ready");
  await page.getByTestId("start").click(); await hacer(page, "1 of 10"); await expect(avance(page)).toHaveText("2 of 10"); await poner(page, null);
  expect(await violaciones(page), "en marcha").toEqual([]);
  await page.getByTestId("pause").click(); expect(await violaciones(page), "pausa").toEqual([]);
  await page.getByTestId("end").click(); await expect(page.getByTestId("session-score")).toHaveText("1 of 1 letters signed");
  expect(await violaciones(page), "resumen").toEqual([]);
  await page.getByTestId("start").click(); await expect(avance(page)).toHaveText("1 of 10"); await expect(page.getByTestId("session-summary")).toHaveCount(0);
});
