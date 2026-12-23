import type { Page } from "@playwright/test";
import { expect, test } from "./avatars";

/**
 * H1 (I8 T03): una seña de video dura lo mismo en pantalla que en su video, en Words y en Look up, también dentro de una
 * frase. Los índices y los clips son sintéticos (se interceptan): no depende de los archivos privados. La línea de tiempo
 * va a 30 cuadros por segundo, así que el máximo del control "Position" es la duración en cuadros menos uno.
 */
const NTSC = 30000 / 1001, TRANS = 8;
const SENAS = [
  { glosa: "zzslow", n: 49, fps: 24 }, { glosa: "zzpal", n: 51, fps: 25 },
  { glosa: "zzntsc", n: 60, fps: NTSC }, { glosa: "zzfast", n: 121, fps: 60 },
];
const cuadros = (s: { n: number; fps: number }) => ((s.n - 1) / s.fps) * 30;

async function servir(page: Page) {
  const senas = SENAS.map((s) => ({ ...s, file: `lhts/${s.glosa}.f16`, aspect: 16 / 9, sign_id: null, titulo: "", video_id: "", variantes: [s.glosa] }));
  await page.route("**/avatars/private/lifeprint/index.json", (r) => r.fulfill({ json: { senas: [] } }));
  await page.route("**/avatars/private/lhts/index.json", (r) => r.fulfill({ json: { senas } }));
  await page.route("**/avatars/private/lhts/*.f16", (r) => {
    const s = SENAS.find((x) => r.request().url().endsWith(`/${x.glosa}.f16`))!;
    const u = new Uint16Array(s.n * 132 * 4).fill(0x3800);      // 0,5 en float16
    return r.fulfill({ body: Buffer.from(u.buffer), contentType: "application/octet-stream" });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });          // arranca en pausa
}
const maximo = async (page: Page) => Number(await page.getByRole("slider", { name: "Position" }).getAttribute("max"));

for (const s of SENAS) test(`Words: ${s.fps.toFixed(2)} fps, la seña dura lo que su video`, async ({ page }) => {
  await servir(page);
  await page.goto(`/words?w=LP:${s.glosa}`);
  await expect(page.getByTestId("player-label")).toContainText(s.glosa);
  expect(Math.abs((await maximo(page)) - cuadros(s))).toBeLessThanOrEqual(1);
});

test("Look up: en una frase, cada seña dura lo que su video", async ({ page }) => {
  await servir(page);
  await page.goto(`/look-up?q=${SENAS.map((s) => s.glosa).join("+")}`);
  await expect(page.getByTestId("chips").locator("li")).toHaveCount(SENAS.length);
  await expect(page.getByTestId("player-label")).toContainText(`1/${SENAS.length}`);
  // inicio de cada seña en la línea de tiempo: suma de las anteriores más las transiciones
  const pos = page.getByRole("slider", { name: "Position" });
  let inicio = 0;
  for (const [i, s] of SENAS.entries()) {
    if (i > 0) await page.getByTestId("next-sign").click();
    await expect(page.getByTestId("player-label")).toContainText(s.glosa);
    await expect.poll(async () => Math.abs(Number(await pos.inputValue()) - inicio)).toBeLessThanOrEqual(i);
    inicio += cuadros(s) + 1 + TRANS;
  }
  expect(Math.abs((await maximo(page)) - (inicio - TRANS - 1))).toBeLessThanOrEqual(SENAS.length);
});
