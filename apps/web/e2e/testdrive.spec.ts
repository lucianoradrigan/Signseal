import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Test drive (I2.7) con cámara falsa sintética (sin personas, sin capturas): consentimiento → registro activado →
 * pasos de cámara omitidos → Texto → Seña con valoración → cuestionario → exportación. El zip se valida con el
 * analizador (esquema signseal-attempt-log/1) y se borra.
 */
test("test drive completo con exportación válida", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/test-drive");
  await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", "consent");
  await expect(page.getByTestId("td-start")).toBeDisabled();
  await page.getByTestId("td-consent-log").check();
  await page.getByTestId("td-start").click();
  await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", "camera");
  await expect(page.getByTestId("camera-check")).toBeVisible();
  await page.getByTestId("td-next").click();
  // letras: un intento real con la cámara falsa (sin mano → mensaje concreto) y se registra
  await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", "letters");
  await expect(page.getByTestId("watch-pair")).toHaveCount(0);           // A no es de un watch_pair
  await page.getByTestId("start").click({ timeout: 120_000 });
  await expect(page.getByTestId("feedback")).toHaveAttribute("data-result", "sin_evidencia", { timeout: 30_000 });
  await page.getByTestId("report-problem").click();
  await page.getByTestId("report-i_did_wrong").check();
  await page.getByTestId("report-send").click();
  await page.getByTestId("next").click();
  await expect(page.getByTestId("target-letter")).toHaveText("I");
  await expect(page.getByTestId("watch-pair")).toContainText("I and Y");
  for (const s of ["letters", "speed", "spell"]) {
    await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", s);
    await page.getByTestId("td-skip").click();
  }
  await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", "text");
  await page.getByTestId("lookup-input").fill("Thank you my friend");
  await page.getByTestId("lookup-go").click();
  await expect(page.getByTestId("td-rating")).toBeVisible();
  await page.locator("label", { has: page.getByTestId("td-rate-4") }).click();
  await page.getByTestId("td-next").click();
  for (const s of ["words", "otherhand", "labs"]) {
    await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", s);
    await page.getByTestId("td-skip").click();
  }
  await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", "survey");
  for (const q of ["q1_setup", "q2_agree", "q3_messages", "q4_reference"]) await page.locator("label", { has: page.getByTestId(`${q}-3`) }).click();
  await page.getByTestId("q5_moment").fill("prueba automática");
  await page.getByTestId("td-next").click();
  await expect(page.getByTestId("td-done")).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("td-export").click()]);
  expect(dl.suggestedFilename()).toMatch(/\.signseal-log\.zip$/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "signseal-log-"));
  try {
    const zip = path.join(dir, "x.signseal-log.zip");
    await dl.saveAs(zip);
    const py = process.env.ASL_PY ?? "/home/seven/asl/.venv/bin/python";
    const out = execFileSync(py, ["../../tools/analyze-log/analyze.py", zip, "-o", path.join(dir, "informe_uso.md")], { encoding: "utf8" });
    expect(out).toContain("errores de esquema 0");
    const md = fs.readFileSync(path.join(dir, "informe_uso.md"), "utf8");
    expect(md).toContain("\"rating\": 4");
    expect(md).toContain("i_did_wrong");
    expect(md).toContain("prueba automática");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
