import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { conVista, expect, test } from "./avatars";
import { grabar, pasos } from "./manos";

/**
 * Recuadro ajustable y estados de la cámara (M04). La cámara es un lienzo dibujado con el tamaño que pida cada prueba, y la mano, 21
 * puntos sintéticos que ocupan el lugar de la respuesta de MediaPipe: todo lo demás (rejilla, recuadro, M1 y pantalla) es lo real.
 */
interface Camara { w: number; h: number; id: string }
type Punto = [number, number];
type Ventana = Window & { __mano: number[] | null; __marca: Punto | null; __camara: Camara; __alfabeto?: { letra: string; mano: number[][]; ancho: number; alto: number }[] };
const HD: Camara = { w: 960, h: 540, id: "cam-a" }, SD: Camara = { w: 640, h: 480, id: "cam-a" }, VERTICAL: Camara = { w: 540, h: 960, id: "cam-a" };

async function preparar(page: Page, camara: Camara, ajustes: Record<string, unknown> = {}) {
  await conVista(page, "skeleton", ajustes);
  await page.addInitScript((cam) => {
    // sin avatar: sin tarjeta gráfica, dibujarlo deja la cámara en 4 a 8 cuadros por segundo, y la rejilla da por perdida la mano tras un hueco de 250 ms
    const contexto = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, ...x: unknown[]) { return /webgl/.test(k) ? null : (contexto as (...a: unknown[]) => unknown).call(this, k, ...x); } as typeof contexto;
    const V = window as unknown as Ventana; V.__mano = null; V.__marca = null; V.__camara = JSON.parse(sessionStorage.getItem("camara") ?? "null") ?? cam;
    navigator.mediaDevices.getUserMedia = async () => {
      const { w, h, id } = V.__camara, c = document.createElement("canvas"), g = c.getContext("2d")!; c.width = w; c.height = h;
      const pintar = () => {
        g.fillStyle = "#888"; g.fillRect(0, 0, w, h);
        if (V.__marca) { g.fillStyle = "#f0f"; g.beginPath(); g.arc(V.__marca[0] * w, V.__marca[1] * h, Math.min(w, h) * 0.02, 0, 7); g.fill(); }
      };
      pintar(); setInterval(pintar, 33);
      const s = c.captureStream(30);
      for (const t of s.getTracks()) t.getSettings = () => ({ deviceId: id, width: w, height: h, frameRate: 30 });
      return s;
    };
    // MediaPipe carga de verdad, pero no recibe los cuadros: la respuesta es la mano sintética. Así la prueba no depende de lo rápida que vaya la máquina
    // D-ML-15: el motor recorta alrededor del recuadro. Como el detector de verdad, el simulado solo ve lo que hay en la parte que recibe
    const partes = new WeakMap<ImageBitmap, number[]>(), crear = window.createImageBitmap.bind(window) as (...a: unknown[]) => Promise<ImageBitmap>;
    window.createImageBitmap = (async (...a: unknown[]) => { const b = await crear(...a), v = a[0]; if (v instanceof HTMLVideoElement && typeof a[1] === "number") partes.set(b, [a[1] / v.videoWidth, (a[2] as number) / v.videoHeight, (a[3] as number) / v.videoWidth, (a[4] as number) / v.videoHeight]); return b; }) as typeof createImageBitmap;
    window.Worker = class extends Worker {
      private vision: boolean;
      constructor(u: string | URL, o?: WorkerOptions) { super(u, o); this.vision = o?.name === "vision"; }
      postMessage(m: { type: string; bitmap?: ImageBitmap; seq?: number; ts?: number; w?: number; h?: number }, t?: Transferable[] | StructuredSerializeOptions) {
        if (!this.vision || m.type !== "frame") return super.postMessage(m, t as Transferable[]);
        const [x, y, w, h] = partes.get(m.bitmap!) ?? [0, 0, 1, 1]; m.bitmap!.close();
        let hand = V.__mano ? Float32Array.from(V.__mano, (v, i) => (i % 3 === 0 ? (v - x) / w : i % 3 === 1 ? (v - y) / h : v / w)) : new Float32Array(63).fill(NaN);
        if (hand[27] < 0 || hand[27] > 1 || hand[28] < 0 || hand[28] > 1) hand = new Float32Array(63).fill(NaN);
        setTimeout(() => this.dispatchEvent(new MessageEvent("message", { data: { type: "landmarks", seq: m.seq, ts: m.ts, w: m.w, h: m.h, ms: 1, hand, handLabel: hand[0] === hand[0] ? "Right" : null } })), 5);
      }
    };
  }, camara);
}
const escenario = (page: Page) => page.getByTestId("camera-stage"), letrero = (page: Page) => page.getByTestId("stage-state"), marco = (page: Page) => page.getByTestId("state-frame");
async function abrir(page: Page, ruta = "/practice/letters?letter=F") {
  await page.goto(ruta);
  await expect(letrero(page)).toBeVisible({ timeout: 90_000 });
  await expect(page.getByTestId("adjust-box")).toBeVisible();
}
const caja = async (l: Locator) => (await l.boundingBox())!;
/** el recuadro, en px del escenario */
async function recuadro(page: Page) { const e = await caja(escenario(page)), r = await caja(marco(page)); return { x: r.x - e.x, y: r.y - e.y, w: r.width, h: r.height, W: e.width, H: e.height }; }
type Recuadro = Awaited<ReturnType<typeof recuadro>>;
const igual = (a: Recuadro, b: Recuadro, tol = 1) => { for (const k of ["x", "y", "w", "h"] as const) expect(Math.abs(a[k] - b[k]), `${k}: ${a[k]} y ${b[k]}`).toBeLessThanOrEqual(tol); };
/** Punto de la pantalla → punto de la cámara. Escrito aparte de `lib/roi.ts` y comprobado con la marca que de verdad pinta el navegador. */
function aCamara([px, py]: Punto, W: number, H: number, c: Camara, espejo: boolean): Punto {
  const s = Math.max(W / c.w, H / c.h), dx = (px - W / 2) / s;
  return [0.5 + (espejo ? -dx : dx) / c.w, 0.5 + (py - H / 2) / s / c.h];
}
/** la mano real de esa letra (alfabeto.json), del tamaño pedido en alturas del cuadro y con el centro de la palma en `p` */
async function ponerMano(page: Page, p: Punto | null, letra = "F", alto = 0.3) {
  await page.evaluate(async ([p, letra, alto]) => {
    const V = window as unknown as Ventana;
    if (!p) { V.__mano = null; return; }
    V.__alfabeto ??= await (await fetch("/artifacts/modelos-v1.0.1/datos/alfabeto.json")).json();
    const { mano, ancho, alto: H0 } = V.__alfabeto!.find((x) => x.letra === letra)!, { w, h } = V.__camara, a0 = ancho / H0, a = w / h;
    const M = mano.map(([x, y, z]) => [x * a0, y, z * a0]), ys = M.map((m) => m[1]), k = alto / (Math.max(...ys) - Math.min(...ys));
    const palma = [0, 1].map((c) => [0, 5, 9, 13, 17].reduce((s, i) => s + M[i][c], 0) / 5);
    V.__mano = M.flatMap(([x, y, z]) => [p[0] + ((x - palma[0]) * k) / a, p[1] + (y - palma[1]) * k, (z * k) / a]);
  }, [p, letra, alto] as const);
}
/** centro de la marca en una captura del escenario, en px de pantalla */
async function verMarca(page: Page): Promise<Punto | null> {
  const png = (await escenario(page).screenshot()).toString("base64");
  return page.evaluate(async (s) => {
    const b = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))])), c = new OffscreenCanvas(b.width, b.height), g = c.getContext("2d")!; g.drawImage(b, 0, 0);
    const d = g.getImageData(0, 0, b.width, b.height).data; let n = 0, x = 0, y = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 90 && d[i + 2] > 200) { n++; x += (i / 4) % b.width; y += Math.floor(i / 4 / b.width); }
    return n > 20 ? [x / n + 0.5, y / n + 0.5] as [number, number] : null;
  }, png);
}

for (const [nombre, camara] of [["16:9", HD], ["4:3", SD], ["vertical", VERTICAL]] as const) for (const espejo of [true, false]) {
  test(`lo que se ve es lo que cuenta: cámara ${nombre}, ${espejo ? "con" : "sin"} espejo`, async ({ page }) => {
    await preparar(page, camara, { mirrorView: espejo });
    await abrir(page);
    const r = await recuadro(page), mx = r.w * 0.075, my = r.h * 0.075, cx = r.x + r.w / 2, cy = r.y + r.h / 2, D = 5;
    for (const [v, lo] of [[r.x, 0], [r.y, 0], [r.W - r.x - r.w, 0], [r.H - r.y - r.h, 0]]) expect(v).toBeGreaterThanOrEqual(lo - 0.5);       // entero a la vista
    // 5 px dentro del borde dibujado y 5 px más allá del 15 % de margen, por los cuatro lados
    const puntos: [Punto, boolean][] = [[[cx, cy], true], [[r.x + D, cy], true], [[r.x + r.w - D, cy], true], [[cx, r.y + D], true], [[cx, r.y + r.h - D], true],
      [[r.x - mx - D, cy], false], [[r.x + r.w + mx + D, cy], false], [[cx, r.y - my - D], false], [[cx, r.y + r.h + my + D], false]];
    // para ver la marca, sin nada encima
    const sinCapas = (on: boolean) => escenario(page).evaluate((e, on) => { for (const x of e.children) if (x.tagName !== "VIDEO") (x as HTMLElement).style.opacity = on ? "0" : ""; }, on);
    let vistas = 0;
    for (const [p, dentro] of puntos) {
      const c = aCamara(p, r.W, r.H, camara, espejo);
      if (c[0] < 0 || c[0] > 1 || c[1] < 0 || c[1] > 1) continue;
      await page.evaluate((m) => { (window as unknown as Ventana).__marca = m; }, c);
      await ponerMano(page, c);
      await expect(escenario(page), `${p.map(Math.round)} px`).toHaveAttribute("data-seen", dentro ? "in" : "outside", { timeout: 10_000 });
      // M06: antes de empezar ya no dice "You're well framed", sino cómo se empieza; eso se lee también sin ninguna mano, y por eso se mira `data-seen`
      await expect(letrero(page)).toHaveText(dentro ? "Show an open hand to start" : "Your hand is outside the box");
      if (p[0] < 12 || p[1] < 12 || p[0] > r.W - 12 || p[1] > r.H - 12) continue;                                                             // la marca quedaría cortada
      await sinCapas(true);
      let m: Punto | null = null;
      await expect.poll(async () => { m = await verMarca(page); return m ? Math.hypot(m[0] - p[0], m[1] - p[1]) : 99; }, { timeout: 10_000 }).toBeLessThan(2);
      await sinCapas(false); vistas++;
      if (dentro) expect(m![0] > r.x && m![0] < r.x + r.w && m![1] > r.y && m![1] < r.y + r.h).toBe(true);
      else expect(m![0] > r.x && m![0] < r.x + r.w && m![1] > r.y && m![1] < r.y + r.h).toBe(false);
    }
    expect(vistas).toBeGreaterThanOrEqual(camara === VERTICAL ? 4 : 6);        // la vertical se ve recortada: el recuadro ocupa casi todo el alto
  });
}

test("la letra correcta cuenta dentro del recuadro; fuera no, y dice por qué", async ({ page }) => {
  await preparar(page, HD);
  await abrir(page);
  const r = await recuadro(page), dentro = aCamara([r.x + r.w / 2, r.y + r.h / 2], r.W, r.H, HD, true);
  await ponerMano(page, [0.85, 0.5]);                                          // el otro lado de la cámara
  await expect(letrero(page)).toHaveText("Your hand is outside the box");
  await page.getByTestId("start").click();
  await expect(page.getByText("so it doesn't count", { exact: false })).toBeVisible();
  await page.waitForTimeout(1500); await expect(page.getByTestId("session-progress")).toHaveText("1 of 10");
  await grabar(page); await ponerMano(page, dentro);                           // M06: el acierto dura 0,7 s y la siguiente llega sola
  await expect(page.getByTestId("session-progress")).toHaveText("2 of 10");
  expect((await pasos(page)).find((p) => p.estado === "success")).toMatchObject({ letrero: "Got it!", letra: "F" });
  await ponerMano(page, [0.85, 0.5]);
  const fb = page.getByTestId("feedback");
  await expect(fb).toBeVisible({ timeout: 20_000 });
  await page.getByTestId("pause").click();                                     // en pausa, el motivo se queda
  await expect(fb).toHaveAttribute("data-result", "sin_evidencia");
  await expect(fb).toContainText("Your hand was outside the box");
});

test("el recuadro se conserva al recargar, y cada cámara, orientación y mano guarda el suyo", async ({ page }) => {
  await preparar(page, HD);
  const con = async (c: Camara, mano = "right") => {
    await page.evaluate(([c, m]) => {
      sessionStorage.setItem("camara", JSON.stringify(c));
      const s = JSON.parse(localStorage.getItem("signseal.settings.v1")!); s.state.dominantHand = m; localStorage.setItem("signseal.settings.v1", JSON.stringify(s));
    }, [c, mano] as const);
    await abrir(page); return recuadro(page);
  };
  const mover = async (dx: number, dy: number) => {
    await page.getByTestId("adjust-box").click();
    const b = await caja(page.getByTestId("box-move")), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2); await page.mouse.move(x + dx, y + dy); await page.mouse.up();
    await page.getByTestId("box-done").click(); return recuadro(page);
  };
  await page.goto("/practice/letters?letter=F");
  const inicial = await con(HD), a = await mover(-120, -30);
  igual(a, { ...inicial, x: inicial.x - 120, y: inicial.y - 30 });
  await page.reload(); await expect(letrero(page)).toBeVisible({ timeout: 90_000 });
  igual(await recuadro(page), a);
  const otra = { ...HD, id: "cam-b" };
  igual(await con(otra), inicial);                                             // otra cámara: su preajuste
  const b = await mover(-40, 20);
  igual(await con(HD), a);
  igual(await con(otra), b);
  const zurda = await con(HD, "left");
  expect(zurda.x + zurda.w / 2).toBeLessThan(zurda.W / 2); expect(inicial.x + inicial.w / 2).toBeGreaterThan(inicial.W / 2);       // con espejo, cada mano en su lado
  const vertical = await con(VERTICAL); expect(Math.abs(vertical.w - a.w)).toBeGreaterThan(20);
  igual(await con(HD), a);
  // en las otras prácticas con la misma cámara es el mismo
  for (const p of ["/practice/speed", "/practice/spell"]) { await abrir(page, p); igual(await recuadro(page), a); }
  await page.goto("/settings"); await page.getByRole("button", { name: "Reset local data" }).click();
  await abrir(page); igual(await recuadro(page), inicial);
});

const pregunta = (page: Page) => page.getByTestId("box-ask");
test("la primera vez con cada cámara pregunta si la mano cabe; contestada, no vuelve (P-ML-04)", async ({ page }) => {
  await preparar(page, HD);
  const camara = async (c: Camara) => { await page.evaluate((c) => sessionStorage.setItem("camara", JSON.stringify(c)), c); await abrir(page); };
  await abrir(page);
  await expect(pregunta(page)).toContainText("Does your hand fit here?");
  await expect(pregunta(page).getByRole("button")).toHaveText([/Adjust box/, /Looks good/]);
  expect((await new AxeBuilder({ page }).include("[data-testid=box-ask]").analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.reload(); await expect(pregunta(page)).toBeVisible({ timeout: 90_000 });                            // sin contestar, sigue ahí
  await page.getByTestId("box-fits").click(); await expect(pregunta(page)).toHaveCount(0); await expect(page.getByTestId("adjust-box")).toBeFocused();
  for (const ruta of ["/practice/letters", "/practice/speed", "/practice/spell"]) { await abrir(page, ruta); await expect(pregunta(page)).toHaveCount(0); }
  await camara({ ...VERTICAL, id: HD.id }); await expect(pregunta(page)).toHaveCount(0);                         // la misma cámara, girada
  // otra cámara: pregunta, y "Adjust box" también es una respuesta
  await camara({ ...HD, id: "cam-b" }); await expect(pregunta(page)).toBeVisible(); await page.getByTestId("box-ask-adjust").click();
  await expect(page.getByTestId("box-panel")).toBeVisible(); await page.getByTestId("box-done").click(); await expect(pregunta(page)).toHaveCount(0);
  await abrir(page); await expect(pregunta(page)).toHaveCount(0);
  // empezar sin contestar vale como un sí: durante la práctica no estorba
  await camara({ ...HD, id: "cam-c" }); await expect(pregunta(page)).toBeVisible(); await page.getByTestId("start").click(); await expect(pregunta(page)).toHaveCount(0);
  await abrir(page); await expect(pregunta(page)).toHaveCount(0);
});

test("ajustar con mouse: esquinas, tocar otro sitio, preajustes, tamaño y Reset", async ({ page }) => {
  await preparar(page, HD);
  await abrir(page);
  const antes = await recuadro(page);
  await page.getByTestId("adjust-box").click();
  await expect(escenario(page)).toHaveAttribute("data-state", "adjusting");
  const e = await caja(escenario(page));
  for (const c of ["tl", "tr", "bl", "br"]) {                                   // cada esquina mueve sus dos lados y deja quietos los otros
    const a = await recuadro(page), x = e.x + (c[1] === "l" ? a.x : a.x + a.w), y = e.y + (c[0] === "t" ? a.y : a.y + a.h), dx = c[1] === "l" ? -15 : 15, dy = c[0] === "t" ? -12 : 12;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 3 }); await page.mouse.up();
    igual(await recuadro(page), { ...a, x: a.x + (c[1] === "l" ? dx : 0), y: a.y + (c[0] === "t" ? dy : 0), w: a.w + 15, h: a.h + 12 });
  }
  const grande = await recuadro(page);
  await page.mouse.click(e.x + 200, e.y + 180);
  igual(await recuadro(page), { ...grande, x: 200 - grande.w / 2, y: 180 - grande.h / 2 });
  await page.getByTestId("box-smaller").click();
  const chico = await recuadro(page); expect(chico.w).toBeCloseTo(grande.w / 1.15, 0); expect(chico.x + chico.w / 2).toBeCloseTo(200, 0);
  await page.getByTestId("box-webcam").click();
  const webcam = await recuadro(page); expect(webcam.w).toBeLessThan(antes.w); await expect(page.getByTestId("box-webcam")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("box-bigger").click(); await page.getByTestId("box-reset").click();
  igual(await recuadro(page), webcam);                                         // Reset vuelve al preajuste elegido
  for (let i = 0; i < 15; i++) await page.getByTestId("box-smaller").click();   // el mínimo: 25 % del lado menor
  const min = await recuadro(page); expect(min.w).toBeCloseTo(min.H * 0.25, 0); expect(min.h).toBeCloseTo(min.H * 0.25, 0);
  await page.mouse.click(e.x + 8, e.y + 8);                                    // en el rincón: sigue entero
  const rincon = await recuadro(page); expect(Math.abs(rincon.x) + Math.abs(rincon.y)).toBeLessThan(1);
  await page.getByTestId("box-done").click();
  await expect(page.getByTestId("box-panel")).toHaveCount(0);
});

test("ajustar con teclado: flechas mueven, Shift + flechas cambian el tamaño, Escape termina y el foco vuelve", async ({ page }) => {
  await preparar(page, HD);
  await abrir(page);
  await page.getByTestId("adjust-box").focus(); await page.keyboard.press("Enter");
  await expect(page.getByTestId("hand-box")).toBeFocused();
  const a = await recuadro(page), scroll = await page.evaluate(() => scrollY), paso = a.H / 40;
  for (const k of ["ArrowLeft", "ArrowLeft", "ArrowUp"]) await page.keyboard.press(k);
  const b = await recuadro(page); igual(b, { ...a, x: a.x - 2 * paso, y: a.y - paso });
  for (const k of ["Shift+ArrowRight", "Shift+ArrowUp"]) await page.keyboard.press(k);
  igual(await recuadro(page), { ...b, w: b.w + paso, h: b.h - paso });
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
  await expect(page.getByText(/% from the left/)).toHaveCount(1);
  const violaciones = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`);
  expect(violaciones).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("adjust-box")).toBeFocused();
});

test("mientras se ajusta, la práctica está en pausa; al terminar, el intento empieza de nuevo", async ({ page }) => {
  await preparar(page, HD);
  await abrir(page);
  await page.getByTestId("start").click();
  await expect(letrero(page)).toHaveText("Show your hand in the box", { timeout: 10_000 });      // pasó la cuenta: la letra está en marcha
  await page.getByTestId("adjust-box").click();
  await expect(page.getByTestId("start")).toBeDisabled();
  const r = await recuadro(page), dentro = aCamara([r.x + r.w / 2, r.y + r.h / 2], r.W, r.H, HD, true);
  await ponerMano(page, dentro);
  await expect(page.getByTestId("box-hand")).toHaveText("Your hand is in the box.");
  await page.waitForTimeout(7500);                                             // más que el límite de 7 s: ni se acaba el tiempo ni cuenta la letra
  await expect(page.getByTestId("feedback")).toHaveCount(0);
  await expect(page.getByTestId("session-last")).toHaveCount(0);
  await page.getByTestId("box-done").click();
  await expect(escenario(page)).toHaveAttribute("data-state", "count");        // sigue sola, con la misma letra
  await expect(page.getByTestId("session-last")).toHaveText(/^F: \d\.\d s$/);
});

// M08: antes, la palabra empezaba de nuevo. Ahora ajustar es una pausa como las demás: vuelve la cuenta y sigue en la misma letra
test("en Practice words, ajustar en mitad de una palabra sigue en la misma letra", async ({ page }) => {
  await preparar(page, HD);
  await abrir(page, "/practice/spell");
  const r = await recuadro(page), dentro = aCamara([r.x + r.w / 2, r.y + r.h / 2], r.W, r.H, HD, true);
  await page.getByTestId("spell-first").selectOption("CAT");                   // M08: la primera es al azar si no se elige
  await page.getByTestId("start").click();
  await expect(page.getByTestId("target-letter")).toHaveText("C");
  await ponerMano(page, dentro, "C");
  await expect(page.getByTestId("target-letter")).toHaveText("A");
  await page.getByTestId("adjust-box").click(); await ponerMano(page, null);
  await page.getByTestId("box-done").click();
  await expect(escenario(page)).toHaveAttribute("data-state", "count");
  await expect(page.getByTestId("target-letter")).toHaveText("A");
  expect(await page.getByTestId("spell-letters").locator("li").evaluateAll((xs) => xs.map((x) => (x as HTMLElement).dataset.state))).toEqual(["ok", "open", "open"]);
  await expect(letrero(page)).toHaveText("Show your hand in the box");
});

test("con el dedo, en un celular vertical: controles de 48 px y ninguno tapado", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, baseURL }), page = await ctx.newPage();
  await preparar(page, VERTICAL);
  await abrir(page);
  const boton = await caja(page.getByTestId("adjust-box")); expect(Math.min(boton.width, boton.height)).toBeGreaterThanOrEqual(48);
  await page.getByTestId("adjust-box").tap();
  await expect(page.getByTestId("box-mobile")).toHaveAttribute("aria-pressed", "true");
  for (const b of await page.getByTestId("box-panel").getByRole("button").all()) { const c = await caja(b); expect(Math.min(c.width, c.height), await b.textContent() ?? "").toBeGreaterThanOrEqual(48); }
  const agarres = () => page.locator("[data-corner], [data-testid=box-move]").evaluateAll((xs) => xs.map((x) => {
    const b = x.getBoundingClientRect(), libre = [[0.5, 0.5], [0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]].filter(([u, v]) => x.contains(document.elementFromPoint(b.left + u * b.width, b.top + v * b.height))).length;
    return { quien: x.getAttribute("data-corner") ?? "mover", lado: Math.min(b.width, b.height), libre }; }));
  for (const a of await agarres()) { expect(a.lado, a.quien).toBeGreaterThanOrEqual(48); expect(a.libre, a.quien).toBeGreaterThanOrEqual(3); }
  const antes = await recuadro(page), m = await caja(page.getByTestId("box-move")), cdp = await ctx.newCDPSession(page);
  const x = m.x + 24, y = m.y + 24, toque = (type: "touchStart" | "touchMove" | "touchEnd", dx = 0) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x + dx, y }] });
  await toque("touchStart"); for (const dx of [-10, -30, -60]) await toque("touchMove", dx); await toque("touchEnd");
  igual(await recuadro(page), { ...antes, x: antes.x - 60 });                   // arrastra el recuadro, no la página
  await ctx.close();
});

test("cada estado se distingue por su texto, su ícono y su borde, no solo por el color; con reducir movimiento, la barra va por pasos", async ({ page }) => {
  await conVista(page, "skeleton");
  const leer = () => page.getByTestId("camera-stage").evaluateAll((xs) => xs.map((x) => {
    const capa = [...x.querySelectorAll("[data-testid=state-frame] > div")].find((d) => getComputedStyle(d).opacity === "1")!, borde = capa.querySelectorAll("rect")[1], barra = capa.querySelector("[data-testid=hold-bar] > span");
    return { estado: (x as HTMLElement).dataset.state!, texto: x.querySelector("[data-testid=stage-state]")!.textContent!, icono: x.querySelector("[data-testid=stage-state] svg")!.innerHTML,
      borde: `${borde.getAttribute("stroke-dasharray")} ${borde.getAttribute("stroke-width")} ${!!barra} ${!!capa.querySelector("svg.lucide-check")}`, color: getComputedStyle(borde).stroke, barra: barra && new DOMMatrix(getComputedStyle(barra).transform).a };
  }));
  await page.goto("/dev/stage?hold=0.6"); await expect(page.getByTestId("state-frame")).toHaveCount(19);
  await expect.poll(async () => (await leer()).length).toBe(19);
  const v = await leer();
  expect(v.map((e) => [e.estado, e.texto])).toEqual([["nohand", "Show your hand in the box"], ["nohand", "Your hand is outside the box"], ["framed", "You're well framed"], ["ready", "Show an open hand to start"],
    ["ready", "Show an open hand to go again"], ["count", "Get ready…"], ["looking", "Looking for F…"], ["looking", "Same letter again: release and repeat"], ["holding", "Hold it…"], ["success", "Got it!"], ["miss", "Not this time. Next one coming up"], ["miss", "Not this time"], ["paused", "Paused. Show an open hand to continue"],
    // los de Word practice (M09): qué falta para ver a la persona, y cómo va la seña
    ["nohand", "Keep your face in view"], ["nohand", "Step back so your shoulders show"], ["nohand", "Move a little closer"], ["looking", "Lower your hands, then sign"], ["looking", "Watching you sign…"], ["looking", "Looking for grandmother…"]]);
  const uno = [...new Map(v.map((e) => [e.estado, e])).values()];
  // sin el color siguen siendo distintos: por el borde o, si es el mismo, por el ícono
  expect(new Set(uno.map((e) => `${e.borde} ${e.icono}`)).size).toBe(uno.length);
  expect(uno.filter((e) => e.color === uno.find((x) => x.estado === "success")!.color).map((e) => e.estado)).toEqual(["success"]);
  expect(v.filter((e) => e.barra !== null).map((e) => [e.estado, +e.barra!.toFixed(2)])).toEqual([["ready", 0.6], ["ready", 0.6], ["holding", 0.6]]);
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.reload(); await expect(page.getByTestId("state-frame")).toHaveCount(19);
  expect((await leer()).find((e) => e.estado === "holding")!.barra).toBeCloseTo(0.5, 5);
  // con el recuadro pegado arriba, el letrero taparía la barra: pasa al letrero, y nunca hay dos
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/dev/stage?frame=540x960"); await expect(page.getByTestId("state-frame")).toHaveCount(19);
  await expect(page.locator("[data-testid=stage-state] [data-testid=hold-bar]")).toHaveCount(3);
  await expect(page.locator("[data-testid=state-frame] [data-testid=hold-bar]")).toHaveCount(0);
});

test("en un celular, ningún letrero pisa el recuadro ni la letra, y se sigue leyendo entero con un lector de pantalla", async ({ page }) => {
  await conVista(page, "skeleton"); await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/stage"); await expect(page.getByTestId("state-frame")).toHaveCount(19); await page.evaluate(() => document.fonts.ready);
  const v = await page.getByTestId("camera-stage").evaluateAll((xs) => xs.map((x) => {
    const c = (t: string) => x.querySelector(`[data-testid=${t}]`)?.getBoundingClientRect(), p = c("stage-state")!, pisa = (b?: DOMRect) => !!b && Math.min(p.right, b.right) - Math.max(p.left, b.left) > 1 && Math.min(p.bottom, b.bottom) - Math.max(p.top, b.top) > 1;
    return { se_ve: x.querySelector<HTMLElement>("[data-testid=stage-state]")!.innerText.trim(), mal: pisa(c("state-frame")) || pisa(c("target-letter")) || pisa(c("countdown")) };
  }));
  expect(v.filter((e) => e.mal)).toEqual([]);
  await expect(page.locator("[data-testid=camera-stage][data-state=paused] [data-testid=stage-state]")).toHaveText("Paused. Show an open hand to continue");
});

test("prueba guiada: al practicar con la otra mano no hay recuadro", async ({ page }) => {
  await preparar(page, HD);
  await page.goto("/test-drive");
  await page.getByTestId("td-consent-log").check(); await page.getByTestId("td-start").click();
  for (const s of ["camera", "letters", "speed", "spell", "text", "words"]) {
    await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", s);
    await page.getByTestId(s === "text" ? "td-next" : "td-skip").click();
  }
  await expect(page.getByTestId("td-step")).toHaveAttribute("data-step", "otherhand");
  await expect(letrero(page)).toHaveText("Show your hand to the camera", { timeout: 90_000 });
  await expect(page.getByTestId("adjust-box")).toHaveCount(0);
  await ponerMano(page, [0.85, 0.5]);
  await expect(letrero(page)).toHaveText("You're well framed");
});
