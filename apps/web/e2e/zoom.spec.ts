import type { Page } from "@playwright/test";
import { conVista, expect, PALABRA, test } from "./avatars";
import { seek, silueta } from "./pixels";

/**
 * Zoom de manos (I8, T17; criterios en D-I8-61) en la página de verdad: encuadre, vistas, avance de un cuadro y cambio de avatar, con ratón, táctil
 * y teclado. Con `?debug=1` el reproductor avisa de cada cuadro dibujado y aquí se proyectan los huesos con las matrices de su cámara: no se usa
 * ningún cálculo de la cámara. El encuadre de todas las señas lo mide tools/audit/encuadre.mjs; esto comprueba que la app usa esa cámara.
 */
interface Cuadro { t: number; peor: number; /** de la cámara a la mano, en el mundo */ dir: number[]; alto: number; sides: string[]; alone: boolean; pos: number[]; zoom: number; ejes: { dedos: number[]; palma: number[]; pulgar: number[] } }
// ventana pequeña: sin GPU, dibujar es lo que más tarda. Independientes entre sí: con `--workers=3` van a la vez
test.describe.configure({ mode: "parallel" });
test.use({ viewport: { width: 860, height: 640 } });
declare global { interface Window { __cuadros?: Cuadro[] } }

const visor = (page: Page) => page.getByTestId("sign-player"), recuadro = (page: Page) => page.getByTestId("hand-zoom"), camara = (page: Page) => page.getByTestId("hand-camera");
const listo = (page: Page) => expect(visor(page)).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
const posicion = (page: Page) => page.getByRole("slider", { name: "Position" });

/** antes de abrir la página: guarda, por cada cuadro dibujado, dónde caen las yemas y la muñeca y hacia dónde miran la cámara y la mano */
async function espiar(page: Page) {
  await page.addInitScript(() => {
    const D = ["Thumb", "Index", "Middle", "Ring", "Little"], out: Cuadro[] = []; window.__cuadros = out;
    type M = { elements: number[]; clone: () => M; invert: () => M; multiply: (m: M) => M }; type At = { count: number; getComponent: (i: number, k: number) => number };
    type O = { name: string; isBone?: boolean; isSkinnedMesh?: boolean; matrixWorld: M; bindMatrix: M; skeleton: { bones: O[]; boneInverses: M[] }; geometry: { getAttribute: (n: string) => At }; traverse: (f: (o: O) => void) => void };
    const resta = (a: number[], b: number[]) => a.map((x, k) => x - b[k]), n = (a: number[]) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, cruz = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const por = (m: number[], p: number[]) => [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * p[3]);
    let raiz: O | null = null, B = new Map<string, O>(), hijos = 0, yema = new Map<string, number[]>();
    // la yema, en los ejes de la última falange: sigue su dirección en la pose de enlace, hasta donde acaba la piel o 0,9 veces la falange anterior, lo que llegue más lejos.
    // Prolongar la falange anterior no vale: con la última articulación doblada (la C), ese punto queda fuera del dedo
    const yemas = (root: O) => { const out = new Map<string, number[]>(); root.traverse((m) => { if (!m.isSkinnedMesh || /_(outline|zoom)$/.test(m.name)) return;
      const { bones, boneInverses: I } = m.skeleton, pos = m.geometry.getAttribute("position"), si = m.geometry.getAttribute("skinIndex"), sw = m.geometry.getAttribute("skinWeight");
      for (const s of ["left", "right"]) for (const d of D) {
        const ib = bones.findIndex((b) => b.name === `${s}${d}Distal`), ia = bones.findIndex((b) => b.name === `${s}${d}${d === "Thumb" ? "Proximal" : "Intermediate"}`); if (ib < 0 || ia < 0) continue;
        const a = I[ib].clone().multiply(I[ia].clone().invert()).elements.slice(12, 15), l = Math.hypot(...a), dir = a.map((x) => -x / l), T = I[ib].clone().multiply(m.bindMatrix).elements; let far = l * 0.9;
        for (let i = 0; i < pos.count; i++) for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === ib && sw.getComponent(i, k) > 0.5) { const v = por(T, [0, 1, 2].map((c) => pos.getComponent(i, c)).concat(1)); far = Math.max(far, v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]); }
        const v = dir.map((x) => x * far), y = out.get(`${s}${d}`); if (!y || Math.hypot(...y) < far) out.set(`${s}${d}`, v);
      } }); return out; };
    (window as unknown as { __signsealZoom: unknown }).__signsealZoom = { onFrame(f: { t: number; camera: { matrixWorldInverse: M; projectionMatrix: M; matrixWorld: M; zoom: number }; root: O & { children: unknown[] }; sides: string[]; alone: boolean }) {
      if (!f.root.children.length) return;               // todavía se ve la figura simple de ?debug=1
      if (raiz !== f.root || hijos !== (f.root.children[0] as { id: number }).id) { raiz = f.root; hijos = (f.root.children[0] as { id: number }).id; B = new Map(); f.root.traverse((o) => { if (o.isBone) B.set(o.name, o); }); yema = yemas(f.root); }
      const P = (x: string) => B.get(x)!.matrixWorld.elements.slice(12, 15), C = f.camera.matrixWorld.elements; let peor = 0, y0 = 9, y1 = -9;
      for (const s of f.sides) {
        for (const p of [P(`${s}Hand`), ...D.map((d) => por(B.get(`${s}${d}Distal`)!.matrixWorld.elements, [...yema.get(`${s}${d}`)!, 1]).slice(0, 3))]) { const v = por(f.camera.projectionMatrix.elements, por(f.camera.matrixWorldInverse.elements, [...p, 1])), x = v[0] / v[3], y = v[1] / v[3]; peor = Math.max(peor, Math.abs(x), Math.abs(y)); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      }
      const g = f.sides[0], w = P(`${g}Hand`), dedos = n(resta(P(`${g}MiddleProximal`), w)), lado = resta(P(`${g}IndexProximal`), P(`${g}LittleProximal`)), palma = n(cruz(lado, dedos)).map((x) => (g === "right" ? x : -x)), e = lado[0] * dedos[0] + lado[1] * dedos[1] + lado[2] * dedos[2];
      out.push({ t: f.t, peor, alto: (y1 - y0) / 2, dir: n([C[8], C[9], C[10]]), pos: [C[12], C[13], C[14]], zoom: f.camera.zoom, sides: f.sides, alone: f.alone, ejes: { dedos, palma, pulgar: n(resta(lado, dedos.map((x) => x * e))) } });
      if (out.length > 20000) out.shift();
    } };
  });
}
const borrar = (page: Page) => page.evaluate(() => { window.__cuadros!.length = 0; });
/** el último cuadro dibujado, después de que lo pedido haya llegado a la pantalla */
const ahora = async (page: Page): Promise<Cuadro> => { await borrar(page); await page.waitForFunction(() => window.__cuadros!.length > 2); return page.evaluate(() => window.__cuadros!.at(-1)!); };
const punto = (a: number[], b: number[]) => a.reduce((s, x, k) => s + x * b[k], 0), grados = (a: number[], b: number[]) => (Math.acos(Math.min(1, Math.max(-1, punto(a, b)))) * 180) / Math.PI;

/** ¿hay algo dibujado en el marco de la rejilla? (el píxel del canto se mezcla con el fondo de la página y no cuenta) */
const enBorde = (f: boolean[][]) => f[0].some(Boolean) || f[47].some(Boolean) || f.some((r) => r[0] || r[47]);

async function abrir(page: Page, ruta: string, view = "woman", quieto = true) {
  if (quieto) await page.emulateMedia({ reducedMotion: "reduce" });
  await espiar(page); await conVista(page, view); await page.goto(`${ruta}${ruta.includes("?") ? "&" : "?"}debug=1`); await listo(page);
  await expect(recuadro(page).locator("canvas")).toBeVisible();
}

// una palabra en Words (con el cuerpo detrás) y un deletreo (solo la mano), al derecho y a la velocidad más alta
for (const view of ["woman", "man"] as const) for (const ruta of [PALABRA, "/spelling/words"]) test(`encuadre ${view} ${ruta.split("?")[0]}: yemas y muñeca dentro en cada cuadro, parado y reproduciendo`, async ({ page }) => {
  await abrir(page, ruta, view);
  const max = Number(await posicion(page).getAttribute("max")); await borrar(page);
  for (let k = 0; k <= 8; k++) { const i = Math.round((max * k) / 8); await seek(page, i); await page.waitForFunction((t) => window.__cuadros!.some((c) => c.t === t), i); }
  for (const v of ["side", "palm", "back", "top", "front"]) { await page.getByTestId(`hand-view-${v}`).click(); await ahora(page); }
  const parado = await page.evaluate(() => window.__cuadros!.map(({ t, peor }) => ({ t, peor })));
  await seek(page, 0); await page.waitForFunction(() => window.__cuadros!.at(-1)!.t === 0); await borrar(page); await page.getByTestId("speed-1.5").click(); await page.getByTestId("play").click();
  await page.waitForFunction((n) => window.__cuadros!.some((c) => c.t >= n - 1), max, { timeout: 90_000 });
  const c = await page.evaluate(() => window.__cuadros!.map(({ t, peor }) => ({ t, peor })));
  expect(new Set(c.map((x) => x.t)).size, "cuadros distintos reproducidos").toBeGreaterThan(10);
  expect([...parado, ...c].filter((x) => !(x.peor <= 1))).toEqual([]);
});

test("vistas: Front mira a quien seña, y Side, Palm, Back y Top salen de la orientación de la mano", async ({ page }) => {
  await abrir(page, "/spelling");
  const max = Number(await posicion(page).getAttribute("max"));
  for (const f of [0.1, 0.8]) {
    await seek(page, Math.round(max * f));
    for (const v of ["front", "side", "palm", "back", "top"] as const) {
      await page.getByTestId(`hand-view-${v}`).click();
      await expect(page.getByTestId(`hand-view-${v}`)).toHaveAttribute("aria-pressed", "true");
      const c = await ahora(page), eje = { front: [0, 0, 1], side: c.ejes.pulgar, palm: c.ejes.palma, back: c.ejes.palma.map((x) => -x), top: c.ejes.dedos }[v];
      expect(grados(c.dir, eje), `${v} en ${f}`).toBeLessThanOrEqual(2); expect(c.peor).toBeLessThanOrEqual(1);
    }
  }
});

test("Words: de frente se ve el cuerpo; desde otra vista, solo las manos y enteras", async ({ page }) => {
  await abrir(page, PALABRA); await seek(page, Math.round(Number(await posicion(page).getAttribute("max")) / 2));
  const lienzo = recuadro(page).locator("canvas"), lleno = async () => { const s = await silueta(page, lienzo); return { n: s.filas.flat().filter(Boolean).length / 48 ** 2, borde: enBorde(s.filas) }; };
  expect((await ahora(page)).alone).toBe(false); const cuerpo = await lleno();
  await page.getByTestId("hand-view-palm").click(); expect((await ahora(page)).alone).toBe(true); const mano = await lleno();
  expect(mano.n).toBeGreaterThan(0.03); expect(mano.n).toBeLessThan(cuerpo.n);
  expect(mano.borde, "ninguna parte de la mano toca el borde").toBe(false);
});

test("Spelling: solo la mano, también con los avatares públicos (H8)", async ({ page }) => {
  await abrir(page, "/spelling/words"); await seek(page, 30);
  expect((await ahora(page)).alone).toBe(true);
  const s = await silueta(page, recuadro(page).locator("canvas")), n = s.filas.flat().filter(Boolean).length / 48 ** 2;
  expect(n).toBeGreaterThan(0.05); expect(n, "el cuerpo no se ve").toBeLessThan(0.5);
  expect(enBorde(s.filas), "ninguna parte de la mano toca el borde").toBe(false);
});

test("avance de un cuadro con botones y teclado, y velocidades hasta 1,5×", async ({ page }) => {
  await abrir(page, PALABRA); await seek(page, 10); await expect(posicion(page)).toHaveValue("10");
  await page.getByTestId("next-frame").click(); await expect(posicion(page)).toHaveValue("11"); expect((await ahora(page)).t).toBe(11);
  await page.getByTestId("prev-frame").click(); await page.getByTestId("prev-frame").click(); await expect(posicion(page)).toHaveValue("9");
  await page.getByTestId("next-frame").focus();
  for (const _ of [1, 2, 3]) await page.keyboard.press("."); await expect(posicion(page)).toHaveValue("12");
  await page.keyboard.press(","); await expect(posicion(page)).toHaveValue("11");
  // cinco toques seguidos, más rápido que la pantalla
  await page.getByTestId("next-frame").evaluate((b: HTMLElement) => { for (let i = 0; i < 5; i++) b.click(); }); await expect(posicion(page)).toHaveValue("16");
  // reproduciendo, avanzar un cuadro pausa en un cuadro entero; los extremos no se pasan
  await page.getByTestId("play").click(); await expect(visor(page)).toHaveAttribute("data-playing", "1"); await page.waitForTimeout(300);
  await page.getByTestId("next-frame").click(); await expect(visor(page)).toHaveAttribute("data-playing", "0"); const t = (await ahora(page)).t; expect(t).toBe(Math.round(t));
  await seek(page, 0); await page.getByTestId("prev-frame").click(); await expect(posicion(page)).toHaveValue("0");
  const max = (await posicion(page).getAttribute("max"))!; await seek(page, Number(max)); await page.getByTestId("next-frame").click(); await expect(posicion(page)).toHaveValue(max);
  // el paso por keyframes sigue
  await seek(page, 0); await page.getByTestId("next-key").click(); await expect.poll(async () => Number(await posicion(page).inputValue())).toBeGreaterThan(0);
  await expect(page.getByTestId("speed").getByRole("radio")).toHaveText(["0.25×", "0.5×", "0.75×", "1×", "1.25×", "1.5×"]);
});

test("ratón: arrastrar gira, Shift y el botón derecho desplazan, la rueda acerca y Follow hand vuelve", async ({ page }) => {
  await abrir(page, "/spelling/words"); await seek(page, 30); await recuadro(page).evaluate((e) => e.scrollIntoView({ block: "center" }));
  const b = (await recuadro(page).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2, a = await ahora(page);
  const arrastrar = async (dx: number, dy: number, button: "left" | "right" = "left") => { await page.mouse.move(x, y); await page.mouse.down({ button }); await page.mouse.move(x + dx, y + dy, { steps: 5 }); await page.mouse.up({ button }); return ahora(page); };
  const g = await arrastrar(-80, 0);
  expect(grados(g.dir, a.dir)).toBeGreaterThan(20); expect(g.dir[0], "arrastrar a la izquierda lleva la cámara a la derecha").toBeGreaterThan(0.2); expect(g.peor, "girar no saca los dedos").toBeLessThanOrEqual(1);
  await expect(camara(page)).toHaveAttribute("data-following", "0"); await page.getByTestId("hand-follow").click(); await expect(camara(page)).toHaveAttribute("data-following", "1");
  expect(grados((await ahora(page)).dir, a.dir)).toBeLessThan(0.1);
  await page.keyboard.down("Shift"); const m = await arrastrar(60, 0); await page.keyboard.up("Shift");
  expect(grados(m.dir, a.dir)).toBeLessThan(0.1); expect(a.pos[0] - m.pos[0], "la mano sigue al ratón").toBeGreaterThan(0.01);
  await page.getByTestId("hand-follow").click(); const d = await arrastrar(0, 60, "right"); expect(d.pos[1] - a.pos[1]).toBeGreaterThan(0.01);
  await page.getByTestId("hand-follow").click(); await page.mouse.move(x, y); await page.mouse.wheel(0, -300); const z = await ahora(page); expect(z.zoom).toBeGreaterThan(1.3); expect(z.alto).toBeGreaterThan(a.alto * 1.3);
  await page.getByTestId("hand-follow").click(); const f = await ahora(page); expect(f.zoom).toBe(1); expect(f.pos.map((q, k) => Math.abs(q - a.pos[k])).every((q) => q < 1e-3)).toBe(true);
});

test("teclado: girar, desplazar, acercar, elegir vista y volver, sin mover la reproducción", async ({ page }) => {
  await abrir(page, "/spelling/words"); await seek(page, 30); await expect(posicion(page)).toHaveValue("30"); const a = await ahora(page);
  await recuadro(page).focus(); await expect(recuadro(page)).toBeFocused();
  await page.keyboard.press("ArrowRight"); expect((await ahora(page)).dir[0]).toBeGreaterThan(0.2);
  await page.keyboard.press("0"); await expect(camara(page)).toHaveAttribute("data-following", "1");
  await page.keyboard.press("Shift+ArrowRight"); expect((await ahora(page)).pos[0]).toBeGreaterThan(a.pos[0] + 0.005);
  await page.keyboard.press("0"); await page.keyboard.press("+"); expect((await ahora(page)).zoom).toBeCloseTo(1.25, 5); await page.keyboard.press("-"); await expect(camara(page)).toHaveAttribute("data-following", "1");
  await page.keyboard.press("3"); await expect(camara(page)).toHaveAttribute("data-view", "palm"); const p = await ahora(page); expect(grados(p.dir, p.ejes.palma)).toBeLessThanOrEqual(2);
  await expect(posicion(page), "las flechas del recuadro no mueven la seña").toHaveValue("30");
  // y todo lo que se arrastra se puede hacer con botones: girar, desplazar y acercar
  await page.getByTestId("hand-view-front").press("Enter"); await page.getByTestId("hand-up").press("Enter"); expect((await ahora(page)).dir[1]).toBeGreaterThan(0.2);
  await page.getByTestId("hand-follow").press("Enter"); await page.getByTestId("hand-move").press("Enter"); await page.getByTestId("hand-right").press("Enter"); expect((await ahora(page)).pos[0]).toBeGreaterThan(a.pos[0] + 0.005);
  await page.getByTestId("hand-zoom-in").press("Enter"); expect((await ahora(page)).zoom).toBeCloseTo(1.25, 5);
});

test.describe("táctil", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("un dedo gira, dos desplazan y acercan, y los botones responden al toque", async ({ page }) => {
    await abrir(page, "/spelling/words"); await seek(page, 30); await recuadro(page).evaluate((e) => e.scrollIntoView({ block: "center" }));
    const b = (await recuadro(page).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2, a = await ahora(page), cdp = await page.context().newCDPSession(page);
    expect(a.peor, "cabe en la pantalla de un móvil").toBeLessThanOrEqual(1);
    const dedos = async (pasos: [number, number][][]) => { for (const [i, p] of pasos.entries()) await cdp.send("Input.dispatchTouchEvent", { type: i ? "touchMove" : "touchStart", touchPoints: p.map(([dx, dy], id) => ({ x: x + dx, y: y + dy, id })) }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); return ahora(page); };
    const scroll = await page.evaluate(() => scrollY);
    const g = await dedos([[[0, 0]], [[-30, 0]], [[-60, 0]]]); expect(g.dir[0]).toBeGreaterThan(0.2); expect(g.zoom).toBe(1); expect(await page.evaluate(() => scrollY), "la página no se desplaza").toBe(scroll);
    await page.getByTestId("hand-follow").tap(); await expect(camara(page)).toHaveAttribute("data-following", "1");
    const p = await dedos([[[-20, 0], [20, 0]], [[-40, 0], [40, 0]], [[-60, 0], [60, 0]]]); expect(p.zoom).toBeGreaterThan(2); expect(grados(p.dir, a.dir)).toBeLessThan(0.1);
    await page.getByTestId("hand-follow").tap();
    const m = await dedos([[[-20, 0], [20, 0]], [[0, 0], [40, 0]], [[20, 0], [60, 0]]]); expect(a.pos[0] - m.pos[0]).toBeGreaterThan(0.005);
    await page.getByTestId("hand-view-back").tap(); const v = await ahora(page); expect(grados(v.dir, v.ejes.palma.map((q) => -q))).toBeLessThanOrEqual(2);
    await page.getByTestId("next-frame").tap(); await expect(posicion(page)).toHaveValue("31");
    // los botones de la cámara se pueden tocar con el dedo
    for (const el of await camara(page).locator("button").all()) { const q = (await el.boundingBox())!; expect(Math.min(q.width, q.height), (await el.textContent()) ?? "").toBeGreaterThanOrEqual(44); }
  });
});

test("cambiar de Woman a Man conserva tiempo, velocidad, pausa y vista", async ({ page }) => {
  await abrir(page, PALABRA); await seek(page, 14); await expect(posicion(page)).toHaveValue("14");
  await page.getByTestId("speed-0.5").click(); await page.getByTestId("hand-view-side").click(); await recuadro(page).focus(); await page.keyboard.press("ArrowUp"); await page.keyboard.press("+");
  const lienzo = visor(page).locator("canvas").first(); await page.getByRole("button", { name: "Rotate right" }).click(); const w = await ahora(page);
  await page.getByTestId("view-select").selectOption("man"); await expect(visor(page)).toHaveAttribute("data-view", "man"); await listo(page); const m = await ahora(page);
  await expect(posicion(page)).toHaveValue("14"); expect(m.t).toBe(14); await expect(visor(page)).toHaveAttribute("data-playing", "0"); await expect(page.getByTestId("speed-0.5")).toHaveAttribute("aria-checked", "true");
  await expect(camara(page)).toHaveAttribute("data-view", "side"); expect(m.zoom).toBeCloseTo(1.25, 5);
  // el mismo giro sobre la vista: la cámara queda igual de inclinada respecto al lado del pulgar
  expect(Math.abs(grados(m.dir, m.ejes.pulgar) - grados(w.dir, w.ejes.pulgar))).toBeLessThan(1); expect(grados(m.dir, m.ejes.pulgar)).toBeGreaterThan(10);
  expect(await lienzo.isVisible()).toBe(true);
  // reproduciendo: el tiempo espera a que el avatar se vea y sigue desde ahí, a la misma velocidad
  await page.getByTestId("loop").click(); await page.getByTestId("play").click(); await page.waitForTimeout(200);
  const antes = (await ahora(page)).t; await borrar(page); await page.getByTestId("view-select").selectOption("woman"); await expect(visor(page)).toHaveAttribute("data-view", "woman"); await listo(page);
  await page.waitForFunction(() => window.__cuadros!.length > 3); await expect(visor(page)).toHaveAttribute("data-playing", "1");
  // sin saltos: entre un cuadro dibujado y el siguiente no pasan más de 0,1 s de reloj, también con el cambio en medio
  const ts = [antes, ...(await page.evaluate(() => window.__cuadros!.map((c) => c.t)))], salto = ts.slice(1).map((t, i) => t - ts[i]).filter((d) => d > 0); expect(Math.max(...salto)).toBeLessThan(0.1 * 30 * 0.5 + 3);
});

test("cambiar dos veces antes de que cargue deja el avatar pedido al final", async ({ page }) => {
  await abrir(page, PALABRA); let suelta = () => {}; const espera = new Promise<void>((r) => { suelta = r; });
  await page.route(/(avatar_asl_hombre_r4b|man_comic)\.glb/, async (r) => { if (r.request().method() === "GET") await espera; await r.continue(); });
  await page.getByTestId("view-select").selectOption("man"); await expect(visor(page)).toHaveAttribute("data-avatar", "loading");
  await page.getByTestId("view-select").selectOption("woman"); await listo(page);
  const llega = page.waitForResponse(/(avatar_asl_hombre_r4b|man_comic)\.glb/); suelta(); await llega; await page.waitForTimeout(1500);
  await expect(visor(page)).toHaveAttribute("data-view", "woman"); await expect(visor(page)).toHaveAttribute("data-avatar", "ready"); expect((await ahora(page)).peor).toBeLessThanOrEqual(1);
});
