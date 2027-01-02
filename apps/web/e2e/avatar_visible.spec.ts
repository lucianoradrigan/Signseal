import { createHash } from "node:crypto";
import type { Page } from "@playwright/test";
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

/** la app, parada a la mitad de la seña de ejemplo. `version`: lo que va tras la ruta para pedir unos avatares u otros */
async function aMedia(page: Page, version: string) {
  await page.goto(`/look-up${version}`); const player = page.getByTestId("sign-player");
  await expect(player).toHaveAttribute("data-avatar", "ready", { timeout: 90_000 });
  await page.getByTestId("play").click();
  await expect(player).toHaveAttribute("data-playing", "0");
  await seek(page, Math.round(Number(await page.getByRole("slider", { name: "Position" }).getAttribute("max")) / 2));
  const canvas = player.locator("canvas");
  await aLaVista(canvas); await page.waitForTimeout(800); return canvas;
}
/** Encuadre (especificación camera_asl): 12 % de aire sobre el pelo y la cabeza en el tercio superior. Man, además, ocupa más de un mínimo del lienzo (D-I8-08): 25 % con los
 * `_r2` y los de T16; 23 % con los `_r3` y los activos, `_r4b`, que ya no llevan mangas de tubo (D-I8-85). Siempre en el mismo cuadro: la mitad de la seña de ejemplo. */
const ENCUADRE = [["woman", "activo", "?avatar=asl", null], ["man", "activo", "?avatar=asl", 0.23], ["man", "_r3", "?realismo=3", 0.23], ["man", "_r2", "?realismo=2", 0.25], ["man", "de T16", "?realismo=0", 0.25]] as const;
for (const [view, cual, version, minimo] of ENCUADRE) {
  test(`avatar ${cual} ${view}: encuadre`, async ({ page, request, avatars }) => {
    test.skip(avatars === "legacy" || !(await hayActivos(request)), "el encuadre es el de los avatares nuevos");
    const errors: string[] = [], glb: string[] = []; page.on("request", (r) => { if (r.method() === "GET" && r.url().endsWith(".glb")) glb.push(r.url()); });
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    await conVista(page, view);
    const c = await cover(page, await aMedia(page, version));
    console.log(`[avatar_visible] encuadre ${view} ${cual} ${JSON.stringify(c)}`);
    expect(glb.at(-1)).toContain(cual === "activo" ? "_r4b.glb" : cual === "de T16" ? "_i8.glb" : `${cual}.glb`);
    expect(c.top, "aire sobre el pelo: 12 % ± 2").toBeGreaterThan(0.1);
    expect(c.top, "aire sobre el pelo: 12 % ± 2").toBeLessThan(0.14);
    if (minimo) expect(c.fg, `el avatar ocupa > ${minimo * 100} % del lienzo`).toBeGreaterThan(minimo);
    expect(errors).toEqual([]);
  });
}

/** D-I8-85: el encuadre de Man sin contar la ropa. Ancho entre las articulaciones de los hombros y alto de la cabeza (los puntos de la malla que solo mueve ella), en fracción del
 * lienzo, proyectados con la cámara que acaba de dibujar. `MAN_R2`: los de los `_r2` el 2027-01-01; fijos, para que mover la cámara de todos a la vez también se note */
const MAN_R2 = { hombros: 0.20503, cabeza: 0.35345 };
const medidas = (page: Page) => page.evaluate(() => {
  type V = { x: number; y: number; clone: () => V; applyMatrix4: (m: unknown) => V; project: (c: unknown) => V; setFromMatrixPosition: (m: unknown) => V };
  type O = { name: string; isBone?: boolean; isSkinnedMesh?: boolean; parent: O | null; matrixWorld: unknown; skeleton: { bones: O[] }; geometry: { getAttribute: (n: string) => { count: number; getComponent: (i: number, k: number) => number } }; getVertexPosition: (i: number, v: V) => V; traverse: (f: (o: O) => void) => void; updateMatrixWorld: (f: boolean) => void };
  const { camera, root } = (window as unknown as { __signsealView: { camera: { position: V }; root: O } }).__signsealView, B = new Map<string, O>(); root.updateMatrixWorld(true); root.traverse((o) => { if (o.isBone) B.set(o.name, o); });
  const hombro = (s: string) => camera.position.clone().setFromMatrixPosition(B.get(`${s}UpperArm`)!.matrixWorld).project(camera), a = hombro("left"), b = hombro("right"), suya = (o: O | null): boolean => !!o && (o.name === "head" || suya(o.parent));
  let y0 = 9, y1 = -9, n = 0;
  root.traverse((m) => { if (!m.isSkinnedMesh || /_(outline|zoom)$/.test(m.name)) return; const de = m.skeleton.bones.map(suya), si = m.geometry.getAttribute("skinIndex"), sw = m.geometry.getAttribute("skinWeight");
    for (let i = 0; i < si.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (de[si.getComponent(i, k)]) w += sw.getComponent(i, k); if (w < 0.99) continue; const { y } = m.getVertexPosition(i, camera.position.clone()).applyMatrix4(m.matrixWorld).project(camera); y0 = Math.min(y0, y); y1 = Math.max(y1, y); n++; } });
  return { hombros: Math.abs(a.x - b.x) / 2, cabeza: (y1 - y0) / 2, puntos: n };
});
for (const [cual, version] of [["_r3", "&realismo=3"], ["_r4b", ""]] as const) test(`avatar man ${cual}: hombros y cabeza, del mismo tamaño en pantalla que con los _r2`, async ({ page, request, avatars }) => {
  test.skip(avatars === "legacy" || !(await hayActivos(request)), "el encuadre es el de los avatares nuevos"); await conVista(page, "man"); const glb: string[] = []; page.on("request", (r) => { if (r.method() === "GET" && r.url().endsWith(".glb")) glb.push(r.url()); });
  await aMedia(page, "?debug=1&realismo=2"); const r2 = await medidas(page); expect(glb.at(-1)).toContain("hombre_r2.glb"); await page.evaluate(() => sessionStorage.clear()); await aMedia(page, `?debug=1${version}`); const r3 = await medidas(page); expect(glb.at(-1)).toContain(`hombre${cual}.glb`);
  console.log(`[avatar_visible] sin ropa: _r2 ${JSON.stringify(r2)} · ${cual} ${JSON.stringify(r3)}`); expect(r3.puntos).toBeGreaterThan(1000);
  for (const k of ["hombros", "cabeza"] as const) {
    expect.soft(Math.abs(r3[k] / r2[k] - 1), `${k}: ${cual} contra _r2, 1 %`).toBeLessThan(0.01);
    expect.soft(Math.abs(r3[k] / MAN_R2[k] - 1), `${k}: ${cual} contra lo medido en los _r2, 1 %`).toBeLessThan(0.01);
  }
});
