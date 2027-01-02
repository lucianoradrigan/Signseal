import { readFileSync, rmSync } from "node:fs";
import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "./avatars";

const nuevos = async (r: APIRequestContext) => !/text\/html/.test((await r.head("/models/avatar_asl_mujer_r4b.glb")).headers()["content-type"] ?? "text/html");
/** D-I8-72: /dev/avatares compara a ciegas los avatares de hoy y los de realismo. El voto va a un archivo local, no a la red */
test("los dos avatares, un solo reloj, sin decir cuál es cuál, y el voto se guarda", async ({ page, request }) => {
  test.skip(!(await nuevos(request)), "sin los GLB de realismo en esta máquina"); test.setTimeout(150_000); const votos = process.env.SIGNSEAL_AVATAR_VOTES!;
  rmSync(votos, { force: true }); await page.goto("/dev/avatares"); const hoja = page.getByTestId("dev-avatars");
  for (const l of ["A", "B"]) await expect(page.getByTestId(`signer-${l}`)).toHaveAttribute("data-state", "ready", { timeout: 90_000 });
  const palabra = await hoja.getAttribute("data-word"), par = await hoja.getAttribute("data-pair"); await expect(page.getByRole("status")).toContainText("0 of 20 voted"); await expect(page.getByRole("button", { name: "Same" })).toBeVisible();
  // nada en la página dice qué versión es cada una
  expect(await hoja.innerHTML()).not.toMatch(/realismo|_r[23]|before|after/i);
  await page.getByRole("button", { name: "0.25×" }).click(); await page.getByRole("button", { name: "Hands", exact: true }).click(); await page.getByRole("button", { name: "45°", exact: true }).click();
  await page.getByLabel(/What did you notice/).fill("clearer fingers"); await page.getByRole("button", { name: "B is better" }).click();
  await expect(page.getByRole("status")).toContainText("1 of 20 voted"); await expect(hoja).not.toHaveAttribute("data-pair", par!);
  const v = JSON.parse(readFileSync(votos, "utf8")); expect(v).toMatchObject({ word: palabra, choice: "right", note: "clearer fingers" }); expect(v.better).toBe(v.left === "after" ? "before" : "after");
});
test("los `_r4b` son los de siempre; ?realismo=3 enseña los `_r3`, ?realismo=2 los `_r2` y ?realismo=0 los de T16, lo dice y se recuerda", async ({ page, request }) => {
  test.skip(!(await nuevos(request)), "sin los GLB de realismo en esta máquina"); test.setTimeout(150_000); const glb: string[] = []; page.on("request", (r) => { if (/avatar_asl_\w+\.glb/.test(r.url()) && r.method() === "GET") glb.push(r.url()); });
  await page.goto("/look-up?q=mother"); await expect.poll(() => glb.length, { timeout: 60_000 }).toBeGreaterThan(0); expect(glb.every((u) => u.includes("_r4b"))).toBe(true);
  glb.length = 0; await page.goto("/look-up?q=mother&realismo=3"); await expect(page.getByTestId("avatar-preview")).toHaveText("Previous signer", { timeout: 60_000 }); await expect.poll(() => glb.length, { timeout: 60_000 }).toBeGreaterThan(0); expect(glb.every((u) => u.includes("_r3"))).toBe(true);
  glb.length = 0; await page.goto("/look-up?q=mother&realismo=2"); await expect(page.getByTestId("avatar-preview")).toHaveText("Previous signer", { timeout: 60_000 }); await expect.poll(() => glb.length, { timeout: 60_000 }).toBeGreaterThan(0); expect(glb.every((u) => u.includes("_r2"))).toBe(true);
  glb.length = 0; await page.goto("/look-up?q=mother&realismo=0"); await expect(page.getByTestId("avatar-preview")).toHaveText("Previous signer", { timeout: 60_000 });
  await page.goto("/look-up?q=father"); await expect(page.getByTestId("avatar-preview")).toBeVisible({ timeout: 60_000 }); await expect.poll(() => glb.length, { timeout: 60_000 }).toBeGreaterThan(0); expect(glb.every((u) => u.includes("_i8"))).toBe(true);
});
test("?realismo=0 en la portada también se recuerda al entrar en Words", async ({ page, request }) => {
  test.skip(!(await nuevos(request)), "sin los GLB de realismo en esta máquina"); test.setTimeout(120_000); const glb: string[] = []; page.on("request", (r) => { if (/avatar_asl_\w+\.glb/.test(r.url()) && r.method() === "GET") glb.push(r.url()); });
  await page.goto("/?realismo=0"); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await page.goto("/words?c=question-words&w=LP:who");
  await expect.poll(() => glb.length, { timeout: 60_000 }).toBeGreaterThan(0); expect(glb.every((u) => u.includes("_i8"))).toBe(true);
});
