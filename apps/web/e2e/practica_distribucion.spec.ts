import type { Page } from "@playwright/test";
import { conVista, expect, test } from "./avatars";
import { abrirSenas, hacer } from "./cuerpo";
import { abrirConManos, poner, sinAvatar } from "./manos";

/**
 * Distribución de las pantallas de práctica (M05, §6.4): se miden las posiciones en los cuatro tamaños de M01. Nada se tapa ni se desborda, y en una
 * laptop de 1366×768 la cámara, la letra y la referencia con sus controles caben sin desplazar la página.
 */
const TAMANOS = [[1440, 900, "side"], [1366, 768, "side"], [820, 1180, "stack"], [390, 844, "fold"]] as const;
const RUTAS = ["/practice/letters?letter=W", "/practice/speed", "/practice/spell", "/practice/words?sign=ASLLEX:A_01_027"] as const;
interface Caja { x: number; y: number; r: number; b: number }

test.describe.configure({ mode: "parallel" });          // con --workers=3 van varias a la vez; con uno, en orden
async function abrir(page: Page, ruta: string) {
  await page.goto(ruta);
  if (ruta.includes("/words")) {
    const bajar = page.getByTestId("words-download"), barra = page.getByTestId("session-bar");
    await expect(bajar.or(barra).first()).toBeVisible();
    if (await bajar.isVisible()) await bajar.getByRole("button").click();
  }
  await expect(page.getByTestId("start")).toBeEnabled({ timeout: 120_000 });
  if (!ruta.includes("/words")) await expect(page.getByTestId("state-frame")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}
const listo = (page: Page) => expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 90_000 });

/** lo que está mal en la pantalla: páginas más anchas que la ventana, textos cortados, botones tapados y piezas que se pisan */
const defectos = (page: Page) => page.evaluate(() => {
  const mal: string[] = [], W = document.documentElement.clientWidth, H = innerHeight, y0 = scrollY;
  const caja = (e: Element) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom }; };
  const id = (x: string) => document.querySelector(`[data-testid="${x}"]`);
  if (document.documentElement.scrollWidth > W) mal.push(`la página mide ${document.documentElement.scrollWidth} px de ancho`);
  // piezas que no pueden pisarse
  // en Word practice el borde rodea la cámara entera (M09): el letrero y la palabra van por dentro de él, sin tocar su trazo de 10 px
  const video = document.querySelector("video")!, m0 = id("state-frame")?.getBoundingClientRect(), v0 = video.getBoundingClientRect(), entero = !!m0 && m0.width > v0.width - 2, grupos: [string, Element | null][][] = [
    [["cámara", video], ["barra", id("session-bar")], ["referencia", id("sign-player")], ["mostrar", id("show-me-how")]],
    [["letrero", id("stage-state")], ["letra", (id("target-letter") ?? id("target-word") ?? id("countdown"))?.parentElement ?? null], ["recuadro", entero ? null : id("state-frame")], ["pulso", id("beat")]],
    [...(id("session-bar")?.querySelectorAll("button, [data-testid=session-progress], [data-testid=session-last], [data-testid=session-note]") ?? [])].map((e) => [e.textContent!, e] as [string, Element]),
  ];
  for (const g of grupos) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
    if (!g[i][1] || !g[j][1]) continue;
    const a = caja(g[i][1]!), b = caja(g[j][1]!), dx = Math.min(a.r, b.r) - Math.max(a.x, b.x), dy = Math.min(a.b, b.b) - Math.max(a.y, b.y);
    if (dx > 1 && dy > 1) mal.push(`${g[i][0]} y ${g[j][0]} se pisan ${dx.toFixed(0)}×${dy.toFixed(0)} px`);
  }
  // lo que va dentro de la cámara está entero dentro de ella
  const v = caja(video);
  for (const [n, e] of grupos[1]) if (e && entero) { const c = caja(e); if (c.x < v.x + 10 || c.y < v.y + 10 || c.r > v.r - 10 || c.b > v.b - 10) mal.push(`${n} pisa el borde`); }
  for (const [n, e] of grupos[1]) if (e) { const c = caja(e); if (c.x < v.x - 1 || c.y < v.y - 1 || c.r > v.r + 1 || c.b > v.b + 1) mal.push(`${n} se sale de la cámara`); }
  // cada control se puede tocar en su centro y su texto cabe
  for (const e of document.querySelectorAll<HTMLElement>("[data-testid=practice-layout] :is(button, select, a, input)")) {
    if (!e.checkVisibility({ visibilityProperty: true })) continue;      // M06: el avatar espera, invisible, detrás de "How it works"
    e.scrollIntoView({ block: "center" });
    const c = caja(e), top = document.elementFromPoint((c.x + c.r) / 2, (c.y + c.b) / 2), quien = `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") ?? e.textContent ?? "").slice(0, 30)}"`;
    // un botón deshabilitado no recibe el toque: lo recibe lo que tiene detrás
    if (!(e as HTMLButtonElement).disabled && (!top || !(e.contains(top) || top.contains(e) && top.tagName === "LABEL"))) mal.push(`${quien} está tapado por ${top?.tagName} "${top?.textContent?.slice(0, 20)}"`);
    if (c.x < 0 || c.r > W + 0.5) mal.push(`${quien} se sale de la pantalla`);
    if (["BUTTON", "SELECT"].includes(e.tagName) && e.scrollWidth > e.clientWidth + 1) mal.push(`${quien}: no cabe el texto`);
    if (e.tagName === "BUTTON" && (c.b - c.y < 43.5 || c.r - c.x < 40)) mal.push(`${quien} mide ${(c.r - c.x).toFixed(0)}×${(c.b - c.y).toFixed(0)}`);
  }
  scrollTo(0, y0);
  return H ? mal : ["sin ventana"];
});
/** tras cambiar el tamaño de la ventana, el recuadro y el modo se recalculan un cuadro después */
const asentado = (page: Page, nombre: string) => expect.poll(() => defectos(page), { message: nombre, timeout: 5000 }).toEqual([]);
/** entero en la ventana, sin desplazar */
async function aLaVista(page: Page, selector: string, nombre: string) {
  expect(await page.evaluate(() => scrollY), "sin desplazar").toBe(0);
  const xs = await page.locator(selector).evaluateAll((es) => es.map((e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom }; })) as Caja[], v = page.viewportSize()!;
  expect(xs.length, nombre).toBeGreaterThan(0);
  for (const c of xs) { expect(c.y, nombre).toBeGreaterThanOrEqual(0); expect(c.b, `${nombre}: termina en ${c.b.toFixed(0)}`).toBeLessThanOrEqual(v.height); expect(c.r, nombre).toBeLessThanOrEqual(v.width); }
}

for (const [width, height, modo] of TAMANOS) for (const ruta of RUTAS) {
  test(`${width}×${height} ${ruta.split("?")[0]}: nada se tapa ni se desborda`, async ({ page }) => {
    await conVista(page, "woman");
    await page.setViewportSize({ width, height });
    await abrir(page, ruta);
    await expect(page.getByTestId("practice-layout")).toHaveAttribute("data-mode", modo);
    // sin desplazar, en todos los tamaños: la cámara con lo que hay que hacer, y el botón para empezar
    await aLaVista(page, "video", "cámara"); await aLaVista(page, "[data-testid=start]", "botón de empezar");
    // M07: en Letter speed la letra no se adelanta: hay que empezar para verla
    const alEmpezar = ruta.endsWith("/speed");
    if (alEmpezar) { expect(await defectos(page)).toEqual([]); await page.evaluate(() => scrollTo(0, 0)); await page.getByTestId("start").click(); await expect(page.getByTestId("target-letter")).toBeVisible({ timeout: 15_000 }); }
    await aLaVista(page, "[data-testid=target-letter], [data-testid=target-word]", "letra");
    if (modo === "fold") {
      await expect(page.getByTestId("sign-player")).toHaveCount(0);            // plegada no se dibuja
      expect(await defectos(page)).toEqual([]);
      await page.getByTestId("show-me-how").click();
      await expect(page.getByTestId("show-me-how")).toHaveAttribute("aria-expanded", "true");
    }
    await listo(page);
    expect(await defectos(page)).toEqual([]);
    if (modo === "side") {
      await aLaVista(page, "[data-testid=sign-player] canvas", "referencia"); await aLaVista(page, "[data-testid=session-bar]", "barra");
      await aLaVista(page, "[data-testid=hand-camera], [data-testid=play], [data-testid=speed], [data-testid=more-controls]", "controles de la referencia");
    }
    // en marcha: aparecen "Pause" o "Stop" y los avisos
    await page.evaluate(() => scrollTo(0, 0));
    if (!alEmpezar) await page.getByTestId("start").click();
    await expect(page.getByTestId("start")).toHaveCount(0);
    expect(await defectos(page)).toEqual([]);
    await page.getByTestId("more-controls").click();
    expect(await defectos(page)).toEqual([]);
  });
}

test("con el resultado de un intento, los botones siguen junto a la cámara", async ({ page }) => {
  await conVista(page, "woman");
  await page.setViewportSize({ width: 1366, height: 768 });
  await abrir(page, "/practice/letters?letter=F");
  await page.getByTestId("start").click();
  await expect(page.getByTestId("feedback")).toBeVisible({ timeout: 30_000 });
  await page.getByTestId("pause").click();                                   // M06: ya no hay "Next"; en pausa, el motivo se queda
  await aLaVista(page, "[data-testid=start], [data-testid=end]", "seguir y terminar"); await aLaVista(page, "[data-testid=feedback]", "devolución");
  for (const [w, h] of [[1366, 768], [390, 844]]) { await page.setViewportSize({ width: w, height: h }); await asentado(page, `${w}×${h}`); }
});

for (const [width, height] of TAMANOS) test(`sesión de letras en ${width}×${height}: ni antes de empezar, ni en la cuenta, ni en el resumen se tapa o se desborda nada`, async ({ page }) => {
  await conVista(page, "woman"); await page.setViewportSize({ width, height });
  await abrirConManos(page, "/practice/letters"); await page.evaluate(() => document.fonts.ready);
  await expect(page.getByTestId("how-it-works")).toBeVisible(); await asentado(page, "antes de empezar");
  if (width >= 1024) await aLaVista(page, "[data-testid=how-it-works]", "cómo funciona");
  await page.getByTestId("start").click(); await expect(page.getByTestId("countdown")).toBeVisible(); expect(await defectos(page)).toEqual([]);
  await expect(page.getByTestId("target-letter")).toBeVisible({ timeout: 15_000 });
  await poner(page, await page.getByTestId("target-letter").textContent()); await expect(page.getByTestId("session-progress")).toHaveText("2 of 10");
  const barra = async () => Math.round((await page.getByTestId("session-bar").boundingBox())!.height), alto = await barra();
  await poner(page, null); await expect(page.getByTestId("feedback")).toBeVisible({ timeout: 20_000 });       // una bien y una mal
  await expect(page.getByTestId("session-last")).toContainText("missed"); expect(await barra(), "la barra no crece cuando se falla: la página no salta").toBe(alto);
  await asentado(page, "fallo"); await page.getByTestId("pause").click(); await asentado(page, "en pausa");
  await page.getByTestId("end").click(); await expect(page.getByTestId("session-score")).toHaveText("1 of 2 letters signed"); await asentado(page, "resumen"); expect(await barra(), "la barra del resumen, en una fila").toBe(alto);
  await page.evaluate(() => scrollTo(0, 0)); await aLaVista(page, "video", "cámara"); await aLaVista(page, "[data-testid=start]", "otra sesión"); if (width >= 768) await aLaVista(page, "[data-testid=session-score]", "resultado");
});

for (const [width, height] of TAMANOS) test(`sesión de palabras en ${width}×${height}: el pulso no se mueve de sitio, la barra no cambia de alto y nada se tapa, ni con 10 letras`, async ({ page }) => {
  await conVista(page, "woman"); await page.setViewportSize({ width, height });
  await abrirConManos(page, "/practice/spell"); await page.evaluate(() => document.fonts.ready);
  const elegir = async (w: string) => { await page.getByTestId("spell-custom").fill(w); await page.getByTestId("spell-use").click(); await expect(page.getByTestId("target-letter")).toHaveText(w); };
  const barra = async () => Math.round((await page.getByTestId("session-bar").boundingBox())!.height), item = (k: string) => expect(page.getByTestId("target-letter")).toHaveAttribute("data-item", k, { timeout: 15_000 });
  // su lugar en la cámara, sin contar cuánto crece
  const pulso = () => page.evaluate(() => { const e = document.querySelector<HTMLElement>("[data-testid=beat]")!; return [e.offsetLeft + e.parentElement!.offsetLeft, e.offsetTop + e.parentElement!.offsetTop]; });
  const terminar = async (alto?: number) => { await page.getByTestId("pause").click(); await asentado(page, "en pausa"); if (alto) expect(await barra(), "ni en pausa").toBe(alto); await page.getByTestId("end").click(); };
  const altos: number[] = []; for (const w of ["CAT", "COFFEE", "TEACHERS", "BACKGROUND"]) { await elegir(w); expect(await defectos(page)).toEqual([]); altos.push(await barra()); }
  expect(new Set(altos).size, `la barra mide lo mismo con cualquier palabra: ${altos}`).toBe(1);
  await page.evaluate(() => scrollTo(0, 0)); await page.getByTestId("start").click(); await expect(page.getByTestId("beat")).toBeVisible(); const alto = altos[0]; expect(await barra(), "ni al empezar").toBe(alto); expect(await defectos(page)).toEqual([]);
  await item("0-0"); await page.getByTestId("skip").click(); await item("0-1"); expect(await barra(), "la barra no cambia al empezar").toBe(alto); expect(await defectos(page)).toEqual([]); await terminar(alto);
  await page.getByLabel("Slow").check(); await page.getByTestId("start").click(); await expect(page.getByTestId("beat")).toBeVisible(); const donde = await pulso(); expect(await defectos(page)).toEqual([]);
  await item("0-1"); expect(await pulso(), "el pulso está en el mismo sitio en la cuenta y en las letras").toEqual(donde); expect(await defectos(page)).toEqual([]); await terminar(alto);
  await elegir("HI"); await page.getByLabel("Fast").check(); await page.getByTestId("start").click(); await expect(page.getByTestId("camera-stage")).toHaveAttribute("data-state", "miss", { timeout: 15_000 }); expect(await defectos(page)).toEqual([]);
  await terminar(); await expect(page.getByTestId("session-score")).toHaveText("0 of 1 words complete"); await asentado(page, "resumen");
  await page.evaluate(() => scrollTo(0, 0)); await aLaVista(page, "video", "cámara"); await aLaVista(page, "[data-testid=start]", "otra sesión");
});

for (const [width, height] of TAMANOS) test(`sesión de señas en ${width}×${height}: la barra no cambia de alto y nada se tapa o se desborda, de la primera palabra al resumen`, async ({ page }) => {
  await conVista(page, "woman"); await page.setViewportSize({ width, height });
  await abrirSenas(page, { senas: ["policeman", "grandmother", "toothbrush", "grandfather", "night"] }); await page.evaluate(() => document.fonts.ready);      // las más largas
  const barra = async () => Math.round((await page.getByTestId("session-bar").boundingBox())!.height), estado = (s: string, timeout = 20_000) => expect(page.getByTestId("camera-stage")).toHaveAttribute("data-state", s, { timeout });
  await expect(page.getByTestId("how-it-works")).toBeVisible(); await asentado(page, "antes de empezar"); const alto = await barra();
  await page.getByTestId("start").click(); await estado("count"); expect(await defectos(page)).toEqual([]); expect(await barra(), "la barra no crece al empezar").toBe(alto);
  await estado("looking"); expect(await defectos(page)).toEqual([]); await hacer(page, { sena: (await page.getByTestId("target-word").textContent())! }); await estado("success"); await asentado(page, "acierto"); expect(await barra(), "ni con un acierto").toBe(alto);
  await expect(page.getByTestId("session-progress")).toHaveText("2 of 5"); await hacer(page, "sin cara"); await estado("nohand"); await asentado(page, "sin cara"); await hacer(page, "reposo");
  await estado("miss"); await asentado(page, "fallo"); expect(await barra(), "ni con un fallo").toBe(alto);
  await page.getByTestId("pause").click(); await asentado(page, "en pausa"); await page.getByTestId("end").click(); await expect(page.getByTestId("session-score")).toHaveText("1 of 2 words signed"); await asentado(page, "resumen");
  await page.evaluate(() => scrollTo(0, 0)); await aLaVista(page, "video", "cámara"); await aLaVista(page, "[data-testid=start]", "otra sesión"); if (width >= 768) await aLaVista(page, "[data-testid=session-score]", "resultado");
});

test("al cambiar de letra, la página no salta: el lugar del avatar conserva su alto (M07)", async ({ page }) => {
  await conVista(page, "woman"); await page.setViewportSize({ width: 820, height: 1180 });
  await abrirConManos(page, "/practice/speed"); await listo(page);
  await page.getByTestId("start").click(); await expect(page.getByTestId("target-letter")).toBeVisible({ timeout: 15_000 }); await listo(page);
  await page.evaluate(() => {
    const V = window as unknown as { __altos: number[] }, e = document.querySelector("[data-testid=sign-player] [role=img]")!; V.__altos = [e.clientHeight];
    new MutationObserver(() => { V.__altos.push(e.clientHeight); }).observe(e, { childList: true });
  });
  await expect(page.getByTestId("session-progress")).toHaveText("2 of 5", { timeout: 30_000 });                  // sin mano, a los 7 s sigue otra
  const altos = () => page.evaluate(() => (window as unknown as { __altos: number[] }).__altos);
  await expect.poll(async () => (await altos()).length, { message: "el lienzo se rehízo" }).toBeGreaterThan(2);
  expect(Math.min(...await altos())).toBe((await altos())[0]);
});

test("una palabra propia de 10 letras cabe sin pisar el recuadro ni salirse de la barra", async ({ page }) => {
  await conVista(page, "woman");
  await page.setViewportSize({ width: 1366, height: 768 });
  await abrir(page, "/practice/spell");
  await page.getByTestId("spell-custom").fill("BACKGROUND"); await page.getByTestId("spell-use").click();
  await expect(page.getByTestId("target-letter")).toHaveText("BACKGROUND");
  for (const [w, h] of TAMANOS) { await page.setViewportSize({ width: w, height: h }); await asentado(page, `${w}×${h}`); }
});

for (const [width, height] of TAMANOS) test(`cámara vertical en ${width}×${height}: escenario 3:4, entero a la vista y sin pisarse (H19)`, async ({ page }) => {
  await conVista(page, "woman");
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement("canvas"), g = c.getContext("2d")!; c.width = 540; c.height = 960;
      setInterval(() => { g.fillStyle = "#888"; g.fillRect(0, 0, 540, 960); }, 33);
      return c.captureStream(30);
    };
  });
  await page.setViewportSize({ width, height });
  await abrir(page, "/practice/letters?letter=W");
  await expect.poll(async () => { const b = (await page.locator("video").boundingBox())!; return b.width / b.height; }).toBeCloseTo(0.75, 2);
  await aLaVista(page, "video", "cámara"); await aLaVista(page, "[data-testid=start]", "botón de empezar");
  expect(await defectos(page)).toEqual([]);
});

test("los controles plegados existen y solo se pliegan en la práctica", async ({ page }) => {
  await conVista(page, "woman");
  await page.setViewportSize({ width: 1366, height: 768 });
  await abrir(page, "/practice/letters?letter=F"); await listo(page);
  const plegados = ["view-select", "prev-frame", "next-sign", "loop", "step-mode", "mirror", "hand-follow", "hand-zoom-in"];
  for (const x of ["play", "speed", "hand-view-front", "hand-view-side", "hand-view-palm", "hand-view-back", "hand-view-top"]) await expect(page.getByTestId(x), x).toBeVisible();
  for (const x of plegados) await expect(page.getByTestId(x), x).toBeHidden();
  await page.getByTestId("more-controls").focus(); await page.keyboard.press("Enter");
  for (const x of plegados) await expect(page.getByTestId(x), x).toBeVisible();
  await page.getByTestId("view-select").selectOption("man"); await expect(page.getByTestId("sign-player")).toHaveAttribute("data-view", "man");
  for (const r of ["/spelling", "/look-up?q=thank%20you"]) {
    await page.goto(r); await listo(page);
    await expect(page.getByTestId("more-controls")).toHaveCount(0);
    for (const x of ["play", "speed", "view-select", "loop", "step-mode"]) await expect(page.getByTestId(x), `${r} ${x}`).toBeVisible();
  }
});

test("pausa: en letras sigue la misma letra y no cuenta como fallo; en velocidad se conserva la ronda", async ({ page }) => {
  await conVista(page, "woman");
  await abrir(page, "/practice/letters?letter=F");
  await page.getByTestId("start").click(); await expect(page.getByTestId("stage-state")).toHaveText("Show your hand in the box", { timeout: 15_000 }); await page.getByTestId("pause").click();
  await expect(page.getByTestId("start")).toHaveText("Resume"); await page.waitForTimeout(7500);              // más que el límite de 7 s
  await expect(page.getByTestId("feedback")).toHaveCount(0); await expect(page.getByTestId("target-letter")).toHaveText("F"); await expect(page.getByTestId("session-progress")).toHaveText("1 of 10");
  await page.getByTestId("start").click(); await expect(page.getByTestId("feedback")).toBeVisible({ timeout: 30_000 });
  await abrir(page, "/practice/speed");
  // M07: Letter speed es la misma sesión; el avance dice en qué letra va
  await page.getByTestId("start").click(); await expect(page.getByTestId("session-progress")).toHaveText("2 of 5", { timeout: 40_000 });
  await page.getByTestId("pause").click(); await page.getByTestId("start").click();
  await expect(page.getByTestId("pause")).toBeVisible();
  expect(await page.getByTestId("session-progress").textContent(), "en el acto: una ronda reiniciada volvería a 2 de 5 sola").toBe("2 of 5");
});

for (const [width, height] of TAMANOS) for (const [mano, mirrorView] of [["left", true], ["left", false], ["right", false], ["right", true]] as const)
  test(`${width}×${height}, mano ${mano === "left" ? "izquierda" : "derecha"} ${mirrorView ? "con" : "sin"} espejo: la letra queda del lado contrario al recuadro (P-ML-08)`, async ({ page }) => {
    await sinAvatar(page, { dominantHand: mano, mirrorView }); await page.setViewportSize({ width, height });
    for (const ruta of ["/practice/letters?letter=W", "/practice/spell"]) {
      await abrirConManos(page, ruta); await page.evaluate(() => document.fonts.ready); if (ruta.endsWith("spell")) { await page.getByTestId("spell-custom").fill("BACKGROUND"); await page.getByTestId("spell-use").click(); }
      await asentado(page, `${ruta}, antes`); await page.evaluate(() => scrollTo(0, 0));
      const x = async (id: string) => { const b = (await page.getByTestId(id).boundingBox())!; return b.x + b.width / 2; }, medio = await x("camera-stage");
      expect(await x("state-frame") < medio, "el recuadro, del lado de la mano").toBe((mano === "left") === mirrorView); expect(await x("target-letter") < medio).toBe((mano === "left") !== mirrorView);
      await page.getByTestId("start").click(); await expect(page.getByTestId("countdown").or(page.getByTestId("beat")).first()).toBeVisible(); expect(await defectos(page)).toEqual([]);
    }
  });

test("Word practice no muestra las pestañas de Spelling; las demás prácticas, sí (P-ML-54)", async ({ page }) => {
  await sinAvatar(page); await abrirSenas(page); await expect(page.getByTestId("spelling-tabs")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Word practice");
  for (const r of ["letters", "speed", "spell"]) { await page.goto(`/practice/${r}`); await expect(page.getByTestId("spelling-tabs").locator("[aria-current=page]")).toHaveCount(1); }
});
