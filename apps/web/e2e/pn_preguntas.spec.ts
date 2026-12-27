import type { APIRequestContext } from "@playwright/test";
import fidelity from "../src/lib/fidelity.json" with { type: "json" };
import { QUESTIONS } from "../src/lib/categories";
import { conVista, expect, sinVideos, test } from "./avatars";

/** N06 (D-PN-17): las preguntas salen de un video de Lifeprint, con el aviso que les toca según las medidas; HOW MANY y HOW MUCH son nuevas. */
const hayVideos = async (request: APIRequestContext) => /json/.test((await request.get("/avatars/private/lifeprint/index.json")).headers()["content-type"] ?? "");
const i8 = fidelity.signs_i8 as Record<string, string>;
test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await conVista(page, "woman"); });

test("cada pregunta muestra su clip nuevo y el mismo aviso en la tarjeta y en el reproductor", async ({ page, request }) => {
  test.skip(!(await hayVideos(request)), "sin videos de referencia en esta máquina"); test.setTimeout(120_000);
  const clips: string[] = []; page.on("request", (r) => { const u = new URL(r.url()).pathname; if (u.endsWith(".f16")) clips.push(u); });
  await page.goto("/words"); const player = page.getByTestId("sign-player"), vistos = new Set<string>();
  for (const { word } of QUESTIONS) {
    const card = page.getByTestId(`question-${word}`), low = i8[`LP:${word}`] === "ROJA"; expect(i8[`LP:${word}`], word).toBeTruthy();
    await expect(card.getByText("Low accuracy")).toHaveCount(low ? 1 : 0); clips.length = 0; await card.click();
    await expect(page.getByTestId("word-title")).toHaveText(word); await expect(player).toHaveAttribute("data-clip-key", `sign_LP:${word}`); await expect(player).toHaveAttribute("data-fidelity", low ? "low" : "unreviewed");
    await expect(page.getByTestId("fidelity-low")).toHaveCount(low ? 1 : 0); await expect.poll(() => clips.length, { message: `${word}: pide su clip` }).toBeGreaterThan(0);
    for (const c of clips) { expect(c, word).toMatch(/^\/avatars\/private\/i8\/palabras\//); vistos.add(c); }
    await page.goBack(); await expect(card).toBeVisible();
  }
  expect(vistos.size, "nueve clips distintos").toBe(QUESTIONS.length);
});

test("las preguntas rehechas y HOW MANY y HOW MUCH traen su video de referencia", async ({ page, request }) => {
  test.skip(!(await hayVideos(request)), "sin videos de referencia en esta máquina"); test.setTimeout(120_000);
  for (const word of ["who", "what", "where", "when", "how many", "how much"]) {
    await page.goto("/words"); await page.getByTestId(`question-${word}`).click(); await expect(page.getByTestId("word-title")).toHaveText(word);
    await page.getByTestId("compare").click(); await expect(page.getByTestId("reference-video"), word).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
  }
});

test("Look up reconoce HOW MANY como una seña, no como dos palabras", async ({ page, request }) => {
  test.skip(!(await hayVideos(request)), "sin videos de referencia en esta máquina");
  await page.goto("/look-up?q=how%20many"); await expect(page.getByTestId("sign-player")).toHaveAttribute("data-clip-key", "sign_LP:how many");
});

test("sin los videos, HOW MANY y HOW MUCH no aparecen", async ({ page }) => {
  await sinVideos(page); await page.goto("/words"); await expect(page.getByTestId("questions")).toBeVisible();
  for (const word of ["how many", "how much"]) await expect(page.getByTestId(`question-${word}`)).toHaveCount(0);
  await page.getByTestId("words-filter").fill("how many"); await expect(page.locator('[data-word="how many"]')).toHaveCount(0);
});
