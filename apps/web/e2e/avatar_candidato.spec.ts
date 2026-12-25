import { conVista, expect, test } from "./avatars";

/** I8, T16: los avatares candidatos se ven solo con `?activos=i8`; sin él, la app pide los activos de siempre */
const CAND = /\/models\/avatar_asl_(mujer|hombre)_i8\.glb$/, ACT = /\/models\/avatar_asl_(mujer|hombre)\.glb$/;
test.beforeEach(async ({ request }) => {
  const hay = await Promise.all(["mujer", "hombre", "mujer_i8", "hombre_i8"].map(async (f) => (await request.head(`/models/avatar_asl_${f}.glb`)).headers()["content-type"]?.includes("gltf")));
  test.skip(!hay.every(Boolean), "faltan los GLB privados o los candidatos en esta máquina");
});
const listo = (page: import("@playwright/test").Page) => expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });

test("?activos=i8 enseña el candidato, se recuerda en la pestaña y se quita desde la URL", async ({ page }) => {
  const glb: string[] = []; page.on("request", (r) => { const p = new URL(r.url()).pathname; if (r.method() === "GET" && p.endsWith(".glb")) glb.push(p); });
  await conVista(page, "woman");
  await page.goto("/look-up?q=mother"); await listo(page);
  expect(glb.length).toBeGreaterThan(0); expect(glb.every((p) => ACT.test(p))).toBe(true); await expect(page.getByTestId("avatar-preview")).toHaveCount(0);

  glb.length = 0; await page.goto("/look-up?q=mother&activos=i8"); await listo(page);
  await expect(page.getByTestId("avatar-preview")).toHaveText("Preview signer (not final)");
  await page.getByTestId("view-select").selectOption("man"); await listo(page);
  await page.goto("/look-up?q=father"); await listo(page);                       // otra palabra, sin el parámetro
  await expect(page.getByTestId("avatar-preview")).toBeVisible();
  expect(new Set(glb.map((p) => CAND.test(p)))).toEqual(new Set([true])); expect(glb.some((p) => p.includes("mujer"))).toBe(true); expect(glb.some((p) => p.includes("hombre"))).toBe(true);

  glb.length = 0; await page.goto("/look-up?q=father&activos=no"); await listo(page);
  expect(glb.every((p) => ACT.test(p))).toBe(true); await expect(page.getByTestId("avatar-preview")).toHaveCount(0);
});

test("si falta un candidato, se ven los activos y lo dice", async ({ page }) => {
  const glb: string[] = []; page.on("request", (r) => { const p = new URL(r.url()).pathname; if (r.method() === "GET" && p.endsWith(".glb")) glb.push(p); });
  await page.route(/avatar_asl_hombre_i8\.glb$/, (r) => r.fulfill({ status: 404, body: "" }));
  await conVista(page, "man"); await page.goto("/look-up?q=mother&activos=i8"); await listo(page);
  await expect(page.getByTestId("avatar-preview")).toHaveText("Preview signer not found"); expect(glb.every((p) => ACT.test(p))).toBe(true);
});
