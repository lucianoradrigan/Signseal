import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { CANDIDATE_DIR } from "../candidateModel";
import { expect, quieta, test } from "./avatars";
import { abrirSenas, hacer } from "./cuerpo";
import { sinAvatar } from "./manos";

/** N10: `?m2=candidato` prueba otro modelo en Word practice, solo en desarrollo. La persona es sintética; la cadena y el modelo son los de verdad. */
test.describe.configure({ mode: "parallel" });
const aviso = (page: Page) => page.getByTestId("candidate-notice"), BOOK = "sign=ASLLEX:A_01_027", RUTA = "/practice/words";
const M2 = path.resolve(import.meta.dirname, "../.artifacts/modelos-v1.0.1"), onnx = () => readFileSync(path.join(M2, (JSON.parse(readFileSync(path.join(M2, "manifest.json"), "utf8")) as { modelos: Record<string, { file: string }> }).modelos.m2_palabras_v4.file));
const pedidos = (page: Page) => { const l: string[] = []; page.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/dev-m2/")) l.push(r.url()); }); return l; };
const hazLibro = async (page: Page) => {
  await page.getByTestId("start").click(); await expect(page.getByTestId("stage-state")).toHaveText(/^Looking for/, { timeout: 45_000 });
  await hacer(page, { sena: "book" }); await expect(page.getByTestId("session-progress")).toHaveText("2 of 5", { timeout: 30_000 }); await expect(page.getByTestId("session-last")).toHaveText("book: right");
};

/** señas guardadas para "My progress" en este navegador */
const guardadas = (page: Page) => page.evaluate(async () => {
  if (!(await indexedDB.databases()).some((d) => d.name === "signseal-progress")) return 0;
  return new Promise<number>((ok, mal) => { const r = indexedDB.open("signseal-progress"); r.onerror = () => mal(r.error); r.onsuccess = () => { const q = r.result.transaction("items").objectStore("items").count(); q.onsuccess = () => { r.result.close(); ok(q.result); }; }; });
});

test("sin el parámetro no se pide nada ni sale ningún aviso", async ({ page }) => {
  const l = pedidos(page); await sinAvatar(page); await abrirSenas(page, { ruta: RUTA }); await expect(aviso(page)).toHaveCount(0); expect(l).toEqual([]);
});

test("con ?m2=candidato carga otro modelo, lo avisa, se practica con él y no guarda el intento; ?m2=actual lo quita", async ({ page }) => {
  // el "candidato" de esta prueba es una copia de M2: así no depende del archivo de esta máquina, que se prueba abajo
  const b = onnx(), sha256 = createHash("sha256").update(b).digest("hex");
  await page.route("**/dev-m2/ficha.json", (r) => r.fulfill({ json: { nombre: "prueba_s0", onnx: { sha256 } } })); await page.route("**/dev-m2/modelo.onnx", (r) => r.fulfill({ body: b, contentType: "application/octet-stream" }));
  await sinAvatar(page); await abrirSenas(page, { ruta: `${RUTA}?m2=candidato&${BOOK}` });
  await expect(aviso(page)).toHaveAttribute("data-ok", "true"); await expect(aviso(page)).toContainText(`Testing a candidate model (prueba_s0, ${sha256.slice(0, 8)})`);
  expect((await quieta(page), await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
  await hazLibro(page); await expect(aviso(page)).toBeVisible(); await page.waitForTimeout(500); expect(await guardadas(page)).toBe(0);
  await abrirSenas(page, { ruta: RUTA }); await expect(aviso(page)).toBeVisible();                                   // se recuerda en la pestaña
  await aviso(page).getByRole("link", { name: "Use the usual model" }).click(); await expect(page.getByTestId("start")).toBeEnabled({ timeout: 120_000 }); await expect(aviso(page)).toHaveCount(0);
});

test("si el candidato no está, o llega dañado, lo dice y se practica con el modelo de siempre", async ({ page }) => {
  await page.route("**/dev-m2/ficha.json", (r) => r.fulfill({ json: { nombre: "prueba_s0", onnx: { sha256: "0".repeat(64) } } })); await page.route("**/dev-m2/modelo.onnx", (r) => r.fulfill({ body: "x" }));
  await sinAvatar(page); await abrirSenas(page, { ruta: `${RUTA}?m2=candidato&${BOOK}` });
  await expect(aviso(page)).toHaveAttribute("data-ok", "false"); await expect(aviso(page)).toContainText("SHA-256"); await expect(aviso(page)).toContainText("You are practicing with the usual model"); await hazLibro(page); await expect.poll(() => guardadas(page)).toBe(1);
});

test("en Test drive no se usa, aunque la pestaña lo recuerde: ahí no hay aviso y los intentos se guardan", async ({ page }) => {
  const l = pedidos(page); await sinAvatar(page); await page.addInitScript(() => sessionStorage.setItem("signseal.m2", "candidato")); await page.goto("/test-drive");
  await page.getByTestId("td-consent-log").check(); await page.getByTestId("td-start").click(); await page.getByTestId("td-next").click();
  for (const s of ["letters", "speed", "spell", "text"]) { await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", s); await page.getByTestId(s === "text" ? "td-next" : "td-skip").click(); }
  await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", "words"); const baja = page.getByTestId("words-download"), empezar = page.getByTestId("start");
  await expect(baja.or(empezar).first()).toBeVisible({ timeout: 30_000 }); if (await baja.isVisible()) await baja.getByRole("button", { name: "Download" }).click();
  await expect(empezar).toBeEnabled({ timeout: 120_000 }); expect(l).toEqual([]);
});

test("el candidato de esta máquina carga y reconoce una seña", async ({ page }) => {
  test.skip(!existsSync(path.join(CANDIDATE_DIR, "ficha.json")), "no hay candidato en esta máquina");
  await sinAvatar(page); await abrirSenas(page, { ruta: `${RUTA}?m2=candidato&${BOOK}` }); await expect(aviso(page)).toHaveAttribute("data-ok", "true"); await hazLibro(page);
});
