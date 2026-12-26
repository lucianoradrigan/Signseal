import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, quieta, test } from "./avatars";
import { abrirSenas, hacer, idDe, SENAS } from "./cuerpo";
import { grabar, pasos, sinAvatar, toques } from "./manos";

/**
 * Word practice manos libres (M09). La cámara es la sintética de Chromium, y la persona entra en el motor por `__signsealBody`: la rejilla de 30 fps, el
 * segmentador, la compuerta de cara, M2 y la sesión son los de verdad. Las señas son las plantillas de la release.
 */
test.describe.configure({ mode: "parallel" });          // con --workers=3 van varias a la vez; con uno, en orden
const camara = (page: Page) => page.getByTestId("camera-stage"), letrero = (page: Page) => page.getByTestId("stage-state"), avance = (page: Page) => page.getByTestId("session-progress"), palabra = (page: Page) => page.getByTestId("target-word");
const en = (page: Page, estado: string, timeout = 15_000) => expect(camara(page)).toHaveAttribute("data-state", estado, { timeout });
const buscando = (page: Page) => expect(letrero(page)).toHaveText(/^Looking for/, { timeout: 15_000 });
const violaciones = async (page: Page) => (await quieta(page), await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`);
/** espera su turno, hace la seña que se pide (u otra) y devuelve cuál se pedía */
async function turno(page: Page, donde: string, otra?: (w: string) => string | null) {
  await expect(avance(page)).toHaveText(donde, { timeout: 30_000 }); await buscando(page);
  const w = (await palabra(page).textContent())!, s = otra ? otra(w) : w; if (s) await hacer(page, { sena: s }); return w;
}

test("5 palabras seguidas sin tocar nada después del botón, y la primera es la de la dirección", async ({ page }) => {
  await sinAvatar(page); await abrirSenas(page, { ruta: "/practice/words?sign=ASLLEX:A_01_027" });
  await expect(palabra(page)).toHaveText("book"); await expect(letrero(page)).toHaveText("Show an open hand to start");
  await page.getByTestId("start").click(); await grabar(page);
  const hechas: string[] = [];
  for (let i = 1; i <= 5; i++) hechas.push(await turno(page, `${i} of 5`));
  await expect(page.getByTestId("session-score")).toHaveText("5 of 5 words signed", { timeout: 20_000 });
  expect(await toques(page)).toEqual([]);
  expect(hechas[0]).toBe("book"); expect(new Set(hechas).size).toBe(5);
  await expect(page.getByTestId("session-signed").locator("li")).toHaveText(hechas); await expect(page.getByTestId("session-missed")).toHaveCount(0);
  await expect(page.getByTestId("seal")).toHaveAttribute("data-pose", "celebrate"); await expect(page.getByTestId("reference")).toHaveCount(0);
  // cada palabra: se busca, se ve la seña en marcha y queda verde 2 s
  const p = await pasos(page), estados = p.filter((x, i) => x.estado !== p[i - 1]?.estado).map((x) => x.estado);
  expect(estados).toEqual(["count", ...hechas.flatMap(() => ["looking", "success"]), "ready"]);
  expect(p.filter((x, i) => x.letrero === "Watching you sign…" && p[i - 1].letrero !== x.letrero)).toHaveLength(5);
  for (const x of p.filter((x, i) => x.estado === "success" && p[i - 1].estado !== "success")) { const fin = p.find((y) => y.t > x.t && y.estado !== "success")!; expect(fin.t - x.t).toBeGreaterThan(1.8); expect(fin.t - x.t).toBeLessThan(2.6); }
});

test("cuánto espera la persona antes de hacer la seña no cambia el resultado", async ({ page }) => {
  await sinAvatar(page); await abrirSenas(page, { ruta: `/practice/words?sign=${idDe("night")}` }); await page.getByTestId("start").click();
  await buscando(page); await page.waitForTimeout(1000); await hacer(page, { sena: "night" }); await en(page, "success"); await expect(page.getByTestId("session-last")).toHaveText("night: right");
});

test("la mano abierta empieza y sigue, pero durante la seña no se escucha: puede ser parte de ella", async ({ page }) => {
  await sinAvatar(page); await abrirSenas(page); await grabar(page);
  await expect(page.getByTestId("how-it-works")).toBeVisible();
  await hacer(page, "abierta"); await en(page, "count");
  // sigue abierta al aparecer la palabra: se pide bajarla, y no se toma por una seña
  await expect(letrero(page)).toHaveText("Lower your hands, then sign", { timeout: 10_000 }); await expect(page.getByTestId("how-it-works")).toHaveCount(0);
  await hacer(page, "reposo"); await buscando(page);
  await hacer(page, "abierta"); await page.waitForTimeout(2200); expect((await pasos(page)).map((x) => x.estado)).not.toContain("paused"); await expect(avance(page)).toHaveText("1 of 5");      // más que los 1,5 s que pausan en las letras
  expect(await toques(page)).toEqual([]);
  await page.getByTestId("pause").click(); await en(page, "paused"); const w = (await palabra(page).textContent())!;
  await page.waitForTimeout(1500); await en(page, "paused");                                                    // la que venía abierta de la seña tampoco la reanuda
  await hacer(page, "reposo"); await page.waitForTimeout(700); await hacer(page, "abierta"); await en(page, "count"); await hacer(page, "reposo"); await buscando(page);
  await expect(palabra(page)).toHaveText(w); await expect(avance(page)).toHaveText("1 of 5"); await expect(page.getByTestId("session-last")).toHaveCount(0);
});

test("la mano que quedó abierta al terminar la última palabra no empieza otra sesión", async ({ page }) => {
  await sinAvatar(page); await abrirSenas(page); await page.getByTestId("start").click();
  await turno(page, "1 of 5"); await expect(avance(page)).toHaveText("2 of 5", { timeout: 15_000 });
  await buscando(page); await hacer(page, "abierta"); await page.waitForTimeout(500); await page.getByTestId("pause").click(); await en(page, "paused"); await page.waitForTimeout(2000); await en(page, "paused");
  await page.getByTestId("end").click(); await expect(page.getByTestId("session-score")).toHaveText("1 of 1 words signed"); await page.waitForTimeout(1500); await en(page, "ready");
  await hacer(page, "reposo"); await page.waitForTimeout(700); await hacer(page, "abierta"); await en(page, "count");
});

test("las falladas vuelven una vez al final; el resumen dice por qué y dónde verlas, y se puede avisar de un problema", async ({ page }) => {
  await sinAvatar(page, { logAttempts: true }); await abrirSenas(page, { ruta: "/practice/words?sign=ASLLEX:A_01_027" });
  await page.getByTestId("start").click();
  await turno(page, "1 of 5", () => "milk"); await en(page, "miss"); await expect(letrero(page)).toHaveText("Not this time. Next one coming up");
  await expect(page.getByTestId("feedback")).toHaveAttribute("data-result", "se_parecio_a_otra"); await expect(page.getByTestId("feedback")).toContainText("milk"); await expect(page.getByTestId("report-problem")).toHaveCount(0);
  const muda = await turno(page, "2 of 5", () => null); await expect(page.getByTestId("session-last")).toHaveText("book: missed");       // sin hacer nada, a los 8 s
  await en(page, "miss"); await expect(page.getByTestId("feedback")).toContainText("We didn't catch a sign");
  for (let i = 3; i <= 5; i++) await turno(page, `${i} of 5`);
  expect(await turno(page, "Second try: 1 of 2")).toBe("book"); expect(await turno(page, "Second try: 2 of 2", () => null)).toBe(muda);
  await expect(page.getByTestId("session-score")).toHaveText("4 of 5 words signed", { timeout: 20_000 });
  await expect(page.getByTestId("session-signed").locator("li").filter({ hasText: "2nd try" })).toHaveText(/^book/);
  await expect(page.getByTestId("session-missed").locator("li")).toHaveText([new RegExp(`^${muda}.*We didn't catch a sign`)]);
  await expect(page.getByTestId("session-missed").getByRole("link")).toHaveAttribute("href", new RegExp(`/look-up\\?q=${muda}`));
  await page.getByTestId("report-problem").click(); await expect(page.getByLabel("Which word?").locator("option")).toHaveCount(7);
  const guardados = await page.evaluate(() => new Promise<{ target_label: string; result: string }[]>((ok) => { const o = indexedDB.open("signseal-log", 1); o.onsuccess = () => { const r = o.result.transaction("attempts").objectStore("attempts").getAll(); r.onsuccess = () => ok(r.result); }; }));
  expect(guardados.map((g) => g.result).sort()).toEqual(["correcto", "correcto", "correcto", "correcto", "se_parecio_a_otra", "sin_evidencia", "sin_evidencia"]);
});

test("sin la cara a la vista lo dice antes y durante, y la seña no cuenta (D1)", async ({ page }) => {
  await sinAvatar(page); await abrirSenas(page, { ruta: "/practice/words?sign=ASLLEX:A_01_027" });
  await hacer(page, "sin cara"); await en(page, "nohand"); await expect(letrero(page)).toHaveText("Keep your face in view");
  await hacer(page, "nadie"); await expect(letrero(page)).toHaveText("Keep your face in view");
  await page.getByTestId("start").click(); await expect(letrero(page)).toHaveText("Get ready…"); await expect(avance(page)).toHaveText("1 of 5"); await en(page, "nohand");
  await expect(letrero(page)).toHaveText("Keep your face in view");
  await hacer(page, "reposo"); await buscando(page);
});

test("la barra espaciadora y la pestaña oculta pausan; la palabra cortada empieza de nuevo, sin contar como fallo", async ({ page }) => {
  await sinAvatar(page); await abrirSenas(page); const ocultar = (si: boolean) => page.evaluate((si) => { Object.defineProperty(document, "hidden", { configurable: true, value: si }); document.dispatchEvent(new Event("visibilitychange")); }, si);
  await page.keyboard.press("Space"); await en(page, "count"); await buscando(page); const w = (await palabra(page).textContent())!;
  await hacer(page, { sena: w }); await expect(letrero(page)).toHaveText("Watching you sign…"); await page.keyboard.press("Space"); await en(page, "paused");       // en mitad de la seña
  await page.waitForTimeout(3000); await en(page, "paused"); await expect(page.getByTestId("session-last")).toHaveCount(0);
  await page.keyboard.press("Space"); await buscando(page); await expect(palabra(page)).toHaveText(w);
  await ocultar(true); await page.waitForTimeout(9000); await ocultar(false); await en(page, "paused"); await expect(page.getByText("Paused because you left this tab.")).toBeVisible();
  await page.getByTestId("start").click(); await turno(page, "1 of 5"); await expect(avance(page)).toHaveText("2 of 5", { timeout: 15_000 }); await expect(page.getByTestId("session-last")).toHaveText(`${w}: right`);
});

test("sin violaciones de accesibilidad en ningún estado", async ({ page }) => {
  await sinAvatar(page); await abrirSenas(page); expect(await violaciones(page), "listo").toEqual([]);
  await page.getByTestId("start").click(); await turno(page, "1 of 5"); await en(page, "success"); expect(await violaciones(page), "acierto").toEqual([]);
  await turno(page, "2 of 5", (w) => SENAS.find((x) => x !== w)!); await en(page, "miss"); expect(await violaciones(page), "fallo").toEqual([]);
  await page.getByTestId("pause").click(); expect(await violaciones(page), "pausa").toEqual([]);
  await page.getByTestId("end").click(); await expect(page.getByTestId("session-score")).toHaveText("1 of 2 words signed"); expect(await violaciones(page), "resumen").toEqual([]);
});

for (const guiada of [false, true]) test(`con una cámara vertical pide una laptop y apaga la cámara (D3)${guiada ? ", también en la prueba guiada" : ""}`, async ({ page }) => {
  await sinAvatar(page);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement("canvas"), g = c.getContext("2d")!; c.width = 540; c.height = 960; setInterval(() => { g.fillStyle = "#888"; g.fillRect(0, 0, 540, 960); }, 33);
      const s = c.captureStream(30), p = s.getVideoTracks()[0]; p.getSettings = () => ({ width: 540, height: 960 }); (window as unknown as { __pista: MediaStreamTrack }).__pista = p; return s;
    };
  });
  if (guiada) await hastaSenas(page); else await page.goto("/practice/words");
  const bajar = page.getByTestId("words-download"), pide = page.getByTestId("laptop-only");
  await expect(bajar.or(pide).first()).toBeVisible(); if (await bajar.isVisible()) await bajar.getByRole("button").click();
  await expect(pide).toBeVisible({ timeout: 120_000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __pista: MediaStreamTrack }).__pista.readyState), { timeout: 10_000 }).toBe("ended");
  await expect(pide).toBeVisible();
});

/** prueba guiada, hasta el paso de las señas */
async function hastaSenas(page: Page) {
  await page.goto("/test-drive");
  await page.getByTestId("td-consent-log").check(); await page.getByTestId("td-start").click();
  for (const s of ["camera", "letters", "speed", "spell", "text"]) { await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", s); await page.getByTestId(s === "text" ? "td-next" : "td-skip").click(); }
  await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", "words");
}

test("la prueba guiada sigue de a una seña, con Next y Try again", async ({ page }) => {
  await sinAvatar(page); await hastaSenas(page);
  const bajar = page.getByTestId("words-download"), empezar = page.getByTestId("start"); await expect(bajar.or(empezar).first()).toBeVisible(); if (await bajar.isVisible()) await bajar.getByRole("button").click();
  await expect(empezar).toBeEnabled({ timeout: 120_000 }); await page.waitForFunction(() => !!window.__signsealBody); await hacer(page, "reposo");
  const w = (await palabra(page).textContent())!; await empezar.click(); await page.waitForTimeout(500); await hacer(page, { sena: w });
  await expect(page.getByTestId("feedback")).toBeVisible({ timeout: 20_000 }); await page.waitForTimeout(3000); await expect(palabra(page)).toHaveText(w);      // no avanza sola
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible(); await page.getByTestId("next").click(); await expect(palabra(page)).not.toHaveText(w); await expect(page.getByTestId("pause")).toBeVisible();
});
