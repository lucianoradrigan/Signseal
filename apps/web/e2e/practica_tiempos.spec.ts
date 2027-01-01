import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, quieta, test } from "./avatars";
import { abrirConManos, grabar, pasos, poner, sinAvatar, toques } from "./manos";
import { vigilar } from "./net";

/**
 * Tiempos, mejora y Letter speed (M07). Las manos son sintéticas (`e2e/manos.ts`); el motor, la sesión y la base `signseal-timings` son los de verdad.
 */
test.describe.configure({ mode: "parallel" });
const id = (page: Page, t: string) => page.getByTestId(t), letra = (page: Page) => id(page, "target-letter"), avance = (page: Page) => id(page, "session-progress");
const en = (page: Page, estado: string, timeout = 15_000) => expect(id(page, "camera-stage")).toHaveAttribute("data-state", estado, { timeout });
async function hacer(page: Page, donde: string) {
  await expect(avance(page)).toHaveText(donde, { timeout: 20_000 }); await expect(letra(page)).toBeVisible();
  const L = (await letra(page).textContent())!; await poner(page, L); return L;
}
type Fila = { id: number; letter: string; mode: string; hand: string; ok: boolean; latency_ms: number | null; avatar: boolean; at: string };
/** lo guardado, leído sin pasar por la app. Sin versión: no crea ni cambia el almacén */
const guardados = (page: Page) => page.evaluate(() => new Promise<Fila[]>((ok, mal) => {
  const o = indexedDB.open("signseal-timings"); o.onupgradeneeded = () => { o.transaction!.abort(); }; o.onerror = () => ok([]);
  o.onsuccess = () => { const r = o.result.transaction("timings").objectStore("timings").getAll(); r.onsuccess = () => { o.result.close(); ok(r.result); }; r.onerror = () => mal(r.error); };
}));
/** aciertos de otros días en el almacén que ya creó la app: 3 de cada letra, todos del mismo tiempo */
async function historia(page: Page, mode: string, latency_ms: number, veces = 3) {
  await page.goto("/progress"); await expect(id(page, "letter-times")).toBeVisible();
  await page.evaluate(([mode, latency_ms, veces]) => new Promise<void>((ok, mal) => {
    const o = indexedDB.open("signseal-timings"); o.onerror = () => mal(o.error);
    o.onsuccess = () => {
      const t = o.result.transaction("timings", "readwrite"), s = t.objectStore("timings"); let n = 0;
      for (const letter of "ABCDEFGHIKLMNOPQRSTUVWXY") for (let i = 0; i < (veces as number); i++) s.add({ letter, mode, hand: "right", at: new Date(Date.UTC(2026, 0, 1, 0, 0, n++)).toISOString(), avatar: true, ok: true, latency_ms });
      t.oncomplete = () => { o.result.close(); ok(); }; t.onerror = () => mal(t.error);
    };
  }), [mode, latency_ms, veces] as const);
}

test("Letter speed: empieza con la mano abierta y hace sus 5 letras sin un solo clic y sin sostenerlas", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/speed"); await grabar(page);
  await expect(letra(page)).toHaveCount(0); await expect(id(page, "how-it-works")).toContainText("no need to hold it");
  await poner(page, "5"); await en(page, "count"); await poner(page, null);
  const hechas: string[] = [];
  for (let i = 1; i <= 5; i++) hechas.push(await hacer(page, `${i} of 5`));
  await expect(id(page, "session-score")).toHaveText("5 of 5 letters signed"); expect(await toques(page)).toEqual([]); expect(new Set(hechas).size).toBe(5);
  const p = await pasos(page); expect(p.map((x) => x.estado)).not.toContain("holding"); expect(p.filter((x, i) => x.estado === "success" && p[i - 1].estado !== "success")).toHaveLength(5);
  for (const s of await id(page, "session-signed").locator("li").allTextContents()) expect(s).toMatch(/^[A-Y]\d\.\d\d s$/);
  await expect(id(page, "session-times")).toHaveText(/^Building your baseline/);
  // otra ronda, también con la mano
  await poner(page, null); await page.waitForTimeout(700); await poner(page, "5"); await en(page, "count");
});

test("una sola pestaña para las letras, con Accuracy y Speed dentro", async ({ page }) => {
  await sinAvatar(page); await page.goto("/practice/letters"); const tabs = id(page, "spelling-tabs"), modes = id(page, "letter-modes");
  await expect(tabs.getByRole("link")).toHaveText(["Alphabet", "Words", "Practice letters", "Practice words"]); await expect(modes.locator("[aria-current=page]")).toHaveText("Accuracy");
  await modes.getByRole("link", { name: "Speed" }).click(); await expect(page).toHaveURL(/\/practice\/speed$/); await expect(id(page, "how-it-works")).toContainText("no need to hold it");
  await expect(modes.locator("[aria-current=page]")).toHaveText("Speed"); await expect(tabs.locator("[aria-current=page]")).toHaveText("Practice letters");
  await tabs.getByRole("link", { name: "Practice letters" }).click(); await expect(page).toHaveURL(/\/practice\/letters$/); await expect(modes.locator("[aria-current=page]")).toHaveText("Accuracy");
});

test("Letter speed: se pausa con la mano, sigue en la misma letra y se puede terminar antes; las falladas no vuelven", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/speed"); await id(page, "start").click();
  await hacer(page, "1 of 5"); await expect(avance(page)).toHaveText("2 of 5"); await poner(page, null); const L = (await letra(page).textContent())!;
  await page.waitForTimeout(700); await poner(page, "5"); await en(page, "paused"); await poner(page, null); await page.waitForTimeout(700);
  await poner(page, "5"); await en(page, "count"); await poner(page, null); await expect(avance(page)).toHaveText("2 of 5"); await expect(letra(page)).toHaveText(L, { timeout: 10_000 });
  // la que cortó la pausa ya se conocía: ni comparación ni mejor marca
  await poner(page, L); await expect(id(page, "session-note")).toHaveText("Not compared"); await poner(page, null);
  await expect(avance(page)).toHaveText("4 of 5", { timeout: 20_000 });                                       // la 3, fallada
  await id(page, "pause").click(); await id(page, "end").click();
  await expect(id(page, "session-score")).toHaveText("2 of 3 letters signed"); await expect(id(page, "session-times")).toContainText(`${L}: not compared`);
  const best = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("signseal.settings.v1")!).state.speedBest)); expect(best).toHaveLength(1); expect(best).not.toContain(L);
  expect((await guardados(page)).map((x) => [x.ok, x.latency_ms === null])).toEqual([[true, false], [true, true], [false, true]]);
  // hasta el final, con una fallada: no hay segunda vuelta
  await grabar(page); await id(page, "start").click(); for (let i = 1; i <= 4; i++) await hacer(page, `${i} of 5`);
  await expect(avance(page)).toHaveText("5 of 5"); await poner(page, null); await expect(id(page, "session-score")).toHaveText("4 of 5 letters signed", { timeout: 20_000 });
  expect((await pasos(page)).filter((x) => /Second try/.test(x.avance ?? ""))).toEqual([]);
});

test("cada letra dice si fue más rápida que lo habitual, en la barra y en el resumen, y si es la mejor marca", async ({ page }) => {
  await sinAvatar(page); await historia(page, "letters", 6000); await abrirConManos(page, "/practice/letters");
  await id(page, "start").click(); await hacer(page, "1 of 10");
  await expect(id(page, "session-note")).toHaveText(/^\d\.\d s faster than usual$/); await expect(id(page, "best-time")).toContainText("New best!");
  const s = Number((await id(page, "session-last").textContent())!.match(/(\d\.\d) s/)![1]), d = Number((await id(page, "session-note").textContent())!.slice(0, 3)); expect(Math.abs(6 - s - d)).toBeLessThan(0.11);
  await expect(avance(page)).toHaveText("2 of 10"); await expect(id(page, "best-time")).toHaveText(/^Best time \([A-Y]\): 6\.0 s$/);
  await id(page, "pause").click(); await id(page, "end").click();
  await expect(id(page, "session-times")).toHaveText("Faster than usual: 1 of 1."); await expect(id(page, "session-signed").locator("li")).toHaveText(/^[A-Y]\d\.\d s\d\.\d s fasterNew best!$/);
});

test("más lento también se dice, y con dos aciertos anteriores todavía no se compara", async ({ page }) => {
  await sinAvatar(page); await historia(page, "speed", 1); await abrirConManos(page, "/practice/speed");
  await id(page, "start").click(); await hacer(page, "1 of 5"); await expect(id(page, "session-note")).toHaveText(/^\d\.\d\d s slower than usual$/);
  await historia(page, "letters", 6000, 2); await abrirConManos(page, "/practice/letters");
  await id(page, "start").click(); await hacer(page, "1 of 10"); await expect(id(page, "session-note")).toHaveText("Building your baseline");
});

test("la letra que se eligió cuenta como acierto, pero su tiempo no se compara", async ({ page }) => {
  await sinAvatar(page); await historia(page, "letters", 6000); await abrirConManos(page, "/practice/letters?letter=F");
  await id(page, "start").click(); expect(await hacer(page, "1 of 10")).toBe("F"); await expect(id(page, "session-last")).toHaveText(/^F: \d\.\d s$/); await expect(id(page, "session-note")).toHaveText("Not compared");
  await expect.poll(async () => (await guardados(page)).at(-1)).toMatchObject({ letter: "F", ok: true, latency_ms: null });
});

test("los tiempos se conservan al recargar, no salen por la red y se borran desde My progress y desde Settings", async ({ page, baseURL }) => {
  await sinAvatar(page, { logAttempts: true, logLandmarks: true });
  const urls: string[] = [], red = await vigilar(page.context(), page, baseURL!); page.context().on("request", (r) => { urls.push(r.url()); });
  await abrirConManos(page, "/practice/speed"); await id(page, "start").click();
  const L = await hacer(page, "1 of 5"), M = await hacer(page, "2 of 5"); await expect(avance(page)).toHaveText("3 of 5"); await poner(page, null); await expect(avance(page)).toHaveText("4 of 5", { timeout: 20_000 });
  await id(page, "pause").click(); await id(page, "end").click(); await expect(id(page, "session-summary")).toBeVisible();
  const filas = await guardados(page); expect(filas).toHaveLength(3);
  for (const f of filas) { expect(Object.keys(f).sort()).toEqual(["at", "avatar", "hand", "id", "latency_ms", "letter", "mode", "ok"]); expect(f).toMatchObject({ mode: "speed", hand: "right", avatar: true }); }
  expect(filas.map((f) => [f.letter, f.ok])).toEqual([[L, true], [M, true], [filas[2].letter, false]]); expect(filas[2].latency_ms).toBeNull();
  await page.reload(); await expect(id(page, "session-bar")).toBeVisible(); expect(await guardados(page)).toEqual(filas);
  // My progress los muestra, cada uno en su práctica
  await page.goto("/progress"); await expect(id(page, "letter-times")).toContainText("No times yet"); await id(page, "times-speed").click();
  const fila = id(page, "times-table").locator("tbody tr").filter({ has: page.getByRole("rowheader", { name: L, exact: true }) });
  await expect(fila).toContainText("Building your baseline"); await expect(fila).toContainText(`${(filas[0].latency_ms! / 1000).toFixed(2)} s`); await expect(fila).toContainText("100% 1/1");
  await expect(id(page, "times-table").locator("tbody tr")).toHaveCount(3);
  await page.reload(); await id(page, "times-speed").click(); await expect(id(page, "times-table").locator("tbody tr")).toHaveCount(3);
  await quieta(page); expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
  // ninguna petición los lleva: ni envíos, ni otros sitios, ni en una dirección
  expect(urls.some((u) => u.endsWith("m1_letras_v4.onnx")), "la vigilancia estaba puesta").toBe(true); expect(red.fugas).toEqual([]);
  expect(urls.filter((u) => /latency|timing/i.test(new URL(u).search) || filas.some((f) => f.latency_ms && new URL(u).search.includes(String(f.latency_ms))))).toEqual([]);
  await page.getByRole("button", { name: "Delete all progress" }).click(); await id(page, "progress-delete").click();
  await expect(id(page, "times-table")).toHaveCount(0); expect(await guardados(page)).toEqual([]); await expect(page.getByRole("button", { name: "Delete all progress" })).toBeDisabled();
  await historia(page, "letters", 2000); expect(await guardados(page)).toHaveLength(72);
  await page.goto("/settings"); await page.getByRole("button", { name: "Reset local data" }).click(); await expect.poll(async () => (await guardados(page)).length).toBe(0);
});

test("se anota si el avatar estaba a la vista: plegado en un celular, no; desplegado, sí", async ({ page }) => {
  await sinAvatar(page); await page.setViewportSize({ width: 390, height: 844 }); await abrirConManos(page, "/practice/letters");
  await id(page, "start").click(); await hacer(page, "1 of 10"); await expect(avance(page)).toHaveText("2 of 10");
  await id(page, "show-me-how").click(); await id(page, "avatar-help").scrollIntoViewIfNeeded(); await poner(page, (await letra(page).textContent())!); await expect(avance(page)).toHaveText("3 of 10", { timeout: 20_000 });
  expect((await guardados(page)).map((x) => x.avatar)).toEqual([false, true]);
});

test("si el navegador no deja guardar, la práctica sigue y compara con lo de la visita", async ({ page }) => {
  const errores: string[] = []; page.on("pageerror", (e) => { if (!/WebGL/.test(e.message)) errores.push(e.message); });
  await page.addInitScript(() => { const abrir = indexedDB.open.bind(indexedDB); indexedDB.open = (n: string, v?: number) => { if (n === "signseal-timings") throw new DOMException("no", "SecurityError"); return abrir(n, v); }; });
  await sinAvatar(page); await abrirConManos(page, "/practice/speed"); await id(page, "start").click();
  for (let i = 1; i <= 5; i++) await hacer(page, `${i} of 5`);
  await expect(id(page, "session-score")).toHaveText("5 of 5 letters signed"); await expect(id(page, "session-times")).toHaveText(/^Building your baseline/); expect(errores).toEqual([]);
});

test("ronda de 30 s de la prueba guiada: ajustar el recuadro con el tiempo cumplido empieza otra, y no anota una ronda vacía (M11)", async ({ page }) => {
  await sinAvatar(page); await page.goto("/test-drive"); await page.getByTestId("td-consent-log").check(); await page.getByTestId("td-start").click();
  for (const s of ["camera", "letters"]) { await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", s); await page.getByTestId("td-skip").click(); }
  await expect(page.getByTestId("state-frame")).toBeVisible({ timeout: 90_000 }); await page.waitForFunction(() => !!window.__signsealHands); await poner(page, null);
  const queda = page.getByText("Round of 30 s", { exact: false }), fin = page.getByTestId("speed-done");
  await page.getByTestId("start").click(); await expect(queda).toBeVisible();
  await page.waitForTimeout(5000); await poner(page, await page.getByTestId("target-letter").textContent()); await expect(page.getByTestId("speed-times").locator("li")).toHaveCount(1); await poner(page, null);   // así, a los 30 s hay una letra a medias
  await expect(page.getByTestId("speed-times").locator("li")).toHaveCount(2, { timeout: 25_000 }); await expect(queda).toBeVisible(); await expect(queda).toHaveCount(0, { timeout: 20_000 }); await expect(fin).toHaveCount(0);
  await page.getByTestId("adjust-box").click(); await page.waitForTimeout(500); await expect(fin).toHaveCount(0);
  await page.keyboard.press("Escape"); await expect(fin).toHaveCount(0); await expect(page.getByTestId("start")).toBeEnabled();
  await page.getByTestId("start").click(); await expect(queda).toBeVisible();
});
