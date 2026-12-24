import { readFileSync } from "node:fs";
import path from "node:path";
import { conVista, expect, hayActivos, sinVideos, test } from "./avatars";
import { diff, seek } from "./pixels";

/**
 * I4 — clips limpios: una letra (deletreo, biblioteca de manos) y una palabra (asl-signs, limpiada) se reproducen con
 * Woman y Man (data-clip="clean"), mueven el lienzo y llegan a la pose (no se quedan en el reposo).
 * I8 — lo que ve la persona en esta máquina: con los videos de referencia, la misma palabra sale del clip de video, que
 * reemplaza al limpio (H5). Todo lo que nadie ha revisado lo dice, y es un aviso distinto del de baja fidelidad.
 */
test.use({
  reducedMotion: "no-preference",
  launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] },
});

for (const view of ["woman", "man"] as const) {
  for (const { q, key, clip, video } of [
    { q: "A", key: "letter_A", clip: "clean", video: false },
    { q: "hello", key: "sign_ASLLEX:D_02_055", clip: "clean", video: false },
    { q: "hello", key: "sign_LP:hello", clip: "draft", video: true },
  ]) {
    test(`${view}: "${q}" se reproduce (${video ? "clip de video" : "clip limpio"})`, async ({ page, request }) => {
      if (video) test.skip(!/json/.test((await request.get("/avatars/private/lifeprint/index.json")).headers()["content-type"] ?? ""), "sin videos de referencia en esta máquina");
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await conVista(page, view);
      if (!video) await sinVideos(page);
      await page.goto(`/look-up?q=${q}`);
      const player = page.getByTestId("sign-player");
      await expect(player).toHaveAttribute("data-avatar", "ready");
      await expect(player).toHaveAttribute("data-clip", clip);
      await expect(player).toHaveAttribute("data-clip-key", key);
      const canvas = player.locator("canvas");
      await canvas.scrollIntoViewIfNeeded();
      // pausa; reposo (inicio) frente a la mitad del clip: la pose de la seña se ve distinta del reposo
      await page.getByTestId("play").click();
      await expect(player).toHaveAttribute("data-playing", "0");
      await seek(page, 0); await page.waitForTimeout(500); const a = await canvas.screenshot();
      const max = Number(await page.getByRole("slider", { name: "Position" }).getAttribute("max"));
      await seek(page, Math.round(max / 2)); await page.waitForTimeout(500); const b = await canvas.screenshot();
      const d = await diff(page, a, b);
      console.log(`[avatar_clips] ${view} ${q} ${key} reposo→mitad ${d.toFixed(4)} (frames ${max + 1})`);
      expect(d, "la seña se separa del reposo").toBeGreaterThan(0.01);
      expect(errors).toEqual([]);
    });
  }
}

/** Avisos de fidelidad (H5): "sin revisar" y "baja fidelidad" no son lo mismo, y una ROJA nunca aparece sin aviso. */
test("sin medir → \"Not reviewed yet\"; medida y mala → \"Low accuracy\"", async ({ page }) => {
  await conVista(page, "woman");
  await sinVideos(page);                                    // las plantillas del diccionario: DOG falla la ida y vuelta (avatarFlags.json); TREE no
  await page.goto("/look-up?q=tree");
  const player = page.getByTestId("sign-player");
  await expect(player).toHaveAttribute("data-fidelity", "unreviewed");
  await expect(page.getByTestId("fidelity-unreviewed")).toHaveText("Not reviewed yet");
  await expect(page.getByTestId("fidelity-low")).toHaveCount(0);
  await page.goto("/look-up?q=dog");
  await expect(player).toHaveAttribute("data-fidelity", "low");
  await expect(page.getByTestId("fidelity-low")).toContainText("Low accuracy");
  await expect(page.getByTestId("fidelity-unreviewed")).toHaveCount(0);
  // en una frase, la lista de las afectadas no depende de qué seña se esté viendo
  await page.goto("/look-up?q=tree%20dog");
  await expect(page.getByTestId("fidelity-low-list")).toContainText("dog");
  await expect(page.getByTestId("fidelity-low-list")).not.toContainText("tree");
});

test("una ROJA de FIDELIDAD.md avisa: letra, palabra de video y palabra deletreada", async ({ page, request }) => {
  // se cambia el módulo de datos, que en el build va incluido en el paquete: solo se puede contra el servidor de desarrollo
  const mod = await request.get("/src/lib/fidelity.json?import");
  test.skip(!/javascript/.test(mod.headers()["content-type"] ?? ""), "solo contra el servidor de desarrollo");
  await page.route(/\/src\/lib\/fidelity\.json/, (r) => r.fulfill({ contentType: "text/javascript", headers: { "Cross-Origin-Resource-Policy": "same-origin" },
    body: `export default ${JSON.stringify({ letters: { B: "ROJA" }, letters_i8: { B: "ROJA" }, signs: { "LP:zzroja": "ROJA" } })}` }));
  const senas = ["zzroja", "zzotra"].map((glosa) => ({ glosa, n: 30, fps: 30, file: `lhts/${glosa}.f16`, aspect: 16 / 9, sign_id: null, titulo: "", video_id: "", variantes: [glosa] }));
  await page.route("**/avatars/private/lifeprint/index.json", (r) => r.fulfill({ json: { senas: [] } }));
  await page.route("**/avatars/private/lhts/index.json", (r) => r.fulfill({ json: { senas } }));
  await page.route("**/avatars/private/lhts/*.f16", (r) => r.fulfill({ body: Buffer.from(new Uint16Array(30 * 132 * 4).fill(0x3800).buffer), contentType: "application/octet-stream" }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await conVista(page, "woman");
  await page.goto("/words?w=LP:zzroja");
  await expect(page.getByTestId("fidelity-low")).toBeVisible();
  await expect(page.getByTestId("fidelity-low-list")).toContainText("zzroja");
  await page.goto("/words?w=LP:zzotra");
  await expect(page.getByTestId("fidelity-unreviewed")).toBeVisible();
  await expect(page.getByTestId("fidelity-low")).toHaveCount(0);
  await page.goto("/look-up?q=zzotra%20bob");               // zzotra, B, O, B
  await expect(page.getByTestId("fidelity-low-list")).toContainText("Low accuracy: B.");
  await page.goto("/spelling");
  await expect(page.getByTestId("fidelity-low-list")).toContainText("Low accuracy: B.");
  await page.getByTestId("letter-B").click();
  await expect(page.getByTestId("fidelity-low")).toBeVisible();
});

/** I8: el manifiesto local elige las letras nuevas; sin él vuelven las de antes, con su aviso (T07) */
test("private/i8/activos.json cambia la T y su aviso; sin el archivo, todo vuelve atrás", async ({ page, request }) => {
  const m = await request.get("/avatars/private/i8/activos.json"), activas = /json/.test(m.headers()["content-type"] ?? "") ? ((await m.json()) as { letras?: Record<string, string> }).letras ?? {} : {};
  test.skip(!activas.T, "esta máquina no tiene la T nueva activada");
  const tabla = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../src/lib/fidelity.json"), "utf8")) as { letters: Record<string, string>; letters_i8: Record<string, string> };
  const aviso = (e: string) => (e === "ROJA" ? "low" : e === "AMARILLA" ? "unreviewed" : "reviewed");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await conVista(page, "woman");
  const player = page.getByTestId("sign-player");
  const pedidos: string[] = []; page.on("request", (r) => { if (r.url().includes("/private/i8/")) pedidos.push(new URL(r.url()).pathname); });
  await page.goto("/spelling"); await page.getByTestId("letter-T").click();
  await expect(player).toHaveAttribute("data-fidelity", aviso(tabla.letters_i8.T));
  expect(pedidos).toContain(`/avatars/private/i8/${activas.T}`);
  await page.route("**/avatars/private/i8/activos.json", (r) => r.fulfill({ status: 404, body: "" }));
  pedidos.length = 0;
  await page.goto("/spelling"); await page.getByTestId("letter-T").click();
  await expect(player).toHaveAttribute("data-fidelity", aviso(tabla.letters.T));
  expect(pedidos).not.toContain(`/avatars/private/i8/${activas.T}`);
});

test("sin los GLB privados se muestran los públicos", async ({ page, request, avatars }) => {
  test.skip(avatars === "legacy" || !(await hayActivos(request)), "ya se están probando los públicos");
  test.info().annotations.push({ type: "glb-ajeno", description: "es lo que se prueba" });
  await page.route(/\/models\/avatar_asl_.*\.glb$/, (r) => r.fulfill({ status: 404, body: "" }));
  await conVista(page, "man");
  const glb = page.waitForResponse((r) => r.request().method() === "GET" && r.url().endsWith("/avatars/man_comic.glb"));
  await page.goto("/look-up?q=hello");
  expect((await glb).status()).toBe(200);
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready");
});
