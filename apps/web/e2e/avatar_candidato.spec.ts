import { conVista, expect, test } from "./avatars";

/** I8, D-I8-69: la app pide los avatares activos (los de realismo desde D-I8-76); los anteriores se ven solo con `?activos=antes` */
const ACT = /\/models\/avatar_asl_(mujer|hombre)_r2\.glb$/, ANTES = /\/models\/avatar_asl_(mujer|hombre)\.glb$/;
test.beforeEach(async ({ request }) => {
  const hay = await Promise.all(["mujer", "hombre", "mujer_r2", "hombre_r2"].map(async (f) => (await request.head(`/models/avatar_asl_${f}.glb`)).headers()["content-type"]?.includes("gltf")));
  test.skip(!hay.every(Boolean), "faltan los GLB privados o los anteriores en esta máquina");
});
const listo = (page: import("@playwright/test").Page) => expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });

test("?activos=antes enseña el anterior, se recuerda en la pestaña y se quita desde la URL", async ({ page }) => {
  const glb: string[] = []; page.on("request", (r) => { const p = new URL(r.url()).pathname; if (r.method() === "GET" && p.endsWith(".glb")) glb.push(p); });
  await conVista(page, "woman");
  await page.goto("/look-up?q=mother"); await listo(page);
  expect(glb.length).toBeGreaterThan(0); expect(glb.every((p) => ACT.test(p))).toBe(true); await expect(page.getByTestId("avatar-preview")).toHaveCount(0);

  glb.length = 0; await page.goto("/look-up?q=mother&activos=antes"); await listo(page);
  await expect(page.getByTestId("avatar-preview")).toHaveText("Previous signer");
  await page.getByTestId("view-select").selectOption("man"); await listo(page);
  await page.goto("/look-up?q=father"); await listo(page);                       // otra palabra, sin el parámetro
  await expect(page.getByTestId("avatar-preview")).toBeVisible();
  expect(new Set(glb.map((p) => ANTES.test(p)))).toEqual(new Set([true])); expect(glb.some((p) => p.includes("mujer"))).toBe(true); expect(glb.some((p) => p.includes("hombre"))).toBe(true);

  glb.length = 0; await page.goto("/look-up?q=father&activos=no"); await listo(page);
  expect(glb.every((p) => ACT.test(p))).toBe(true); await expect(page.getByTestId("avatar-preview")).toHaveCount(0);
});

test("si falta uno de los anteriores, se ven los activos y lo dice", async ({ page }) => {
  const glb: string[] = []; page.on("request", (r) => { const p = new URL(r.url()).pathname; if (r.method() === "GET" && p.endsWith(".glb")) glb.push(p); });
  await page.route(/avatar_asl_hombre\.glb$/, (r) => r.fulfill({ status: 404, body: "" }));
  await conVista(page, "man"); await page.goto("/look-up?q=mother&activos=antes"); await listo(page);
  await expect(page.getByTestId("avatar-preview")).toHaveText("Previous signer not found"); expect(glb.every((p) => ACT.test(p))).toBe(true);
});
