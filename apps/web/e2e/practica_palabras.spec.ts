import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, quieta, test } from "./avatars";
import { abrirConManos, grabar, pasos, poner, sinAvatar, toques } from "./manos";
import { vigilar } from "./net";

/**
 * Practice words (M08): sesiones de 5 palabras, a tu paso o con metrónomo. Las manos son sintéticas (`e2e/manos.ts`); el motor, M1, la sesión, la rejilla de
 * pulsos y Web Audio son los de verdad, salvo donde una prueba dice que simula el reloj o el sonido.
 */
test.describe.configure({ mode: "parallel" });
const id = (page: Page, t: string) => page.getByTestId(t), letra = (page: Page) => id(page, "target-letter"), casillas = (page: Page) => id(page, "spell-letters");
const en = (page: Page, estado: string, timeout = 15_000) => expect(id(page, "camera-stage")).toHaveAttribute("data-state", estado, { timeout });
const estados = (page: Page) => casillas(page).locator("li").evaluateAll((xs) => xs.map((x) => (x as HTMLElement).dataset.state));
const elegir = async (page: Page, w: string) => { await id(page, "spell-custom").fill(w); await id(page, "spell-use").click(); await expect(casillas(page)).toHaveAttribute("aria-label", w); };
const ocultar = (page: Page, si: boolean) => page.evaluate((si) => { Object.defineProperty(document, "hidden", { configurable: true, value: si }); document.dispatchEvent(new Event("visibilitychange")); }, si);
/** hace las letras de la palabra `n` (desde 0), de la `desde` en adelante; las repetidas, soltándolas antes */
async function deletrear(page: Page, n: number, w: string, desde = 0, hasta = w.length) {
  for (let k = desde; k < hasta; k++) {
    await expect(letra(page)).toHaveAttribute("data-item", `${n}-${k}`, { timeout: 15_000 });
    if (k > desde && w[k] === w[k - 1]) { await poner(page, null); await page.waitForTimeout(350); }
    await poner(page, w[k]);
  }
}

test("5 palabras sin un solo clic: empieza con la mano abierta, cada una sigue a la anterior y al final está el resumen", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/spell"); await grabar(page);
  await poner(page, "5"); await en(page, "count"); await poner(page, null); const hechas: string[] = [];
  for (let n = 0; n < 5; n++) {
    await expect(id(page, "session-last")).toHaveText(`Word ${n + 1} of 5`, { timeout: 15_000 }); await expect(letra(page)).toHaveAttribute("data-item", `${n}-0`, { timeout: 15_000 });
    const w = (await casillas(page).getAttribute("aria-label"))!; hechas.push(w); await deletrear(page, n, w); await en(page, "success"); expect(await estados(page)).toEqual([...w].map(() => "ok")); await poner(page, null);
  }
  await expect(id(page, "session-score")).toHaveText("5 of 5 words complete"); await expect(id(page, "session-missed")).toHaveCount(0); expect(await toques(page)).toEqual([]); expect(new Set(hechas).size).toBe(5);
  expect(await id(page, "session-words").locator("ol").evaluateAll((xs) => xs.map((x) => x.getAttribute("aria-label")))).toEqual(hechas);
  // 2 s entre una palabra y otra, y sin metrónomo, una sola cuenta
  const p = await pasos(page), fin = p.filter((x, i) => x.estado === "success" && p[i - 1].estado !== "success"); expect(fin).toHaveLength(5); expect(new Set(p.filter((x) => x.estado === "count").map((x) => x.cuenta)).size).toBeLessThanOrEqual(1);
  for (const x of fin.slice(0, 4)) { const sigue = p.find((y) => y.t > x.t && y.estado !== "success")!; expect(sigue.t - x.t).toBeGreaterThan(1.8); expect(sigue.t - x.t).toBeLessThan(2.6); }
});

/** Web Audio de mentira, con el reloj de la página: anota a qué hora suena cada golpe */
const audioSimulado = () => {
  const V = window as unknown as { __sonidos: { t: number; hz: number }[]; AudioContext: unknown }; V.__sonidos = [];
  V.AudioContext = class {
    state = "suspended"; onstatechange = null; destination = {}; t0 = performance.now();
    get currentTime() { return (performance.now() - this.t0) / 1000; }
    getOutputTimestamp() { return { contextTime: this.currentTime, performanceTime: performance.now() }; }
    resume() { this.state = "running"; return Promise.resolve(); } close() { return Promise.resolve(); }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x: unknown) => x }; }
    createOscillator() { const t0 = this.t0; return { frequency: { value: 0 }, connect: (x: unknown) => x, stop() {}, disconnect() {}, start(at: number) { V.__sonidos.push({ t: t0 + at * 1000, hz: this.frequency.value }); } }; }
  };
};
for (const [ritmo, porMinuto] of [["Slow", 30], ["Medium", 60], ["Fast", 106]] as const) test(`reloj simulado, ${ritmo}: la letra, el pulso y el sonido cambian en el mismo instante`, async ({ page }) => {
  await page.clock.install(); await sinAvatar(page); await page.addInitScript(audioSimulado); await abrirConManos(page, "/practice/spell"); await elegir(page, "CAT");
  await page.getByLabel(ritmo).check(); await id(page, "sound").click(); await expect(id(page, "sound")).toHaveAttribute("data-sound", "on");
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
  // cada cambio de la pantalla, con la hora de la página: lo que se anota junto se pinta junto
  await page.evaluate(() => {
    const V = window as unknown as { __vistas: unknown[]; __sonidos: unknown[] }, q = (t: string) => document.querySelector(`[data-testid=${t}]`) as HTMLElement | null; V.__vistas = []; V.__sonidos.length = 0;
    new MutationObserver(() => { V.__vistas.push({ t: performance.now(), pulso: q("beat")?.dataset.beat ?? null, numero: q("beat")?.textContent, letra: q("target-letter")?.textContent, casilla: document.querySelector("[aria-current=step]")?.textContent?.[0] ?? null }); }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  await id(page, "start").click(); const T = 60_000 / porMinuto; await page.clock.runFor(200 + 6 * T + 400);
  const { vistas, sonidos } = await page.evaluate(() => { const V = window as unknown as { __vistas: { t: number; pulso: string | null; numero: string; letra: string; casilla: string | null }[]; __sonidos: { t: number; hz: number }[] }; return { vistas: V.__vistas, sonidos: V.__sonidos }; });
  expect(sonidos).toHaveLength(7);                                            // 3 de la cuenta, 3 letras y el que cierra la palabra
  const CUADRO = 1000 / 60 + 0.5, t0 = sonidos[0].t; sonidos.forEach((s, k) => { expect(Math.abs(s.t - t0 - k * T)).toBeLessThan(1); expect(s.hz).toBe(k < 3 ? 660 : 990); });
  for (let k = 0; k < 6; k++) {
    const v = vistas.find((x) => x.pulso === String(k))!, toca = t0 + k * T; expect(v.t - toca, `pulso ${k}`).toBeGreaterThan(-1); expect(v.t - toca, `pulso ${k}`).toBeLessThanOrEqual(CUADRO);
    expect([v.numero, v.letra, v.casilla], `pulso ${k}`).toEqual(k < 3 ? [String(3 - k), "CAT", null] : ["", "CAT"[k - 3], "CAT"[k - 3]]);
  }
  for (let i = 1; i < vistas.length; i++) if (vistas[i].casilla && vistas[i].casilla !== vistas[i - 1].casilla) expect(vistas[i].pulso).not.toBe(vistas[i - 1].pulso);
  await en(page, "miss"); await expect(id(page, "stage-state")).toHaveText("0 of 3 letters. Next word coming up");
});

test("con metrónomo: la letra acertada espera en verde, la que no sale queda marcada y se sigue; cada palabra tiene su cuenta", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/spell"); await elegir(page, "CAT"); await page.getByLabel("Medium").check(); await grabar(page);
  await id(page, "start").click(); await expect(id(page, "skip")).toHaveCount(0);
  await expect(letra(page)).toHaveAttribute("data-item", "0-0"); await poner(page, "C"); await en(page, "success", 1000); await expect(letra(page)).toHaveText("C");
  await expect(letra(page)).toHaveAttribute("data-item", "0-1"); await poner(page, "D"); await page.waitForTimeout(500); await poner(page, null);          // la baja antes de la T
  await en(page, "miss"); expect(await estados(page)).toEqual(["ok", "missed", "missed"]); await expect(id(page, "stage-state")).toHaveText("1 of 3 letters. Next word coming up"); await expect(casillas(page)).toContainText("Cright"); await expect(casillas(page)).toContainText("Amissed");
  await en(page, "count"); await expect(id(page, "session-last")).toHaveText("Word 2 of 5"); await expect(id(page, "beat")).toHaveText("2");
  await id(page, "pause").click(); await id(page, "end").click(); await expect(id(page, "session-score")).toHaveText("0 of 1 words complete");
  // el resumen dice qué letras fallaron, por qué y dónde verlas
  const filas = id(page, "session-missed").locator("li"); await expect(filas).toHaveCount(2); await expect(filas.nth(0)).toContainText("D"); await expect(filas.nth(1)).toContainText("We couldn't see your hand"); await expect(filas.nth(0).getByRole("link", { name: "See A" })).toHaveAttribute("href", /\/learn\/letters\/A/);
  const p = await pasos(page), verde = p.find((x) => x.estado === "success")!, cambia = p.find((x) => x.t > verde.t && x.letra === "A")!, empieza = p.find((x) => x.letra === "C")!; expect(cambia.t - empieza.t).toBeGreaterThan(0.85); expect(cambia.t - empieza.t).toBeLessThan(1.15);
});

test("sin metrónomo, BOOK no acepta las dos O con una sola pose: hay que soltarla", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/spell"); await elegir(page, "BOOK"); await id(page, "start").click(); await deletrear(page, 0, "BOOK", 0, 2);
  await expect(letra(page)).toHaveAttribute("data-item", "0-2"); await expect(id(page, "stage-state")).toHaveText("Same letter again: release and repeat");
  await page.waitForTimeout(4000); await expect(letra(page)).toHaveAttribute("data-item", "0-2"); expect(await estados(page)).toEqual(["ok", "ok", "open", "open"]);
  await poner(page, null); await expect(id(page, "stage-state")).toHaveText("Show your hand in the box"); await poner(page, "O"); await expect(letra(page)).toHaveAttribute("data-item", "0-3"); expect(await estados(page)).toEqual(["ok", "ok", "ok", "open"]);
  await poner(page, "K"); await en(page, "success");
});

test("con reducir movimiento, el pulso se ve como cambio de color; sin él, crece a 1,15 en el pulso", async ({ page }) => {
  const mirar = async (reducedMotion: "reduce" | "no-preference") => {
    await page.emulateMedia({ reducedMotion }); await abrirConManos(page, "/practice/spell"); await elegir(page, "MOTHER"); await page.getByLabel("Medium").check();
    await page.evaluate(() => {
      const V = window as unknown as { __pulsos: { k: string; fondo: string; dura: number; escala: number; mueve: string[] }[] }; V.__pulsos = []; let antes: string | undefined;
      const ver = () => {
        const e = document.querySelector<HTMLElement>("[data-testid=beat]");
        if (e && e.dataset.beat !== antes) { antes = e.dataset.beat!; const c = getComputedStyle(e), a = e.getAnimations(), marcos = a.flatMap((x) => (x.effect as KeyframeEffect).getKeyframes()); for (const x of a) { x.pause(); x.currentTime = 0; }
          V.__pulsos.push({ k: antes, fondo: c.backgroundColor, dura: parseFloat(c.animationDuration), escala: new DOMMatrix(c.transform === "none" ? undefined : c.transform).a, mueve: [...new Set(marcos.flatMap((m) => Object.keys(m).filter((k) => !["offset", "easing", "composite", "computedOffset"].includes(k))))] }); }
        requestAnimationFrame(ver);
      }; ver();
    });
    await id(page, "start").click(); await expect(letra(page)).toHaveAttribute("data-item", "0-4"); return page.evaluate(() => (window as unknown as { __pulsos: { k: string; fondo: string; dura: number; escala: number; mueve: string[] }[] }).__pulsos);
  };
  await sinAvatar(page); const quieto = await mirar("reduce"), normal = await mirar("no-preference");
  for (const p of [quieto, normal]) { expect(p.length).toBeGreaterThanOrEqual(7); for (let i = 1; i < p.length; i++) expect(p[i].fondo, `pulso ${p[i].k}`).not.toBe(p[i - 1].fondo); }
  for (const x of quieto) expect(x.dura).toBeLessThan(0.001);                 // el cambio es instantáneo: no hay nada que se mueva
  for (const x of normal) { expect(x.escala).toBeCloseTo(1.15, 3); expect(x.dura).toBeGreaterThan(0.05); expect(x.mueve).toEqual(["transform"]); }
});

test("la pausa vuelve con la misma cuenta y a la misma letra: con la mano, con la barra espaciadora y al ocultar la pestaña", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/spell"); await elegir(page, "FRIEND"); await page.getByLabel("Slow").check(); await id(page, "start").click();
  await deletrear(page, 0, "FRIEND", 0, 1); await expect(letra(page)).toHaveAttribute("data-item", "0-1"); await poner(page, "5"); await en(page, "paused"); await expect(letra(page)).toHaveText("FRIEND"); expect(await estados(page)).toEqual(["ok", "open", "open", "open", "open", "open"]);
  await poner(page, null); await page.waitForTimeout(700); await poner(page, "5"); await en(page, "count"); await expect(id(page, "beat")).toHaveText("3"); await poner(page, null);
  await expect(letra(page)).toHaveAttribute("data-item", "0-1"); await poner(page, "R"); await en(page, "success"); await page.keyboard.press("Space"); await en(page, "paused");
  await page.waitForTimeout(2500); await en(page, "paused"); await poner(page, null); await page.keyboard.press("Space"); await en(page, "count"); await expect(letra(page)).toHaveAttribute("data-item", "0-1");
  await ocultar(page, true); await en(page, "paused"); await ocultar(page, false); await expect(page.getByText("Paused because you left this tab.")).toBeVisible(); await en(page, "paused");
  await id(page, "start").click(); await en(page, "count"); await deletrear(page, 0, "FRIEND", 1); await en(page, "success"); expect(await estados(page)).toEqual([..."FRIEND"].map(() => "ok"));
});

test("el sonido está apagado hasta que se pide, suena de verdad y se puede apagar en marcha", async ({ page }) => {
  await page.addInitScript(() => {
    const V = window as unknown as { __golpes: number; __volumen: () => number }, start = OscillatorNode.prototype.start, conectar = AudioNode.prototype.connect; V.__golpes = 0; V.__volumen = () => 0;
    OscillatorNode.prototype.start = function (...a) { V.__golpes++; return start.apply(this, a); };
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
      if (a[0] instanceof AudioDestinationNode && !(this instanceof AnalyserNode)) { const n = this.context.createAnalyser(); n.fftSize = 32768; (conectar as (x: AudioNode) => AudioNode).call(this, n); const antes = V.__volumen; V.__volumen = () => { const x = new Float32Array(n.fftSize); n.getFloatTimeDomainData(x); return Math.max(antes(), ...x.map(Math.abs)); }; }
      return (conectar as (...x: unknown[]) => AudioNode).apply(this, a);
    } as typeof conectar;
  });
  const golpes = () => page.evaluate(() => (window as unknown as { __golpes: number }).__golpes);
  await sinAvatar(page); await abrirConManos(page, "/practice/spell"); await expect(id(page, "sound")).toHaveCount(0); await elegir(page, "MOTHER"); await page.getByLabel("Fast").check();
  await expect(id(page, "sound")).toHaveAttribute("aria-pressed", "false"); await id(page, "start").click(); await expect(letra(page)).toHaveAttribute("data-item", "0-0"); expect(await golpes()).toBe(0);
  await id(page, "sound").click(); await expect(id(page, "sound")).toHaveAttribute("data-sound", "on"); await expect.poll(() => page.evaluate(() => (window as unknown as { __volumen: () => number }).__volumen())).toBeGreaterThan(0.05);
  await expect(letra(page)).toHaveAttribute("data-item", "0-3"); const n = await golpes(); expect(n).toBeGreaterThanOrEqual(3); await id(page, "sound").click(); await expect(id(page, "sound")).toHaveAttribute("aria-pressed", "false");
  const m = await golpes(); await en(page, "miss"); expect(await golpes()).toBe(m); await expect(id(page, "sound-blocked")).toHaveCount(0);
});

test("si el navegador bloquea el sonido, lo dice y el metrónomo sigue", async ({ page }) => {
  await page.addInitScript(() => { AudioContext.prototype.resume = () => new Promise(() => {}); Object.defineProperty(AudioContext.prototype, "state", { get: () => "suspended" }); });
  await sinAvatar(page); await abrirConManos(page, "/practice/spell"); await elegir(page, "CAT"); await page.getByLabel("Fast").check(); await id(page, "sound").click();
  await expect(id(page, "sound-blocked")).toHaveText(/Your browser is blocking the sound/); await poner(page, "C"); await id(page, "start").click(); await expect(letra(page)).toHaveAttribute("data-item", "0-2"); await en(page, "miss"); expect((await estados(page))[0]).toBe("ok");
});

test("saltar una letra, la palabra propia primero en cada sesión y los tiempos en My progress; nada sale por la red", async ({ page, baseURL }) => {
  await sinAvatar(page); const red = await vigilar(page.context(), page, baseURL!); await abrirConManos(page, "/practice/spell");
  for (const mala of ["A", "JAZZ", "pizza"]) { await id(page, "spell-custom").fill(mala); await expect(id(page, "spell-use")).toBeDisabled(); }
  await elegir(page, "wave".toUpperCase()); await id(page, "start").click(); await expect(id(page, "skip")).toBeDisabled(); await deletrear(page, 0, "WAVE", 0, 2); await expect(letra(page)).toHaveAttribute("data-item", "0-2"); await poner(page, null);
  await id(page, "skip").click(); await expect(letra(page)).toHaveAttribute("data-item", "0-3"); await poner(page, "E"); await en(page, "miss"); await expect(id(page, "stage-state")).toHaveText("3 of 4 letters. Next word coming up");
  await expect(letra(page)).toHaveAttribute("data-item", "1-0"); expect(await casillas(page).getAttribute("aria-label")).not.toBe("WAVE"); await id(page, "pause").click(); await id(page, "end").click();
  await expect(id(page, "session-score")).toHaveText("0 of 1 words complete"); await expect(id(page, "session-missed").locator("li")).toHaveCount(1); await id(page, "start").click(); await expect(casillas(page)).toHaveAttribute("aria-label", "WAVE");
  await page.goto("/progress"); await id(page, "times-spell").click(); const filas = id(page, "times-table").locator("tbody tr"); await expect(filas).toHaveCount(4);
  const fila = (L: string) => filas.filter({ has: page.getByRole("rowheader", { name: L, exact: true }) }); await expect(fila("V")).toContainText("0% 0/1"); await expect(fila("A")).toContainText(/\d\.\d+ s/); await expect(fila("W")).not.toContainText(/\d\.\d+ s/);   // la primera incluye leer la palabra: sin tiempo
  expect(red.fugas).toEqual([]);
});

test("prueba guiada: una palabra a la vez, la que se elija, y avisa al terminar cada una", async ({ page }) => {
  await sinAvatar(page); await page.goto("/test-drive"); await id(page, "td-consent-log").check(); await id(page, "td-start").click();
  for (const s of ["camera", "letters", "speed"]) { await expect(id(page, "td-step")).toHaveAttribute("data-step", s); await id(page, "td-skip").click(); }
  await expect(id(page, "td-step")).toHaveAttribute("data-step", "spell"); await expect(id(page, "state-frame")).toBeVisible({ timeout: 90_000 }); await page.waitForFunction(() => !!window.__signsealHands); await poner(page, null);
  await expect(letra(page)).toHaveText("CAT"); await expect(id(page, "session-last")).toHaveCount(0); await expect(id(page, "sign-player")).toHaveCount(0); await expect(id(page, "show-me-how")).toHaveCount(0);
  await id(page, "start").click(); await deletrear(page, 0, "CAT"); await expect(id(page, "td-spell-count")).toHaveText("1 of 2 words done (remember to type one word yourself).");
  await en(page, "ready"); await expect(id(page, "session-score")).toHaveText("3 of 3 letters right"); await expect(id(page, "session-summary")).toHaveCount(0); expect(await estados(page)).toEqual(["ok", "ok", "ok"]); await page.waitForTimeout(2500); await en(page, "ready");   // no sigue sola con otra
  await poner(page, null); await elegir(page, "HI"); expect(await estados(page)).toEqual(["open", "open"]); await id(page, "start").click(); await deletrear(page, 0, "HI"); await expect(id(page, "td-spell-count")).toHaveText("2 of 2 words done.");
});

test("accesible antes, en la cuenta, en la letra, en pausa y en el resumen; con metrónomo un lector de pantalla no lee cada letra", async ({ page }) => {
  await sinAvatar(page); await abrirConManos(page, "/practice/spell"); await elegir(page, "CAT"); await page.getByLabel("Slow").check();
  // desde arriba: con la página desplazada, el encabezado fijo tapa a medias algún botón y axe lo cuenta como pequeño
  const axe = async (donde: string) => expect((await page.evaluate(() => scrollTo(0, 0)), await quieta(page), await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`), donde).toEqual([]);
  await axe("antes"); await id(page, "start").click(); await en(page, "count"); await axe("cuenta"); await expect(letra(page)).toHaveAttribute("data-item", "0-0"); await expect(letra(page)).toHaveAttribute("aria-live", "off"); await poner(page, "C"); await en(page, "success"); await axe("letra");
  await expect(letra(page)).toHaveAttribute("data-item", "0-1"); await poner(page, null); await en(page, "miss"); await id(page, "pause").click(); await axe("pausa"); await id(page, "end").click(); await expect(id(page, "session-summary")).toBeVisible(); await axe("resumen");
});
