import { createHash } from "node:crypto";
import { conVista, expect, glbDe, hayActivos, test } from "./avatars";
import { aLaVista, cover, seek, stats } from "./pixels";

/**
 * I3.1 — la prueba que habría atrapado "no veo al avatar signar" (docs/diagnostico_i3_1.md).
 * SIN reduced motion (el reproductor arranca reproduciendo, como lo ve la persona) y con la GPU real si la hay.
 * Corre contra dev (por defecto) y contra producción (SIGNSEAL_E2E_BASE=https://localhost). Solo lee píxeles del
 * lienzo del avatar en memoria: no guarda capturas.
 */
test.use({
  reducedMotion: "no-preference",
  launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] },
});

for (const view of ["woman", "man"] as const) {
  test(`avatar ${view}: se descarga, se ve y se mueve`, async ({ page, request, avatars }) => {
    const errors: string[] = [], bad: string[] = [];
    // contra https://localhost el Chromium de la prueba no confía en la CA local: el registro del SW falla solo aquí
    page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource") && !/SSL certificate error/.test(m.text())) errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("/api/")) bad.push(`${r.status()} ${r.url()}`); });
    const ruta = await glbDe(request, avatars, view);
    const glb = page.waitForResponse((r) => r.request().method() === "GET" && new URL(r.url()).pathname === ruta);
    await conVista(page, view);
    await page.goto("/look-up");                                         // sin texto: seña de ejemplo
    await expect(page.getByTestId("lookup-example")).toBeVisible();
    const res = await glb;
    expect(res.status()).toBe(200);
    console.log(`[avatar_visible] ${avatars} ${view}: ${ruta} sha256 ${createHash("sha256").update(await res.body()).digest("hex")}`);
    const player = page.getByTestId("sign-player");
    await expect(player).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });   // descargado y decodificado
    await expect(player).toHaveAttribute("data-playing", "1");
    const canvas = player.locator("canvas");
    await canvas.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    // se mueve: dos lecturas a 0,5 s durante la reproducción
    const s1 = await canvas.screenshot(); await page.waitForTimeout(500); const s2 = await canvas.screenshot();
    const play = await stats(page, s1, s2);
    expect(play.fg, "el avatar ocupa la zona central").toBeGreaterThan(0.05);
    expect(play.changed, "el avatar cambia mientras reproduce").toBeGreaterThan(0.002);
    // en pausa: quieto
    await page.getByTestId("play").click();
    await expect(player).toHaveAttribute("data-playing", "0");
    await page.waitForTimeout(800);
    const p1 = await canvas.screenshot(); await page.waitForTimeout(500); const p2 = await canvas.screenshot();
    const paused = await stats(page, p1, p2);
    expect(paused.changed, "en pausa no cambia (≥ 50× menos que reproduciendo)").toBeLessThan(Math.min(0.003, play.changed / 50));
    expect(errors, "sin errores en la consola").toEqual([]);
    expect(bad, "sin respuestas de error (fuera de la API)").toEqual([]);
    test.info().annotations.push({ type: "pixels", description: JSON.stringify({ view, play, paused }) });
    console.log(`[avatar_visible] ${view} ${JSON.stringify({ play, paused })}`);
  });
}

test("si el GLB no carga: mensaje claro, Retry y sin cambiar de figura", async ({ page, request, avatars }) => {
  let fail = true;
  const ruta = await glbDe(request, avatars, "woman");
  // falla la descarga (GET); el archivo sigue en su sitio (HEAD), así que no se cambia a los avatares públicos
  await page.route((u) => u.pathname === ruta, (r) => (fail && r.request().method() === "GET" ? r.fulfill({ status: 404, body: "" }) : r.continue()));
  await conVista(page, "woman");
  await page.goto("/look-up");
  const player = page.getByTestId("sign-player");
  await expect(page.getByTestId("avatar-error")).toContainText("The 3D signer couldn't load.");
  await expect(player).toHaveAttribute("data-avatar", "error");
  await expect(player).toHaveAttribute("data-view", "woman");          // no cae en silencio a otra figura
  await expect(page.getByTestId("avatar-error").getByRole("link", { name: "Check status" })).toHaveAttribute("href", "/status");
  // sin muñeco de reemplazo: el lienzo queda vacío
  const canvas = player.locator("canvas");
  await aLaVista(canvas);
  expect((await cover(page, canvas)).fg, "sin muñeco de reemplazo").toBeLessThan(0.005);
  fail = false;
  await page.getByTestId("avatar-retry").click();
  await expect(player).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
  await expect(page.getByTestId("avatar-error")).toHaveCount(0);
});

/** Encuadre de los avatares activos (especificación camera_asl): 12 % de aire sobre el pelo y la cabeza en el tercio superior;
 * Man, además, ocupa > 25 % del lienzo, el criterio de I6 (D-I8-08). Siempre en el mismo cuadro: la mitad de la seña de ejemplo. */
for (const view of ["woman", "man"] as const) {
  test(`avatar activo ${view}: encuadre`, async ({ page, request, avatars }) => {
    test.skip(avatars === "legacy" || !(await hayActivos(request)), "el encuadre es el de los avatares nuevos");
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    await conVista(page, view);
    await page.goto("/look-up?avatar=asl");
    const player = page.getByTestId("sign-player");
    await expect(player).toHaveAttribute("data-avatar", "ready", { timeout: 90_000 });
    await page.getByTestId("play").click();
    await expect(player).toHaveAttribute("data-playing", "0");
    await seek(page, Math.round(Number(await page.getByRole("slider", { name: "Position" }).getAttribute("max")) / 2));
    const canvas = player.locator("canvas");
    await aLaVista(canvas); await page.waitForTimeout(800);
    const c = await cover(page, canvas);
    console.log(`[avatar_visible] encuadre ${view} ${JSON.stringify(c)}`);
    expect(c.top, "aire sobre el pelo: 12 % ± 2").toBeGreaterThan(0.1);
    expect(c.top, "aire sobre el pelo: 12 % ± 2").toBeLessThan(0.14);
    if (view === "man") expect(c.fg, "el avatar ocupa > 25 % del lienzo").toBeGreaterThan(0.25);
    expect(errors).toEqual([]);
  });
}
