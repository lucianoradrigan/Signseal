import type { Page } from "@playwright/test";
import { conVista, expect, test } from "./avatars";

/**
 * Salir en cualquier momento del arranque apaga la cámara y suelta el Wake Lock (H12), y la ronda de 30 s no deja su reloj
 * corriendo (H13). Cada fase del arranque se detiene en una puerta, se sale de la pantalla y después se abre la puerta: así
 * la respuesta del navegador llega siempre tarde. La cámara es la sintética de Chromium.
 */
type Fase = "modelos" | "permiso" | "video" | "candado" | "lista";
interface Vigia { pistas: MediaStreamTrack[]; candados: { released: boolean }[]; pedidas: number; esperando: Record<string, (() => void)[]>; abierta: boolean; relojes: Set<number> }
type Ventana = Window & { __vigia: Vigia };

async function vigilar(page: Page, fase: Fase) {
  await conVista(page, "woman");
  await page.addInitScript((fase) => {
    const V: Vigia = { pistas: [], candados: [], pedidas: 0, esperando: {}, abierta: false, relojes: new Set() };
    (window as unknown as Ventana).__vigia = V;
    const puerta = (n: string) => (n !== fase || V.abierta ? Promise.resolve() : new Promise<void>((r) => { (V.esperando[n] ??= []).push(r); }));
    const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
    md.getUserMedia = async (c) => { V.pedidas++; await puerta("permiso"); const s = await gum(c); V.pistas.push(...s.getTracks()); return s; };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = async function () {
      if (this.srcObject) await puerta("video");
      // lo que responde el navegador cuando el video salió de la página antes de arrancar
      if (!this.isConnected) throw new DOMException("The play() request was interrupted because the media was removed from the document.", "AbortError");
      return play.call(this);
    };
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async () => {
      await puerta("candado");
      const l = { released: false, release: async () => { l.released = true; } }; V.candados.push(l); return l;
    } } });
    const poner = window.setTimeout.bind(window), quitar = window.clearTimeout.bind(window);
    window.setTimeout = ((f: TimerHandler, ms?: number, ...a: unknown[]) => { const id = poner(f, ms, ...a); if (ms === 30_000) V.relojes.add(id); return id; }) as typeof window.setTimeout;
    window.clearTimeout = ((id?: number) => { V.relojes.delete(id!); quitar(id); }) as typeof window.clearTimeout;
  }, fase);
}
const leer = (page: Page) => page.evaluate(() => { const V = (window as unknown as Ventana).__vigia; return { pedidas: V.pedidas, pistas: V.pistas.length, candados: V.candados.length,
  vivas: V.pistas.filter((t) => t.readyState === "live").length, sin_soltar: V.candados.filter((l) => !l.released).length, relojes: V.relojes.size, esperando: Object.keys(V.esperando) }; });
const salir = async (page: Page) => { await page.getByRole("link", { name: "Settings" }).first().click(); await expect(page.locator("h1")).toHaveText("Settings"); };

/** entra, espera a la fase, sale y comprueba que no quede nada encendido */
async function salirEn(page: Page, fase: Fase, entrar: () => Promise<void>) {
  await vigilar(page, fase);
  let soltar = () => {};
  if (fase === "modelos") {
    const espera = new Promise<void>((r) => { soltar = r; });
    await page.route(/\/artifacts\/.*\.task(\?|$)/, async (r) => { await espera; await r.continue().catch(() => {}); });
  }
  const pedido = fase === "modelos" ? page.waitForRequest(/\/artifacts\/.*\.task(\?|$)/, { timeout: 60_000 }) : null;
  await entrar();
  if (fase === "modelos") await pedido;
  else if (fase === "lista") await expect.poll(async () => (await leer(page)).sin_soltar, { timeout: 120_000 }).toBeGreaterThan(0);
  else await expect.poll(async () => (await leer(page)).esperando, { timeout: 120_000 }).toEqual([fase]);
  await salir(page);
  soltar();
  await page.evaluate(() => { const V = (window as unknown as Ventana).__vigia; V.abierta = true; for (const r of Object.values(V.esperando).flat()) r(); });
  // lo que estaba en camino ya llegó: solo entonces vale que no quede nada encendido
  if (fase !== "modelos") await expect.poll(async () => (await leer(page)).pistas, { timeout: 10_000 }).toBeGreaterThan(0);
  if (fase === "candado") await expect.poll(async () => (await leer(page)).candados, { timeout: 10_000 }).toBeGreaterThan(0);
  await page.waitForTimeout(fase === "modelos" ? 3000 : 500);
  const x = await leer(page);
  expect({ vivas: x.vivas, sin_soltar: x.sin_soltar }, JSON.stringify(x)).toEqual({ vivas: 0, sin_soltar: 0 });
  if (fase === "modelos") expect(x.pedidas).toBe(0);
}

for (const fase of ["modelos", "permiso", "video", "candado", "lista"] as const) {
  test(`Practice letters: salir en la fase "${fase}" no deja la cámara encendida`, async ({ page }) => {
    await salirEn(page, fase, async () => { await page.goto("/practice/letters?letter=B"); });
  });
  test(`prueba de cámara: salir en la fase "${fase}" no deja la cámara encendida`, async ({ page }) => {
    await salirEn(page, fase, async () => { await page.goto("/welcome"); await page.getByTestId("welcome-next").click(); });
  });
}

for (const fase of ["permiso", "video", "candado"] as const) {
  test(`/capture: salir en la fase "${fase}" no deja la cámara encendida`, async ({ page }) => {
    await salirEn(page, fase, async () => {
      await page.goto("/capture?plan=ci");
      await page.getByLabel("Capture key").fill("e2e-capture-key");
      await page.getByTestId("key-continue").click();
      for (const k of ["edad_adulta", "landmarks"]) await page.getByTestId(`consent-${k}`).check();
      await page.getByTestId("consent-continue").click();
      await page.getByTestId("pseudonym").fill("e2e-camara");
      await page.getByTestId("setup-continue").click();
    });
  });
}

test("prueba guiada: salir de la ronda de 30 s cancela su reloj", async ({ page }) => {
  await vigilar(page, "lista");
  await page.goto("/test-drive");
  await page.getByTestId("td-consent-log").check();
  await page.getByTestId("td-start").click();
  for (const s of ["camera", "letters"]) { await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", s); await page.getByTestId("td-skip").click(); }
  await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", "speed");
  const antes = (await leer(page)).relojes;
  await page.getByTestId("start").click({ timeout: 120_000 });
  await expect(page.getByText("Round of 30 s", { exact: false })).toBeVisible();
  expect((await leer(page)).relojes).toBe(antes + 1);
  await page.getByTestId("td-skip").click();
  await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", "spell");
  expect((await leer(page)).relojes).toBe(antes);
});
