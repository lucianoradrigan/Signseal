import type { Page } from "@playwright/test";
import { conVista, expect, test } from "./avatars";
import { abrirConManos, poner, sinAvatar } from "./manos";

/**
 * Movimiento (M10, §6.5): lo que se anima es solo `transform` y `opacity`, y con "reducir movimiento" no queda nada en marcha. Se anota cada animación viva en
 * cada cuadro de la pantalla mientras se recorre la app, así que también cuentan las que duran un instante y las que lanza JavaScript.
 */
test.describe.configure({ mode: "parallel" });
interface Vista { nombre: string; props: string[]; ms: number }
const vigilar = (page: Page) => page.addInitScript(() => {
  const V = window as unknown as { __anim: Record<string, Vista> }; V.__anim = {};
  const mirar = () => {
    for (const a of document.getAnimations()) {
      const e = a.effect as KeyframeEffect | null; if (!e) continue;
      const props = [...new Set(e.getKeyframes().flatMap((k) => Object.keys(k)))].filter((k) => !["offset", "computedOffset", "easing", "composite"].includes(k)).sort();
      const nombre = (a as CSSAnimation).animationName ?? ((a as CSSTransition).transitionProperty ? `transition ${(a as CSSTransition).transitionProperty}` : "js"), ms = Number(e.getComputedTiming().endTime);
      V.__anim[`${nombre} ${props}`] = { nombre, props, ms: Math.max(ms, V.__anim[`${nombre} ${props}`]?.ms ?? 0) };
    }
    requestAnimationFrame(mirar);
  };
  mirar();
});
const vistas = (page: Page) => page.evaluate(() => Object.values((window as unknown as { __anim: Record<string, Vista> }).__anim));
const estado = (page: Page, s: string) => expect(page.getByTestId("camera-stage")).toHaveAttribute("data-state", s, { timeout: 20_000 });

/** una sesión con todo lo que se mueve: cuenta, letra, acierto, fallo, ajuste del recuadro, controles plegados y resumen */
async function sesion(page: Page) {
  await sinAvatar(page); await abrirConManos(page, "/practice/letters?letter=F");
  await page.getByTestId("start").click(); await expect(page.getByTestId("session-progress")).toHaveText("1 of 10"); await expect(page.getByTestId("target-letter")).toHaveText("F");
  await page.getByTestId("more-controls").click();
  await poner(page, "F"); await estado(page, "success"); await poner(page, null); await estado(page, "miss");
  await page.getByTestId("adjust-box").click(); await page.getByTestId("box-done").click(); await page.getByTestId("pause").or(page.getByTestId("start")).click();
  await page.getByTestId("end").or(page.getByTestId("pause")).first().click(); if (await page.getByTestId("end").count()) await page.getByTestId("end").click();
  await expect(page.getByTestId("session-summary")).toBeVisible(); await page.waitForTimeout(500);
}
async function metronomo(page: Page) {
  await sinAvatar(page); await abrirConManos(page, "/practice/spell");
  await page.getByLabel("Fast").check(); await page.getByTestId("start").click(); await estado(page, "count"); await expect(page.getByTestId("beat")).toBeVisible(); await page.waitForTimeout(2500);
}
/** cargar el avatar, cambiar la vista de la mano, y pasar de una página a otra */
async function avatar(page: Page) {
  await conVista(page, "woman"); await page.goto("/spelling");
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 90_000 });
  await page.getByTestId("hand-view-palm").click(); await page.waitForTimeout(400);
  await page.getByTestId("step-mode").check(); await page.getByRole("link", { name: "Progress", exact: true }).click(); await page.waitForTimeout(400);
}
const RECORRIDOS: [string, (p: Page) => Promise<void>, string[]][] = [
  ["una sesión de letras", sesion, ["letter-in", "success-pulse", "panel-in", "transition opacity", "transition transform"]],
  ["las palabras con metrónomo", metronomo, ["beat", "letter-in"]],
  ["el avatar y el cambio de página", avatar, ["shine", "wait-in", "js", "panel-in"]],
];
for (const [que, ir, deben] of RECORRIDOS) {
  test(`${que}: solo se animan transform y opacity`, async ({ page }) => {
    await vigilar(page); await ir(page);
    const v = await vistas(page), nombres = v.map((x) => x.nombre);
    for (const n of deben) expect(nombres, `no se vio ${n}: la prueba no estaría mirando`).toContain(n);
    expect(v.filter((x) => x.props.some((p) => p !== "transform" && p !== "opacity"))).toEqual([]);
  });
  test(`${que}, con "reducir movimiento": nada queda en marcha`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" }); await vigilar(page); await ir(page);
    expect((await vistas(page)).filter((x) => x.ms > 1)).toEqual([]);
    // con el metrónomo cada pulso crea una nueva, de 0,01 ms: lo que no puede pasar es que una siga viva después
    expect(await page.evaluate(async () => { const vivas = document.getAnimations(); await new Promise((r) => setTimeout(r, 200)); return vivas.filter((a) => a.playState === "running").length; })).toBe(0);
  });
}

test("ninguna regla ni transición de la app toca otra propiedad", async ({ page }) => {
  const mal: string[] = [];
  for (const r of ["/", "/welcome", "/spelling", "/spelling/words", "/words", "/numbers", "/numbers/count", "/numbers/guess", "/look-up", "/progress", "/settings", "/practice/letters", "/practice/spell", "/practice/words", "/numbers/practice", "/no-existe"]) {
    await page.goto(r); await expect(page.locator("h1").first()).toBeVisible();
    mal.push(...await page.evaluate((r) => {
      const ok = new Set(["transform", "opacity", "none"]), mal: string[] = [];
      const reglas = (l: CSSRuleList) => { for (const x of l) {
        if (x instanceof CSSKeyframesRule) for (const k of x.cssRules) for (const p of (k as CSSKeyframeRule).style) { if (!ok.has(p) && p !== "animation-timing-function") mal.push(`@keyframes ${x.name}: ${p}`); }
        else if ("cssRules" in x) reglas((x as CSSGroupingRule).cssRules);
      } };
      for (const h of document.styleSheets) reglas(h.cssRules);
      for (const e of document.querySelectorAll("*")) for (const pseudo of [null, "::before", "::after"]) {
        const c = getComputedStyle(e, pseudo), t = c.transitionDuration.split(", ").some((d) => parseFloat(d) > 0);
        if (t) for (const p of c.transitionProperty.split(", ")) if (!ok.has(p)) mal.push(`${r} ${e.tagName}: transition ${p}`);
        if (c.backdropFilter && c.backdropFilter !== "none") mal.push(`${r} ${e.tagName}: backdrop-filter`);
      }
      return mal;
    }, r));
  }
  expect([...new Set(mal)]).toEqual([]);
});

test("en la práctica, el avatar quieto no se redibuja, y vuelve a dibujarse al cambiar la vista", async ({ page }) => {
  await page.addInitScript(() => {
    const V = window as unknown as { __dibujos: number }, P = WebGL2RenderingContext.prototype, d = P.drawElements; V.__dibujos = 0;
    P.drawElements = function (...x) { V.__dibujos++; d.apply(this, x); };
  });
  const dibujos = () => page.evaluate(() => (window as unknown as { __dibujos: number }).__dibujos);
  await conVista(page, "woman"); await page.goto("/practice/letters?letter=F");
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 90_000 });
  expect(await dibujos()).toBeGreaterThan(0);
  const quieto = async () => { const a = await dibujos(); await page.waitForTimeout(1000); return (await dibujos()) - a; };
  await expect.poll(quieto, { timeout: 30_000 }).toBe(0);
  const antes = await dibujos(); await page.getByTestId("hand-view-side").click(); await expect.poll(dibujos).toBeGreaterThan(antes);
  await expect.poll(quieto, { timeout: 30_000 }).toBe(0);
});
