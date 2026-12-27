import { expect, type Page, test } from "@playwright/test";
import { execSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Cuadros por segundo de Word practice con la app completa (D-PN-14, punto 7): cámara falsa con el video de BOOK (PopSign, CC BY 4.0), avatar dibujándose y
 * M2 de verdad. Cada variante cambia `lib/wordTuning.ts` al servirlo; se alternan para que la carga de la máquina les toque igual. Solo números.
 *   SIGNSEAL_PERF_PALABRAS=<archivo.jsonl> VARIANTES=antes,dos VUELTAS=3 GPU=0 npx playwright test perf_palabras --project=people
 */
/** `candidato`: lo mismo que `dos`, con `?m2=candidato` (N10); necesita el modelo en esta máquina */
interface Variante { engine: string; lanes: number; url?: string }
const uno: Variante = { engine: "WORDS_NOW", lanes: 1 }, VARIANTES: Record<string, Variante> = { antes: { ...uno, engine: "WORDS_BEFORE" }, uno, dos: { ...uno, lanes: 2 }, candidato: { ...uno, lanes: 2, url: "&m2=candidato" } };
const pedidas = (process.env.VARIANTES ?? "antes,dos").split(","), vueltas = +(process.env.VUELTAS ?? 1), SEG = +(process.env.SEGUNDOS ?? 14), gpu = process.env.GPU !== "0";
const fake = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${path.join(process.env.SIGNSEAL_E2E_TMP!, "camera.y4m")}`];

async function medir(page: Page, v: string) {
  const { engine, lanes, url = "" } = VARIANTES[v];
  await page.route("**/src/lib/wordTuning.ts*", async (r) => {
    const res = await r.fetch(), t = await res.text(), n = t.replace(/export const wordTuning = [\s\S]*?;\n/, `export const wordTuning = () => ({ engine: ${engine}, lanes: ${lanes}, advice: true });\n`);
    if (n === t) throw new Error("wordTuning cambió de forma: la variante no se aplicó");
    await r.fulfill({ response: res, body: n });
  });
  await page.addInitScript(() => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: "woman", onboarded: true }, version: 0 })));
  await page.goto(`/practice/words?sign=ASLLEX:A_01_027&debug=1${url}`);
  const bajar = page.getByTestId("words-download"), panel = page.getByTestId("debug-panel");
  await expect(bajar.or(panel).first()).toBeVisible({ timeout: 30_000 }); if (await bajar.isVisible()) await bajar.getByRole("button").click();
  await expect(panel).toBeVisible({ timeout: 120_000 }); if (url) await expect(page.getByTestId("candidate-notice")).toHaveAttribute("data-ok", "true");
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const W = window as any, m = W.__signsealMeter, f = m.frame.bind(m), firma = () => /Watching/.test(document.querySelector("[data-testid=stage-state]")?.textContent ?? "");
    W.__c = []; m.reset(); m.frame = (t?: number) => { W.__c.push([performance.now(), firma()]); return f(t); };
  });
  await page.getByTestId("start").click(); await expect(page.getByTestId("session-progress")).toHaveText("1 of 5");
  await page.waitForTimeout(SEG * 1000);
  return page.evaluate(() => {
    const W = window as any, c = W.__c as [number, boolean][], r = W.__signsealMeter.report(), d = c.slice(1).map((x, i) => ({ ms: x[0] - c[i][0], firma: x[1] && c[i][1] }));
    const fps = (a: { ms: number }[]) => (a.length ? +((1000 * a.length) / a.reduce((s, x) => s + x.ms, 0)).toFixed(2) : null);
    const g = document.createElement("canvas").getContext("webgl"), e = g?.getExtension("WEBGL_debug_renderer_info");
    return { fps: fps(d), fps_firmando: fps(d.filter((x) => x.firma)), cuadros_firmando: d.filter((x) => x.firma).length, vision_ms: r.visionMs.p50, decision_ms: r.decisionMs, modelo_ms: r.modelMs.p50, escalera: r.ladder, dibuja: e ? String(g!.getParameter(e.UNMASKED_RENDERER_WEBGL)).slice(0, 60) : null,
      memoria_mb: Math.round(((performance as any).memory?.usedJSHeapSize ?? 0) / 1e6) };
  });
}
test.use({ launchOptions: { args: [...fake, ...(gpu ? ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"] : [])] } });
/** memoria del proceso de la página, con sus workers: la de MediaPipe no está en `performance.memory` */
const proceso = () => Math.round(Math.max(...execSync("ps -eo rss=,args=").toString().split("\n").filter((l) => /ms-playwright.*--type=renderer/.test(l)).map((l) => parseInt(l))) / 1024);
for (let k = 0; k < vueltas; k++) for (const v of k % 2 ? [...pedidas].reverse() : pedidas) test(`${v}, vuelta ${k + 1}, ${gpu ? "con" : "sin"} tarjeta gráfica`, async ({ page }) => {
  const r = { variante: v, gpu, vuelta: k + 1, ...(await medir(page, v)), proceso_mb: proceso(), carga: +os.loadavg()[0].toFixed(2) };
  console.log(JSON.stringify(r)); if (process.env.SIGNSEAL_PERF_PALABRAS) appendFileSync(process.env.SIGNSEAL_PERF_PALABRAS, JSON.stringify(r) + "\n");
  expect(r.fps).toBeGreaterThan(0);
});
