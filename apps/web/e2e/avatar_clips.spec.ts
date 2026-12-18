import { expect, test, type Page } from "@playwright/test";

/**
 * I4 — clips limpios: una letra (deletreo, biblioteca de manos) y una palabra (asl-signs, limpiada) se reproducen con
 * Woman y Man (data-clip="clean"), mueven el lienzo y llegan a la pose (no se quedan en el reposo); una palabra sin clip
 * usa el solver en vivo con la etiqueta "Draft animation". Solo lee píxeles en memoria.
 */
test.use({
  reducedMotion: "no-preference",
  launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] },
});

async function diff(page: Page, a: Buffer, b: Buffer) {
  return page.evaluate(async ([a64, b64]) => {
    const load = async (s: string) => { const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
      const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext("2d")!; g.drawImage(bm, 0, 0); return g.getImageData(0, 0, bm.width, bm.height); };
    const A = await load(a64), B = await load(b64);
    let ch = 0;
    for (let i = 0; i < A.data.length; i += 4) if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 30) ch++;
    return ch / (A.data.length / 4);
  }, [a.toString("base64"), b.toString("base64")] as const);
}
const seek = (page: Page, v: number) => page.getByRole("slider", { name: "Position" }).evaluate((el, x) => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!; set.call(el, String(x)); el.dispatchEvent(new Event("input", { bubbles: true }));
}, v);

for (const view of ["woman", "man"] as const) {
  for (const [q, key] of [["A", "letter_A"], ["hello", "sign_ASLLEX:D_02_055"]] as const) {
    test(`${view}: clip limpio "${q}" se reproduce`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript((v) => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: v, onboarded: true }, version: 0 })), view);
      await page.goto(`/look-up?q=${q}`);
      const player = page.getByTestId("sign-player");
      await expect(player).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
      await expect(player).toHaveAttribute("data-clip", "clean");
      await expect(player).toHaveAttribute("data-clip-key", key);
      await expect(page.getByTestId("draft-badge")).toHaveCount(0);
      const canvas = player.locator("canvas");
      await canvas.scrollIntoViewIfNeeded();
      // pausa; reposo (inicio) frente a la mitad del clip: la pose de la seña se ve distinta del reposo
      await page.getByTestId("play").click();
      await expect(player).toHaveAttribute("data-playing", "0");
      await seek(page, 0); await page.waitForTimeout(500); const a = await canvas.screenshot();
      const max = Number(await page.getByRole("slider", { name: "Position" }).getAttribute("max"));
      await seek(page, Math.round(max / 2)); await page.waitForTimeout(500); const b = await canvas.screenshot();
      const d = await diff(page, a, b);
      console.log(`[avatar_clips] ${view} ${q} reposo→mitad ${d.toFixed(4)} (frames ${max + 1})`);
      expect(d, "la seña se separa del reposo").toBeGreaterThan(0.01);
      expect(errors).toEqual([]);
    });
  }
  test(`${view}: palabra sin clip → "Draft animation"`, async ({ page }) => {
    await page.addInitScript((v) => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: v, onboarded: true }, version: 0 })), view);
    await page.goto("/look-up?q=tree");
    const player = page.getByTestId("sign-player");
    await expect(player).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
    await expect(player).toHaveAttribute("data-clip", "draft");
    await expect(page.getByTestId("draft-badge")).toBeVisible();
  });
}
