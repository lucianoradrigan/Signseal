import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, renameSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { holdClip, letterFrame } from "@signseal/asl-core";
import { conVista, expect, test } from "./avatars";
import { seek } from "./pixels";

/**
 * Comparador con el video de referencia (I8, T18; D-I8-62, puntos 1 y 6). El video es sintético y lleva su número de cuadro pintado en franjas: se lee de
 * los píxeles del lienzo. El cuadro del avatar se deduce de sus huesos, comparándolos con la postura que tienen en pausa en cada cuadro. No se usa
 * ningún contador del reproductor, y no hacen falta los videos privados. Qué cuadro del video toca a cada palabra lo mide tools/audit/comparador.mjs.
 */
test.describe.configure({ mode: "parallel", timeout: 300_000 });     // sin GPU y con otras pruebas a la vez, una llegó a 2,3 minutos
test.use({ viewport: { width: 860, height: 640 } });
interface Toma { t: number; video: number | null; espejo: boolean; huesos: number[] }
declare global { interface Window { __tomas?: Toma[] } }

const FR = 132 * 4, N = 44, I0 = 30, TMP = process.env.SIGNSEAL_E2E_TMP!;
const SENAS = [{ glosa: "zzntsc", n: N, fps: 30000 / 1001 }, { glosa: "zzslow", n: 36, fps: 24 }, { glosa: "zznovideo", n: N, fps: 30 }];
let mp4: Buffer;
test.beforeAll(({}, info) => {
  const f = path.join(TMP, `numerado_${info.workerIndex}_${process.pid}.mp4`); mkdirSync(TMP, { recursive: true });
  // diez franjas de 64 px: una blanca, ocho con los bits del cuadro (el menor primero) y una negra; cuadros B y claves cada 48, como los videos reales
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=640x360:r=30000/1001,format=yuv420p,geq=lum='if(lt(X,64),235,if(gte(X,576),16,16+219*mod(floor(N/pow(2,floor(X/64)-1)),2)))':cb=128:cr=128", "-frames:v", "120", "-c:v", "libx264", "-g", "48", "-bf", "3", "-pix_fmt", "yuv420p", `${f}.tmp.mp4`]);
  renameSync(`${f}.tmp.mp4`, f); mp4 = readFileSync(f);
});

/** una mano derecha que sube en línea recta: en cada cuadro está en un sitio distinto */
function clip(n: number): Buffer {
  const mano = [[0.5, 1], ...[-0.28, -0.12, 0, 0.11, 0.22].flatMap((x, d) => [0.3, 0.55, 0.75, 0.9].map((k) => [0.5 + x * (0.5 + k / 2), 1 - k * (d ? 0.95 : 0.6)]))].map((p) => [...p, 0]), f = holdClip(letterFrame(mano), n);
  for (let t = 0; t < n; t++) { const d = [0.1 * (t / (n - 1)) - 0.02, 0.3 * (1 - t / (n - 1)) - 0.08], mover = (k: number, c: number) => { f[t * FR + k * 4] += d[0] * c; f[t * FR + k * 4 + 1] += d[1] * c; }; for (let k = 21; k < 42; k++) mover(k, 1); for (const k of [16, 18, 20, 22]) mover(42 + k, 1); mover(42 + 14, 0.4); }
  const u = new Uint16Array(f.length), v = new DataView(new ArrayBuffer(4));
  f.forEach((x, i) => { if (Number.isNaN(x)) { u[i] = 0x7e00; return; } v.setFloat32(0, x); const b = v.getUint32(0), e = ((b >>> 23) & 255) - 112; u[i] = e <= 0 ? 0 : ((b >>> 16) & 0x8000) | (e << 10) | ((b >>> 13) & 1023); });
  return Buffer.from(u.buffer);
}

async function servir(page: Page, video: "bien" | "falta" | "sin indice" = "bien") {
  const pedidos: string[] = []; let falta = video === "falta";
  const senas = SENAS.map((s) => ({ ...s, file: `lhts/${s.glosa}.f16`, aspect: 16 / 9, sign_id: null, titulo: "", video_id: "", variantes: [s.glosa] }));
  await page.route("**/avatars/private/lifeprint/index.json", (r) => r.fulfill({ json: { senas: [] } })); await page.route("**/avatars/private/lhts/index.json", (r) => r.fulfill({ json: { senas } }));
  await page.route("**/avatars/private/lhts/*.f16", (r) => r.fulfill({ body: clip(SENAS.find((x) => r.request().url().endsWith(`/${x.glosa}.f16`))!.n), contentType: "application/octet-stream" }));
  await page.route("**/avatars/private/video/**", (r) => {
    const u = r.request().url(); pedidos.push(u);
    if (u.endsWith("index.json")) return video === "sin indice" ? r.fulfill({ status: 404 }) : r.fulfill({ json: { clips: Object.fromEntries(SENAS.slice(0, 2).map((s) => [`lhts/${s.glosa}.f16`, { v: "zz.mp4", i0: I0, n: s.n, fps: s.fps }])), letters: {} } });
    if (falta) { falta = false; return r.fulfill({ status: 404 }); }
    return r.fulfill({ body: mp4, contentType: "video/mp4" });
  });
  return pedidos;
}
/** guarda, en cada cuadro dibujado, los huesos del brazo vistos desde el pecho (la respiración no cuenta) y el número que se ve en el lienzo del video */
async function espiar(page: Page) {
  await page.addInitScript(() => {
    const out: Toma[] = []; window.__tomas = out; const g = new OffscreenCanvas(100, 1).getContext("2d", { willReadFrequently: true })!;
    type O = { id: number; name: string; isBone?: boolean; children: O[]; matrixWorld: { elements: number[]; clone: () => { invert: () => { elements: number[] } } }; traverse: (f: (o: O) => void) => void }; let dueno = -1, B = new Map<string, O>();
    (window as unknown as { __signsealZoom: unknown }).__signsealZoom = { onFrame(f: { t: number; root: O; sides: string[] }) {
      if (!f.root.children.length) return; if (dueno !== f.root.children[0].id) { dueno = f.root.children[0].id; B = new Map(); f.root.traverse((o) => { if (o.isBone) B.set(o.name, o); }); }
      const m = (B.get("chest") ?? B.get("spine"))!.matrixWorld.clone().invert().elements, s = f.sides[0], huesos = ["LowerArm", "Hand", "IndexProximal"].flatMap((n) => { const p = B.get(`${s}${n}`)!.matrixWorld.elements.slice(12, 15); return [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]); });
      const c = document.querySelector<HTMLCanvasElement>('[data-testid="reference-video"][data-state="ready"] canvas'); let video: number | null = null, espejo = false;
      if (c?.width) { g.clearRect(0, 0, 100, 1); g.drawImage(c, 0, c.height / 2, c.width, 1, 0, 0, 100, 1); const d = g.getImageData(0, 0, 100, 1).data, x = Array.from({ length: 10 }, (_, k) => d[(k * 10 + 5) * 4] > 128); if (d[3]) { espejo = !x[0] && x[9]; if (espejo) x.reverse(); video = x[0] && !x[9] ? x.slice(1, 9).reduce((a, b, k) => a + (b ? 2 ** k : 0), 0) : -1; } }
      out.push({ t: f.t, video, espejo, huesos }); if (out.length > 20000) out.shift();
    } };
  });
}
const visor = (page: Page) => page.getByTestId("sign-player"), panel = (page: Page) => page.getByTestId("reference-video"), boton = (page: Page) => page.getByTestId("compare"), borrar = (page: Page) => page.evaluate(() => { window.__tomas!.length = 0; }), tomas = (page: Page) => page.evaluate(() => window.__tomas!);
async function abrir(page: Page, view = "woman", glosa = "zzntsc", comparar = true) {
  await page.emulateMedia({ reducedMotion: "reduce" }); await espiar(page); await conVista(page, view); await page.goto(`/words?w=LP:${glosa}&debug=1`);
  await expect(page.getByTestId("player-label")).toContainText(glosa); await expect(visor(page)).toHaveAttribute("data-avatar", "ready");
  if (comparar) { await boton(page).click(); await expect(panel(page)).toHaveAttribute("data-state", "ready"); }
}
/** cada cuadro en pausa: la postura del avatar y el número del video */
const enPausa = (page: Page, T: number) => page.evaluate(async (T) => {
  const el = document.querySelector<HTMLInputElement>('input[aria-label="Position"]')!, set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!, out: Toma[] = [];
  // de lejos a cerca y vuelta: poner el valor que ya tiene no avisa a React
  for (let t = T - 1; t >= 0; t--) { window.__tomas!.length = 0; set.call(el, String(t === Number(el.value) ? (t + 2) % T : t)); el.dispatchEvent(new Event("input", { bubbles: true })); if (Number(el.value) !== t) { await new Promise(requestAnimationFrame); set.call(el, String(t)); el.dispatchEvent(new Event("input", { bubbles: true })); }
    while (window.__tomas!.at(-1)?.t !== t) await new Promise(requestAnimationFrame); out[t] = window.__tomas!.at(-1)!; }
  return out;
}, T);
/**
 * En qué cuadro está el avatar: el punto más cercano del recorrido que hace en pausa. `fuera`: no está en ese recorrido, y entonces el cuadro no diría nada. El
 * recorrido se une con rectas y el brazo va en arco: en los cuadros en que la mano baja 20 cm se aparta 2, así que el margen es un cuarto del paso (2 cm como mínimo).
 */
function cuadroDelAvatar(h: number[], tabla: Toma[]): { u: number; fuera: boolean } {
  let u = 0, lejos = Infinity, paso = 0;
  for (let k = 0; k + 1 < tabla.length; k++) { const a = tabla[k].huesos, d = tabla[k + 1].huesos.map((x, i) => x - a[i]), l = d.reduce((s, x) => s + x * x, 0), w = Math.min(1, Math.max(0, d.reduce((s, x, i) => s + x * (h[i] - a[i]), 0) / (l || 1))), e = Math.hypot(...h.map((x, i) => x - a[i] - d[i] * w)); if (e < lejos) { lejos = e; u = k + w; paso = Math.sqrt(l); } }
  return { u, fuera: lejos > Math.max(0.02, paso / 4) };
}
/** cuadros de la línea de tiempo (30 por segundo) entre el video y el avatar, en cada dibujo */
const desfases = (xs: Toma[], tabla: Toma[], fps: number) => xs.map((x) => { const { u, fuera } = cuadroDelAvatar(x.huesos, tabla); return { d: ((x.video! - I0) * (Math.abs(fps - 30) < 0.1 ? 1 : 30 / fps)) - u, fuera, video: x.video }; });
const revisar = (xs: Toma[], tabla: Toma[], fps = 30) => { const d = desfases(xs, tabla, fps); expect(d.filter((x) => !(Math.abs(x.d) <= 1) || x.fuera)).toEqual([]); };

for (const view of ["woman", "man"] as const) {
  test(`${view}: en pausa, paso a paso y arrastrando, el video y el avatar van en el mismo cuadro`, async ({ page }) => {
    await servir(page); await abrir(page, view);
    const tabla = await enPausa(page, N); expect(tabla.map((x) => x.video)).toEqual(tabla.map((_, t) => I0 + t));
    // el método distingue un cuadro del siguiente: sin eso, lo de abajo no probaría nada
    for (let t = 0; t + 2 < N; t++) expect(Math.hypot(...tabla[t].huesos.map((x, i) => x - tabla[t + 2].huesos[i])), `cuadros ${t} y ${t + 2}`).toBeGreaterThan(0.004);
    await borrar(page); for (let k = 0; k < 6; k++) await page.getByTestId("next-frame").click(); for (let k = 0; k < 3; k++) await page.getByTestId("prev-frame").click();
    await page.waitForFunction(() => window.__tomas!.length > 2 && window.__tomas!.at(-1)!.t === 3); revisar(await tomas(page), tabla);
    const b = (await page.getByRole("slider", { name: "Position" }).boundingBox())!; await borrar(page); await page.mouse.move(b.x + 9, b.y + b.height / 2); await page.mouse.down();
    for (const x of [0.2, 0.5, 0.9, 0.6, 0.3]) await page.mouse.move(b.x + b.width * x, b.y + b.height / 2, { steps: 3 }); await page.mouse.up();
    const a = await tomas(page); expect(new Set(a.map((x) => x.t)).size, "instantes al arrastrar").toBeGreaterThan(5); revisar(a, tabla);
  });
  test(`${view}: a 0,25×, 1× y 1,5× y al volver a empezar, siguen en el mismo cuadro`, async ({ page }) => {
    await servir(page); await abrir(page, view); const tabla = await enPausa(page, N); await page.getByTestId("loop").click();
    for (const v of ["0.25", "1", "1.5"]) {
      await seek(page, v === "0.25" ? 24 : 2); await page.waitForFunction((t) => window.__tomas!.at(-1)?.t === t, v === "0.25" ? 24 : 2); await borrar(page);
      await page.getByTestId(`speed-${v}`).click(); await page.getByTestId("play").click();
      await page.waitForFunction(() => window.__tomas!.some((x, i, a) => i > 0 && x.t < a[i - 1].t - 10) && window.__tomas!.at(-1)!.t > 4); await page.getByTestId("play").click();
      const x = await tomas(page); expect(new Set(x.map((y) => y.video)).size, `cuadros del video a ${v}×`).toBeGreaterThan(8); revisar(x, tabla);
    }
  });
}
test("un video de 24 cuadros por segundo sigue al avatar a 30", async ({ page }) => {
  await servir(page); await abrir(page, "woman", "zzslow"); const T = Number(await page.getByRole("slider", { name: "Position" }).getAttribute("max")) + 1; expect(T).toBe(45);
  const tabla = await enPausa(page, T); revisar(tabla, tabla, 24); expect([tabla[0].video, tabla[T - 1].video]).toEqual([I0, I0 + 35]);
  await borrar(page); await page.getByTestId("play").click(); await page.waitForFunction((n) => window.__tomas!.some((x) => x.t >= n - 1), T); revisar(await tomas(page), tabla, 24);
});
test("empieza cerrado, sigue al cambiar de avatar y se voltea con Mirror", async ({ page }) => {
  const pedidos = await servir(page); await abrir(page, "woman", "zzntsc", false);
  await expect(boton(page)).toHaveAttribute("aria-pressed", "false"); await expect(panel(page)).toHaveCount(0); expect(pedidos.filter((u) => u.endsWith(".mp4")), "sin abrirlo no se pide el video").toEqual([]);
  await boton(page).click(); await expect(panel(page)).toHaveAttribute("data-state", "ready"); await seek(page, 20); await page.waitForFunction(() => window.__tomas!.at(-1)!.t === 20);
  await page.getByTestId("view-select").selectOption("man"); await expect(visor(page)).toHaveAttribute("data-view", "man"); await expect(visor(page)).toHaveAttribute("data-avatar", "ready"); await borrar(page); await page.waitForFunction(() => window.__tomas!.length > 2);
  const h = (await tomas(page)).at(-1)!; expect([h.t, h.video, h.espejo]).toEqual([20, I0 + 20, false]); expect(pedidos.filter((u) => u.endsWith(".mp4"))).toHaveLength(1);
  await page.getByTestId("mirror").click(); await page.waitForFunction(() => window.__tomas!.at(-1)!.espejo); expect((await tomas(page)).at(-1)!.video).toBe(I0 + 20);
  await boton(page).click(); await expect(panel(page)).toHaveCount(0);
});
test("si el video no abre, lo dice y deja reintentar; el avatar sigue", async ({ page }) => {
  await servir(page, "falta"); await abrir(page, "woman", "zzntsc", false); await boton(page).click();
  await expect(panel(page)).toHaveAttribute("data-state", "error"); await expect(panel(page).getByRole("alert")).toContainText("The video couldn't load."); await expect(visor(page)).toHaveAttribute("data-avatar", "ready");
  await panel(page).getByRole("button", { name: "Retry" }).click(); await expect(panel(page)).toHaveAttribute("data-state", "ready");
});
test("sin video en esta máquina no hay botón", async ({ page }) => {
  await servir(page, "sin indice"); await abrir(page, "woman", "zzntsc", false); await page.waitForTimeout(500); await expect(boton(page)).toHaveCount(0);
  await page.unroute("**/avatars/private/video/**"); await servir(page); await page.goto("/words?w=LP:zznovideo&debug=1"); await expect(page.getByTestId("player-label")).toContainText("zznovideo"); await page.waitForTimeout(500); await expect(boton(page)).toHaveCount(0);
});
for (const width of [860, 360]) test(`accesible con el video abierto, a ${width} px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 760 }); await servir(page); await abrir(page);
  await expect(panel(page).getByRole("img", { name: /Reference video/ })).toBeVisible(); const b = (await boton(page).boundingBox())!; expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "nada se sale por el lado").toBeLessThanOrEqual(0);
  const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); expect(res.violations.map((x) => `${x.id}: ${x.nodes[0]?.target.join(" ")}`)).toEqual([]);
  await boton(page).focus(); await page.keyboard.press("Enter"); await expect(panel(page)).toHaveCount(0);
});
