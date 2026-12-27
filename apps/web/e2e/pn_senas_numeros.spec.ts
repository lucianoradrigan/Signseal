import type { APIRequestContext } from "@playwright/test";
import fidelity from "../src/lib/fidelity.json" with { type: "json" };
import { conVista, expect, sinVideos, test } from "./avatars";

/** N07 (D-PN-18): cada número de 0 a 100, 1 000 y 1 000 000 es una palabra de Words, con su clip y su aviso. La sección Numbers es de N08. */
const UNITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const NUMBERS = [...UNITS, ...TENS.flatMap((t) => [t, ...UNITS.slice(1, 10).map((u) => `${t} ${u}`)]), "one hundred", "one thousand", "one million"];
const hayVideos = async (request: APIRequestContext) => /json/.test((await request.get("/avatars/private/lifeprint/index.json")).headers()["content-type"] ?? "");
const i8 = fidelity.signs_i8 as Record<string, string>, estado = (w: string) => i8[`LP:${w}`] ?? (fidelity.signs as Record<string, string>)[`LP:${w}`];
test.beforeEach(async ({ page }) => { await page.emulateMedia({ reducedMotion: "reduce" }); await conVista(page, "woman"); });

test("Numbers & money tiene los 103 números, sin repetir", async ({ page, request }) => {
  test.skip(!(await hayVideos(request)), "sin videos de referencia en esta máquina"); expect(NUMBERS).toHaveLength(103);
  await page.goto("/words?c=numbers-money"); await expect(page.locator('[data-word="zero"]')).toBeVisible();
  const words = await page.locator("[data-word]").evaluateAll((x) => x.map((e) => e.getAttribute("data-word")!.toLowerCase().replace(/_/g, " ")));
  expect(NUMBERS.filter((n) => words.filter((w) => w === n).length !== 1)).toEqual([]);
});

test("un número de cada video muestra su clip, su aviso y su video de referencia", async ({ page, request }) => {
  test.skip(!(await hayVideos(request)), "sin videos de referencia en esta máquina"); test.setTimeout(150_000);
  const clips: string[] = []; page.on("request", (r) => { const u = new URL(r.url()).pathname; if (u.endsWith(".f16")) clips.push(u); }); const player = page.getByTestId("sign-player"), vistos = new Set<string>();
  for (const [word, source] of [["zero", "Learn How to Sign"], ["seven", "Learn How to Sign"], ["forty two", "Atlanta Area School for the Deaf"], ["one million", "Learn How to Sign"]]) {
    clips.length = 0; await page.goto(`/words?c=numbers-money&w=${encodeURIComponent(`LP:${word}`)}`); await expect(page.getByTestId("word-title")).toHaveText(word); await expect(player).toHaveAttribute("data-clip-key", `sign_LP:${word}`);
    const low = estado(word) === "ROJA"; expect(estado(word), word).toBeTruthy(); await expect(player).toHaveAttribute("data-fidelity", low ? "low" : "unreviewed"); await expect(page.getByTestId("fidelity-low")).toHaveCount(low ? 1 : 0);
    await expect(page.getByTestId("lifeprint-note")).toContainText(source); await expect.poll(() => clips.length, { message: `${word}: pide su clip` }).toBeGreaterThan(0);
    for (const c of clips) { expect(c, word).toMatch(/^\/avatars\/private\/i8\/palabras\//); vistos.add(c); }
    await page.getByTestId("compare").click(); await expect(page.getByTestId("reference-video"), word).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
  }
  expect(vistos.size, "cuatro clips distintos").toBe(4);
});

test("Look up reconoce FORTY TWO como una seña, no como dos palabras", async ({ page, request }) => {
  test.skip(!(await hayVideos(request)), "sin videos de referencia en esta máquina");
  await page.goto("/look-up?q=forty%20two"); await expect(page.getByTestId("sign-player")).toHaveAttribute("data-clip-key", "sign_LP:forty two");
});

test("sin los videos, los números nuevos no aparecen", async ({ page }) => {
  await sinVideos(page); await page.goto("/words"); await expect(page.getByTestId("questions")).toBeVisible();
  await page.getByTestId("words-filter").fill("forty two"); await expect(page.locator('[data-word="forty two"]')).toHaveCount(0);
});
