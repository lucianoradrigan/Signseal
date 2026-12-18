import { expect, test, type Page } from "@playwright/test";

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

/** fracción de píxeles (zona central) que difieren del fondo, y fracción que cambia entre dos capturas */
async function stats(page: Page, a: Buffer, b?: Buffer) {
  return page.evaluate(async ([a64, b64]) => {
    const load = async (s: string) => { const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
      const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext("2d")!; g.drawImage(bm, 0, 0); return g.getImageData(0, 0, bm.width, bm.height); };
    const A = await load(a64), B = b64 ? await load(b64) : null, { width: W, height: H } = A;
    const x0 = Math.floor(W * 0.2), x1 = Math.floor(W * 0.8), y0 = Math.floor(H * 0.15), y1 = Math.floor(H * 0.95);
    const bg = [0, 1, 2].map((k) => A.data[(2 * W + 2) * 4 + k]);           // esquina superior izquierda = fondo
    let fg = 0, ch = 0, n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * W + x) * 4; n++;
      if (Math.abs(A.data[i] - bg[0]) + Math.abs(A.data[i + 1] - bg[1]) + Math.abs(A.data[i + 2] - bg[2]) > 60) fg++;
      if (B && Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 30) ch++;
    }
    return { fg: fg / n, changed: ch / n };
  }, [a.toString("base64"), b?.toString("base64") ?? ""] as const);
}

for (const view of ["woman", "man"] as const) {
  test(`avatar ${view}: se descarga, se ve y se mueve`, async ({ page }) => {
    const errors: string[] = [], bad: string[] = [];
    // contra https://localhost el Chromium de la prueba no confía en la CA local: el registro del SW falla solo aquí
    page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Failed to load resource") && !/SSL certificate error/.test(m.text())) errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("/api/")) bad.push(`${r.status()} ${r.url()}`); });
    const glb = page.waitForResponse((r) => new RegExp(`/avatars/${view}(_comic)?\\.glb$`).test(r.url()));
    await page.addInitScript((v) => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: v, onboarded: true }, version: 0 })), view);
    // SIGNSEAL_E2E_LEGACY=1: solo para el diagnóstico contra el build de I3 (sin ejemplo ni data-avatar)
    const legacy = process.env.SIGNSEAL_E2E_LEGACY === "1";
    await page.goto(legacy ? "/look-up?q=hello" : "/look-up");             // sin texto: seña de ejemplo
    if (!legacy) await expect(page.getByTestId("lookup-example")).toBeVisible();
    expect((await glb).status()).toBe(200);
    const player = page.getByTestId("sign-player");
    if (legacy) await page.waitForTimeout(5000);
    else {
      await expect(player).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });   // descargado y decodificado
      await expect(player).toHaveAttribute("data-playing", "1");
    }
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
    if (!legacy) await expect(player).toHaveAttribute("data-playing", "0");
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

test("si el GLB no carga: mensaje claro, Retry y sin cambiar de figura", async ({ page }) => {
  let fail = true;
  await page.route(/\/avatars\/woman(_comic)?\.glb$/, (r) => (fail ? r.fulfill({ status: 404, body: "" }) : r.continue()));
  await page.addInitScript(() => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: "woman", onboarded: true }, version: 0 })));
  await page.goto("/look-up");
  const player = page.getByTestId("sign-player");
  await expect(page.getByTestId("avatar-error")).toContainText("The 3D signer couldn't load.");
  await expect(player).toHaveAttribute("data-avatar", "error");
  await expect(player).toHaveAttribute("data-view", "woman");          // no cae en silencio a otra figura
  await expect(page.getByTestId("avatar-error").getByRole("link", { name: "Check status" })).toHaveAttribute("href", "/status");
  fail = false;
  await page.getByTestId("avatar-retry").click();
  await expect(player).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
  await expect(page.getByTestId("avatar-error")).toHaveCount(0);
});

/** I6: visor ASL (?avatar=asl, /models/avatar_asl.glb). Con el GLB: ocupa > 25 % del lienzo y la cabeza queda en el
 * tercio superior. Sin el GLB (hasta I7): tarjeta con el mensaje y Retry, sin muñeco de reemplazo. */
async function cover(page: Page, a: Buffer) {
  return page.evaluate(async (a64) => {
    const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${a64}`)).blob());
    const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext("2d")!; g.drawImage(bm, 0, 0);
    const { data: D, width: W, height: H } = g.getImageData(0, 0, bm.width, bm.height);
    const bgAt = (x: number, y: number) => [0, 1, 2].map((k) => D[(y * W + x) * 4 + k]);
    const bgs = [bgAt(2, 2), bgAt(W - 3, 2), bgAt(2, H - 3), bgAt(W - 3, H - 3)];
    let fg = 0, top = H;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (bgs.every((b) => Math.abs(D[i] - b[0]) + Math.abs(D[i + 1] - b[1]) + Math.abs(D[i + 2] - b[2]) > 80)) { fg++; if (y < top) top = y; }   // > 80: el degradado del fondo no cuenta
    }
    return { fg: fg / (W * H), top: top / H };
  }, a.toString("base64"));
}
test("I6 ?avatar=asl: con avatar_asl.glb ocupa > 25 % y la cabeza queda arriba; sin él, mensaje y Retry", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  const h = await request.head("/models/avatar_asl.glb").catch(() => null);
  const has = !!h && h.ok() && !/text\/html/.test(h.headers()["content-type"] ?? "");
  await page.addInitScript(() => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: "man", onboarded: true }, version: 0 })));
  await page.goto("/look-up?avatar=asl");
  const player = page.getByTestId("sign-player");
  if (!has) {
    await expect(player).toHaveAttribute("data-avatar", "error", { timeout: 60_000 });
    await expect(page.getByTestId("avatar-error")).toContainText("not available yet");
    await expect(page.getByTestId("avatar-retry")).toBeVisible();
    const canvas = player.locator("canvas");
    await canvas.scrollIntoViewIfNeeded(); await page.waitForTimeout(500);
    await page.getByTestId("avatar-error").evaluate((e) => { (e as HTMLElement).style.visibility = "hidden"; });   // solo el lienzo
    expect((await cover(page, await canvas.screenshot())).fg, "sin muñeco de reemplazo").toBeLessThan(0.005);
    test.info().annotations.push({ type: "asl", description: "avatar_asl.glb todavía no existe (I7): se probó el estado de error" });
  } else {
    await expect(player).toHaveAttribute("data-avatar", "ready", { timeout: 90_000 });
    const canvas = player.locator("canvas");
    await canvas.scrollIntoViewIfNeeded(); await page.waitForTimeout(800);
    const c = await cover(page, await canvas.screenshot());
    expect(c.fg, "el avatar ocupa > 25 % del lienzo").toBeGreaterThan(0.25);
    expect(c.top, "la cabeza en el tercio superior").toBeLessThan(1 / 3);
  }
  expect(errors).toEqual([]);
});
