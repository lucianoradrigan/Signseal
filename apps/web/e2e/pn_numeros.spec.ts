import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import { conVista, expect, quieta, test } from "./avatars";

/** N08 (D-PN-19): la sección Numbers. Se aprende un número, se cuenta con el avatar y se adivinan diez. */
test.describe.configure({ mode: "parallel" });
const id = (page: Page, t: string) => page.getByTestId(t), player = (page: Page) => id(page, "sign-player"), numero = (page: Page, n: number) => page.locator(`[data-number="${n}"]`);
const lista = (page: Page) => player(page).and(page.locator('[data-avatar="ready"]')), AXE = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const hayVideos = async (request: APIRequestContext) => /json/.test((await request.get("/avatars/private/lifeprint/index.json")).headers()["content-type"] ?? "");
const RAPIDO = { width: 420, height: 700 };           // sin tarjeta gráfica, dibujar dos lienzos grandes frena el reloj del reproductor
const quieto = (page: Page) => page.emulateMedia({ reducedMotion: "reduce" });
const falta = async (request: APIRequestContext) => test.skip(!(await hayVideos(request)), "sin videos de referencia en esta máquina");
/** la respuesta correcta, de donde la persona no la ve: el identificador del clip */
const PALABRA: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const respuesta = async (page: Page) => PALABRA[(await player(page).getAttribute("data-clip-key"))!.replace("sign_LP:", "")];
const opciones = (page: Page) => page.locator("[data-option]"), opcion = (page: Page, n: number) => page.locator(`[data-option="${n}"]`);

test("Learn: del menú a un número, con su indicación, su clip y su dirección", async ({ page, request }) => {
  await falta(request); await quieto(page); await conVista(page, "woman");
  await page.goto("/"); const menu = page.getByRole("navigation", { name: "Main" }).locator("visible=true").getByRole("link");
  for (const [i, x] of ["Spelling", "Numbers", "Words"].entries()) await expect(menu.nth(i)).toHaveText(x);
  await expect(id(page, "dir-numbers").getByRole("link", { name: "Learn to count" })).toBeVisible();
  await menu.filter({ hasText: "Numbers" }).click(); await expect(page).toHaveURL(/\/numbers$/); await expect(page.locator("h1")).toHaveText("Numbers"); await expect(menu.filter({ hasText: "Numbers" })).toHaveAttribute("aria-current", "page");
  await expect(id(page, "number-figure")).toHaveText("1"); await expect(player(page)).toHaveAttribute("data-clip-key", "sign_LP:one");
  for (const [grupo, n, cifra, palabra, dice] of [["11-19", 13, "13", "thirteen", "palm facing you"], ["31-99", 42, "42", "forty two", "a 4, then a 2"], ["big", 1_000_000, "1,000,000", "one million", "your other palm"], ["0-10", 7, "7", "seven", "ring finger"]] as const) {
    await id(page, `group-${grupo}`).click(); await expect(id(page, `group-${grupo}`)).toHaveAttribute("aria-checked", "true"); await numero(page, n).click();
    await expect(id(page, "number-figure")).toHaveText(cifra); await expect(id(page, "number-word")).toHaveText(palabra); await expect(id(page, "number-hint")).toContainText(dice);
    await expect(player(page)).toHaveAttribute("data-clip-key", `sign_LP:${palabra}`); await expect(numero(page, n)).toHaveAttribute("aria-current", "true"); await expect(id(page, "hand-zoom")).toBeVisible();
    expect(new URL(page.url()).searchParams.get("n")).toBe(String(n));
  }
  await expect(id(page, "numbers-gone")).toHaveCount(0); await expect(id(page, "number-source")).toContainText("Learn How to Sign"); await expect(lista(page)).toBeVisible();
  // la dirección abre el número; una que no existe se dice. Ir de número en número no llena el historial
  await page.reload(); await expect(id(page, "number-figure")).toHaveText("7"); await page.goBack(); await expect(page).toHaveURL(/\/$/);
  await page.goto("/numbers?n=250"); await expect(id(page, "number-unknown")).toBeVisible(); await page.goto("/numbers?n=siete"); await expect(id(page, "number-unknown")).toBeVisible();
  await page.goto("/numbers?n=85"); await expect(id(page, "group-31-99")).toHaveAttribute("aria-checked", "true"); await expect(id(page, "number-word")).toHaveText("eighty five");
});

test("Count: del 1 al 10 en orden, y cada número cambia al terminar su seña, no en medio", async ({ page, request }) => {
  await falta(request); test.setTimeout(240_000); await conVista(page, "woman"); await page.setViewportSize(RAPIDO); await page.goto("/numbers/count");
  await expect(lista(page)).toBeVisible({ timeout: 90_000 }); await id(page, "pace-fast").click(); await expect(id(page, "speed")).toHaveCount(0);
  await page.getByLabel("Position").fill("0"); await expect(player(page)).toHaveAttribute("data-playing", "0");
  // en cada cuadro: el número grande, dónde va el reloj y si el reproductor dice lo mismo
  const { vistos, fin, tramos } = await page.evaluate(() => new Promise<{ vistos: { n: number; t: number; label: string }[]; fin: number; tramos: { a: number; b: number }[] }>((ok) => {
    const q = (s: string) => document.querySelector<HTMLElement>(s)!, vistos: { n: number; t: number; label: string }[] = [], pos = q('input[aria-label="Position"]') as HTMLInputElement, fin = Number(pos.max);
    const tramos = [...pos.parentElement!.querySelectorAll<HTMLElement>("span")].map((e) => { const a = (parseFloat(e.style.left) / 100) * fin; return { a, b: a + (parseFloat(e.style.width) / 100) * fin }; });
    let desde = false; const mira = () => {
      const n = Number(q("[data-testid=number-figure]").textContent), t = Number(pos.value), prev = vistos.at(-1);
      if (n === 1 && t === 0) desde = true;
      if (desde && (!prev || prev.n !== n || prev.t !== t)) { if (prev?.n === 10 && n === 1) return ok({ vistos, fin, tramos }); vistos.push({ n, t, label: q("[data-testid=player-label]").textContent! }); }
      requestAnimationFrame(mira);
    }; mira(); q("[data-testid=play]").click();
  }));
  const orden = vistos.map((v) => v.n).filter((n, i, a) => n !== a[i - 1]); expect(orden).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); expect(tramos).toHaveLength(10);
  // un número está en pantalla desde que terminó el anterior hasta que termina el suyo (±1 por el redondeo de la barra)
  for (const v of vistos) { const i = v.n - 1; expect(v.t, `${v.n} en ${v.t}`).toBeLessThanOrEqual(tramos[i].b + 1); expect(v.t, `${v.n} en ${v.t}`).toBeGreaterThanOrEqual((tramos[i - 1]?.b ?? 0) - 2); expect(v.label).toContain(`${v.n}/10`); }
  // y cada seña llegó a su final antes de pasar a la siguiente
  for (const [i, x] of tramos.entries()) expect(Math.max(...vistos.filter((v) => v.n === i + 1).map((v) => v.t)), `${i + 1}`).toBeGreaterThanOrEqual(i === 9 ? x.b - 9 : x.b - 2);
  expect(fin).toBeGreaterThan(100);
});

test("Count: sostiene, se pausa, cambia de ritmo sin volver a empezar y cambia de tramo", async ({ page, request }) => {
  await falta(request); test.setTimeout(150_000); await conVista(page, "woman"); await page.setViewportSize(RAPIDO); await page.goto("/numbers/count"); await expect(lista(page)).toBeVisible({ timeout: 90_000 });
  const t = () => page.getByLabel("Position").inputValue().then(Number), figura = id(page, "number-figure");
  // un salto al 6 lo deja quieto; al reproducir sigue desde ahí, termina, sostiene y pasa al 7
  await id(page, "pace-slow").click(); await numero(page, 6).click(); await expect(figura).toHaveText("6"); await expect(player(page)).toHaveAttribute("data-playing", "0"); const quietoEn = await t(); await page.waitForTimeout(400); expect(await t()).toBe(quietoEn);
  await id(page, "play").click();
  const sostenido = await page.evaluate(() => new Promise<{ ms: number; saltos: number[] }>((ok) => {
    const pos = document.querySelector<HTMLInputElement>('input[aria-label="Position"]')!, n = () => document.querySelector("[data-testid=number-figure]")!.textContent, saltos: number[] = []; let valor = pos.value, desde = performance.now(), ms = 0;
    const mira = () => { if (pos.value !== valor) { ms = Math.max(ms, performance.now() - desde); saltos.push(Number(pos.value)); valor = pos.value; desde = performance.now(); } if (n() === "7") ok({ ms, saltos }); else requestAnimationFrame(mira); }; mira();
  }));
  expect(sostenido.ms, "1,5 s en Slow").toBeGreaterThan(1300); expect(sostenido.saltos).toEqual([...sostenido.saltos].sort((a, b) => a - b));
  await id(page, "pace-fast").click(); await expect(id(page, "pace-fast")).toHaveAttribute("aria-checked", "true"); await expect(figura).not.toHaveText(/^[1-6]$/); await expect(lista(page)).toBeVisible();
  await id(page, "play").click(); await expect(player(page)).toHaveAttribute("data-playing", "0"); const parado = await figura.textContent(); await page.waitForTimeout(1200); await expect(figura).toHaveText(parado!);
  await id(page, "count-range").selectOption("tens"); await expect(figura).toHaveText("10"); await expect(id(page, "count-list").locator("[data-number]")).toHaveText(["10", "20", "30", "40", "50", "60", "70", "80", "90", "100"]);
});

test("Guess: diez preguntas, resumen, y los aciertos en My progress; ni cámara ni red", async ({ page, request }) => {
  await falta(request); test.setTimeout(180_000); await quieto(page); await conVista(page, "woman"); await page.setViewportSize({ width: 1100, height: 800 });
  await page.addInitScript(() => { const w = window as unknown as { __camara: number }; w.__camara = 0; const md = navigator.mediaDevices, g = md.getUserMedia.bind(md); md.getUserMedia = (c) => { w.__camara++; return g(c); }; });
  const red: string[] = []; page.on("request", (r) => { if (r.method() !== "GET" && r.method() !== "HEAD") red.push(`${r.method()} ${r.url()}`); });
  await page.goto("/numbers/guess"); await expect(player(page)).toHaveCount(0);
  // el segundo clic de un doble clic en Start cae sobre una respuesta, y no cuenta
  await id(page, "guess-play").dblclick(); await expect(opciones(page)).toHaveCount(4); await expect(id(page, "guess-next")).toHaveCount(0);
  const dichas: number[] = [], fallos: number[] = [];
  for (let i = 0; i < 10; i++) {
    await expect(id(page, "guess-step")).toHaveText(`Question ${i + 1} of 10`); await expect(player(page)).toHaveAttribute("data-clip-key", /^sign_LP:/); await expect(opciones(page)).toHaveCount(4);
    const n = await respuesta(page), o = (await opciones(page).evaluateAll((x) => x.map((e) => Number(e.getAttribute("data-option"))))); expect(o).toContain(n); expect(new Set(o).size).toBe(4); dichas.push(n);
    if (n > 5 && n < 10) expect(o).toEqual([6, 7, 8, 9]);
    // nada en pantalla ni para el lector dice la respuesta antes de elegir
    expect(await player(page).evaluate((e) => [e.textContent, ...[...e.querySelectorAll("[aria-label],[aria-valuetext]")].flatMap((x) => [x.getAttribute("aria-label"), x.getAttribute("aria-valuetext")])].join(" ").replace(/one frame|two fingers/g, ""))).not.toMatch(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/i); await expect(id(page, "compare")).toHaveCount(0);
    const mal = i % 4 === 1, digo = mal ? o.find((x) => x !== n)! : n; if (mal) fallos.push(n); await opcion(page, digo).click();
    await expect(id(page, "guess-result")).toHaveText(mal ? `Not this time. It was ${n}.` : `Yes, ${n}.`); await expect(opcion(page, n)).toHaveAttribute("data-result", "right"); if (mal) await expect(opcion(page, digo)).toHaveAttribute("data-result", "wrong");
    // una segunda respuesta no cuenta
    await opcion(page, o.find((x) => x !== digo)!).click({ force: true }); await expect(id(page, "guess-next")).toBeVisible(); await expect(id(page, "guess-next")).toHaveText(i < 9 ? "Next" : "See results"); await id(page, "guess-next").click();
  }
  expect(new Set(dichas).size, "sin repetir").toBe(10); await expect(id(page, "guess-score")).toHaveText("You got 7 of 10"); await expect(id(page, "guess-score")).toBeFocused(); await expect(player(page)).toHaveCount(0); await expect(id(page, "seal")).toHaveAttribute("data-pose", "celebrate");
  await expect(id(page, "guess-missed").getByRole("listitem")).toHaveCount(3); for (const n of fallos) await expect(id(page, "guess-missed").getByRole("link", { name: `See ${n}`, exact: true })).toBeVisible();
  await quieta(page); expect((await new AxeBuilder({ page }).withTags(AXE).analyze()).violations.map((v) => v.id)).toEqual([]);
  await id(page, "guess-summary").getByRole("link", { name: "My progress" }).click(); await expect(id(page, "numbers-total")).toHaveText("7 of 10 guesses right"); const n = id(page, "progress-numbers"); await expect(n.getByRole("listitem")).toHaveCount(10);
  await expect(n.getByRole("link", { name: new RegExp(`^${fallos[0]} 0/1 right`) })).toBeVisible(); await quieta(page); expect((await new AxeBuilder({ page }).withTags(AXE).analyze()).violations.map((v) => v.id)).toEqual([]);
  // se borran con lo demás
  await page.getByRole("button", { name: "Delete all progress" }).click(); await id(page, "progress-delete").click(); await expect(n).toContainText("No guesses yet"); await page.reload(); await expect(n).toContainText("No guesses yet");
  expect(red, "nada sale por la red").toEqual([]); expect(await page.evaluate(() => (window as unknown as { __camara: number }).__camara)).toBe(0);
});

test("con teclado: elegir un número, contar y responder; el foco va a lo nuevo", async ({ page, request }) => {
  await falta(request); test.setTimeout(120_000); await quieto(page); await conVista(page, "woman"); await page.setViewportSize(RAPIDO);
  await page.goto("/numbers"); await numero(page, 8).focus(); await page.keyboard.press("Enter"); await expect(id(page, "number-figure")).toHaveText("8"); await expect(numero(page, 8)).toBeFocused();
  await page.goto("/numbers/count"); await expect(lista(page)).toBeVisible({ timeout: 90_000 }); await id(page, "pace-slow").focus(); await page.keyboard.press("Space"); await expect(id(page, "pace-slow")).toHaveAttribute("aria-checked", "true");
  await id(page, "play").focus(); await page.keyboard.press("Enter"); await expect(player(page)).toHaveAttribute("data-playing", "1"); await page.keyboard.press("Enter"); await expect(player(page)).toHaveAttribute("data-playing", "0");
  await page.goto("/numbers/guess"); await id(page, "guess-play").focus(); await page.keyboard.press("Enter"); const pregunta = page.getByRole("heading", { name: "Which number is this?" }); await expect(pregunta).toBeFocused();
  await page.keyboard.press("Tab"); await expect(opciones(page).first()).toBeFocused(); expect(await opciones(page).first().evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
  await page.keyboard.press("Enter"); await expect(id(page, "guess-next")).toBeFocused(); await page.keyboard.press("Enter"); await expect(id(page, "guess-step")).toHaveText("Question 2 of 10"); await expect(pregunta).toBeFocused();
});

test("con \"reducir movimiento\", nada se mueve solo; Play cuenta hasta el final y otra vez Play vuelve a empezar", async ({ page, request }) => {
  await falta(request); test.setTimeout(150_000); await quieto(page); await conVista(page, "woman"); await page.setViewportSize(RAPIDO); await page.goto("/numbers/count"); await expect(lista(page)).toBeVisible({ timeout: 90_000 });
  const figura = id(page, "number-figure"), play = id(page, "play"); await expect(page.getByText("Press Play to start counting.")).toBeVisible(); await expect(player(page)).toHaveAttribute("data-playing", "0"); await page.waitForTimeout(800); await expect(page.getByLabel("Position")).toHaveValue("0");
  await id(page, "pace-fast").click(); await numero(page, 9).click(); await play.click(); await expect(figura).toHaveText("10"); await expect(player(page)).toHaveAttribute("data-playing", "0", { timeout: 30_000 }); await expect(figura).toHaveText("10");
  await play.click(); await expect(figura).toHaveText("1"); await expect(player(page)).toHaveAttribute("data-playing", "1");
});

test("para zurdos, el avatar se refleja en las tres pestañas", async ({ page, request }) => {
  await falta(request); await quieto(page); await conVista(page, "woman", { dominantHand: "left" });
  for (const r of ["/numbers?n=7", "/numbers/count", "/numbers/guess"]) { await page.goto(r); if (r.endsWith("guess")) await id(page, "guess-play").click(); await expect(id(page, "mirror"), r).toBeChecked(); await expect(lista(page)).toBeVisible({ timeout: 60_000 }); }
  await page.goto("/numbers?n=7"); await expect(id(page, "number-hint")).not.toContainText(/\b(left|right)\b/);
});

for (const width of [320, 390, 768, 1024, 1366]) test(`a ${width} px nada se desborda, todo se puede tocar y es accesible`, async ({ page, request }) => {
  await falta(request); await quieto(page); await conVista(page, "woman", { controls: false });
  for (const r of ["/numbers?n=1000000", "/numbers?n=85", "/numbers/count", "/numbers/guess"]) {
    await page.setViewportSize({ width, height: 844 }); await page.goto(r); if (r.endsWith("guess")) await id(page, "guess-play").click(); await expect(player(page)).toBeVisible(); const donde = `${r} a ${width}`;
    expect(await page.evaluate(() => document.documentElement.scrollWidth), donde).toBeLessThanOrEqual(width);
    expect(await page.locator("main button:visible").evaluateAll((es) => es.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), `${donde}: cortado`).toEqual([]);
    if (width !== 390) continue;
    // todos en una sola pregunta: de uno en uno, cada medida espera un cuadro del avatar, y sin tarjeta gráfica eran 41 de los 55 s de esta prueba
    const lados = await page.locator("[data-number]:visible, [data-option]:visible, [data-testid=number-tabs] a, [data-testid=number-groups] button:visible, [data-testid=count-pace] button:visible").evaluateAll((es) => es.map((e) => { const x = e.getBoundingClientRect(); return { que: e.textContent, lado: Math.min(x.width, x.height) }; }));
    expect(lados.length, donde).toBeGreaterThan(4); for (const b of lados) expect(b.lado, `${donde}: ${b.que}`).toBeGreaterThanOrEqual(44);
    if (r.endsWith("guess")) for (const x of [opciones(page).first(), opciones(page).last(), page.locator("[data-testid=sign-player] canvas").first()]) await expect(x, "se ve sin bajar").toBeInViewport({ ratio: 0.5 });
    await expect(lista(page)).toBeVisible({ timeout: 60_000 }); await quieta(page); expect((await new AxeBuilder({ page }).withTags(AXE).analyze()).violations.map((v) => v.id), donde).toEqual([]);
  }
});

test("si falta alguno, se dice cuál: Count lo salta, Guess no lo pregunta y no se arma con otros", async ({ page, request }) => {
  await falta(request); await quieto(page); await conVista(page, "woman");
  await page.route("**/avatars/private/i8/activos.json", async (r) => { const res = await r.fetch(), j = await res.json(); for (const w of ["zero", "seventy two", "seventy three"]) delete j.palabras[w]; await r.fulfill({ response: res, json: j }); });
  await page.goto("/numbers?n=72"); await expect(id(page, "number-no-sign")).toContainText("72"); await expect(id(page, "numbers-gone")).toHaveText("No sign yet: 0, 72, 73."); await expect(player(page)).toHaveCount(0); await expect(page.getByRole("button", { name: "73, no sign yet" })).toBeVisible();
  await page.goto("/numbers/count"); await id(page, "count-range").selectOption("71-80"); await expect(id(page, "count-list").locator("[data-number]")).toHaveText(["71", "74", "75", "76", "77", "78", "79", "80"]); await expect(id(page, "numbers-gone")).toHaveText("No sign yet: 72, 73.");
  await page.goto("/numbers/guess"); await id(page, "guess-play").click();
  for (let i = 0; i < 10; i++) { await expect(id(page, "guess-step")).toHaveText(`Question ${i + 1} of 10`); await expect(opcion(page, 0)).toHaveCount(0); await opciones(page).first().click(); await id(page, "guess-next").click(); }
  await expect(id(page, "guess-summary")).toBeVisible();
});

test("sin los archivos privados, como en el sitio público: se dice, sin avatar, y el inicio no lo ofrece", async ({ page }) => {
  const errores: string[] = [], pedidos: string[] = []; page.on("pageerror", (e) => errores.push(e.message)); page.on("request", (r) => { if (/\.(f16|glb)$/.test(new URL(r.url()).pathname) && r.method() === "GET") pedidos.push(r.url()); });
  await page.route("**/avatars/private/**", (r) => r.fulfill({ status: 404, contentType: "text/html", body: "<!doctype html>" })); await conVista(page, "woman");
  for (const r of ["/numbers", "/numbers?n=7", "/numbers/count", "/numbers/guess"]) { await page.goto(r); await expect(id(page, "numbers-missing"), r).toContainText("0 to 100, 1,000 and 1,000,000"); await expect(id(page, "number-tabs")).toBeVisible(); await expect(player(page)).toHaveCount(0); await expect(id(page, "guess-play")).toHaveCount(0); }
  await quieta(page); expect((await new AxeBuilder({ page }).withTags(AXE).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.goto("/"); await expect(id(page, "dir-numbers")).toContainText("not in this version"); await expect(id(page, "dir-numbers").getByRole("link")).toHaveCount(0); const item = id(page, "roadmap-available").getByRole("listitem").filter({ has: page.getByText("Numbers", { exact: true }) }); await expect(item).toContainText("Not in this version."); await expect(item.getByRole("link")).toHaveCount(0);
  expect(errores).toEqual([]); expect(pedidos, "ni clips ni avatares").toEqual([]);
});
