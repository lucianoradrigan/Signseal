import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext, Page } from "@playwright/test";
import { REVIEW_KEY } from "../playwright.config";
import { conVista, expect, glbDe, test } from "./avatars";
import { diff } from "./pixels";
import { letterFile, PUBLIC_COPY } from "./review_public";

/**
 * Modo supervisión (I8, T20; D-I8-64). La persona usa la página; quien corrige, `pnpm review` (el mismo manage.py), como en la realidad. La API de prueba lee
 * una copia de `public/` (review_public.ts) y el navegador recibe esas mismas letras: así se cambia un clip sin tocar los reales. Cada prueba usa
 * señas distintas, porque comparten la base. Con mode parallel se pueden repartir en varios procesos.
 */
test.describe.configure({ mode: "parallel", timeout: 300_000 });
test.skip(!!process.env.SIGNSEAL_E2E_BASE, "necesita la API de prueba, con su clave y su copia de los clips");

const API = "/api/v1/review", sha = (x: Buffer | string) => createHash("sha256").update(x).digest("hex"), headers = (author = "ana") => ({ "X-Review-Key": REVIEW_KEY, "X-Review-Author": author });
const manage = (...a: string[]) => execFileSync(path.resolve("../api/.venv/bin/python"), ["manage.py", "review", ...a], { cwd: path.resolve("../api"), encoding: "utf8", env: { ...process.env, SIGNSEAL_DATA_DIR: path.join(process.env.SIGNSEAL_E2E_TMP!, "api"), SIGNSEAL_PUBLIC_DIR: PUBLIC_COPY } });
const item = (page: Page) => page.getByTestId("review-item"), form = (page: Page) => page.getByTestId("correction-form"), cards = (page: Page) => page.getByTestId("review-card");
const reviews = async (r: APIRequestContext, kind: string, id: string) => (await (await r.get(`${API}/reviews?kind=${kind}&id=${encodeURIComponent(id)}`, { headers: headers() })).json()) as { id: string; text: string; status: string | null; verdict: string; context: Record<string, unknown> }[];
const state = async (r: APIRequestContext, kind: string, id: string) => ((await (await r.get(`${API}/items`, { headers: headers() })).json()) as { items: { kind: string; id: string; state: string; level: string | null; avatars: Record<string, string> }[] }).items.find((x) => x.kind === kind && x.id === id)!;

/** la página con las letras de la copia, y la persona ya dentro (sin pasar por el formulario) salvo `who: null` */
async function open(page: Page, url = "/review", who: { author: string; fluent: boolean } | null = { author: "ana", fluent: true }) {
  await page.emulateMedia({ reducedMotion: "reduce" }); await conVista(page, "woman");
  for (const f of ["avatars/clips.json", "avatars/private/letras/clips.json", "avatars/private/i8/letras/*.json"]) await page.route(`**/${f}`, (r) => { try { return r.fulfill({ body: readFileSync(path.join(PUBLIC_COPY, new URL(r.request().url()).pathname)), contentType: "application/json" }); } catch { return r.fulfill({ status: 404 }); } });
  if (who) await page.addInitScript(([k, w]) => { sessionStorage.setItem("signseal.review.key", k); if (!localStorage.getItem("signseal.review.who.v1")) localStorage.setItem("signseal.review.who.v1", w); }, [REVIEW_KEY, JSON.stringify(who)] as const);
  await page.goto(url);
}
const shown = async (page: Page, key: string) => { await expect(item(page)).toHaveAttribute("data-item", key); await expect(item(page)).toHaveAttribute("data-ready", "1", { timeout: 90_000 }); };
const axe = async (page: Page, what: string) => {
  const v = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((x) => `${x.id}: ${x.nodes.length} (${x.nodes[0]?.target.join(" ")})`);
  expect(v, what).toEqual([]);
};

test("sin la clave no se ve nada; apagado, la página no existe", async ({ page, request }) => {
  await open(page, "/review?k=letter&id=A", null);
  await expect(page.getByTestId("review-gate")).toBeVisible(); await expect(item(page)).toHaveCount(0); await expect(page.getByTestId("review-list")).toHaveCount(0);
  for (const p of ["/items", "/reviews", "/export"]) expect((await request.get(API + p)).status(), p).toBe(403);
  await page.getByTestId("review-enter").click(); await expect(page.getByRole("alert")).toContainText("Type the review key");
  await page.getByTestId("review-key").fill("otra"); await page.getByTestId("review-author").fill("ana"); await page.getByTestId("fluent-no").check(); await page.getByTestId("review-enter").click();
  await expect(page.getByRole("alert")).toContainText("not valid"); await expect(page.getByTestId("review-desk")).toHaveCount(0);
  await axe(page, "entrada con error");
  await page.getByTestId("review-key").fill(REVIEW_KEY); await page.getByTestId("review-enter").click();
  await expect(page.getByTestId("review-who")).toHaveText("Reviewing as ana · not fluent in ASL");
  expect(await page.evaluate((k) => Object.values({ ...localStorage }).some((v) => String(v).includes(k)), REVIEW_KEY), "la clave no queda guardada en el navegador").toBe(false);
  await expect(page.getByRole("navigation", { name: "Main" }).getByText("Review")).toHaveCount(0);
  // apagado (o por la red), la API contesta 404 a todo
  await page.route(`**${API}/**`, (r) => r.fulfill({ status: 404, json: { detail: "Not Found" } })); await page.reload();
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible(); await expect(page.getByTestId("review-gate")).toHaveCount(0);
});

test("ciclo completo: corregir, exportar, preguntar, cambiar el clip, volver a mirar, aprobar y caducar", async ({ page, request, avatars }) => {
  const file = path.join(PUBLIC_COPY, letterFile("B")), original = readFileSync(file, "utf8"), lib = JSON.parse(original), said = "Los dedos deben ir juntos, sin separación.\nEl pulgar, sobre la palma.";
  const change = (from: string) => writeFileSync(file, JSON.stringify({ ...lib, clips: { ...lib.clips, letter_B: lib.clips[`letter_${from}`] } }));
  try {
    await open(page, "/review?k=letter&id=B"); await shown(page, "letter B");
    await expect(page.getByTestId("reference-video")).toHaveCount(0);                          // primero, solo el avatar
    await expect(item(page)).toHaveAttribute("data-current", "1"); await expect(item(page)).toHaveAttribute("data-state", "not_reviewed");
    const hand = page.getByTestId("hand-zoom").locator("canvas"), before = await hand.screenshot();

    // la persona escribe, y se guarda solo
    await page.getByTestId("hand-view-palm").click(); await page.getByTestId("speed-0.5").click();
    await page.getByTestId("verdict-correction").click(); await expect(page.getByTestId("correction-text")).toBeFocused();
    await page.getByTestId("correction-text").fill(said); await expect(form(page)).toHaveAttribute("data-state", "saved"); await expect(page.getByTestId("save-state")).toHaveText("Saved");
    await page.getByTestId("correction-part").selectOption("handshape"); await page.getByTestId("correction-severity").selectOption("high"); await expect(form(page)).toHaveAttribute("data-state", "saved");
    await page.getByTestId("correction-done").click(); await expect(form(page)).toHaveCount(0); await expect(page.getByTestId("verdict-correction")).toBeFocused();
    const [r, ...others] = await reviews(request, "letter", "B"); expect(others).toEqual([]);
    // /review enseña los de la app, los mismos que mide el banco (D-I8-92)
    const glb = readFileSync(path.join(PUBLIC_COPY, await glbDe(request, avatars, "woman")));
    expect(r).toMatchObject({ text: said, status: "open", part: "handshape", severity: "high", hand: null, author: "ana", current: true,
      context: { avatar: "woman", clip_sha256: sha(JSON.stringify(lib.clips.letter_B)), playback_sha256: null, glb_sha256: sha(glb), speed: 0.5, mirror: false, view: "palm", frames: { from: 0, to: 0 } } });
    await expect(page.getByTestId("verdict-correct")).toBeDisabled();                          // con una corrección abierta no se aprueba
    await expect(item(page)).toHaveAttribute("data-state", "needs_correction");

    // la exporta
    const [d] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export").click()]), backup = await d.path();
    expect(d.suggestedFilename()).toMatch(/^signseal-reviews-\d{4}-\d\d-\d\d\.json$/);
    const saved = JSON.parse(readFileSync(backup, "utf8")); expect(saved.schema).toBe("signseal-review/1"); expect(saved.reviews.find((x: { id: string }) => x.id === r.id).text).toBe(said);

    // quien corrige la ve en la lista, pregunta, y la persona contesta
    const pending = manage("pending"); expect(pending).toContain("letra B"); expect(pending).toContain("│ Los dedos deben ir juntos"); expect(pending).toContain("vista palm");
    manage("ask", r.id, "¿También el meñique?"); await page.reload(); await shown(page, "letter B");
    await expect(cards(page).first()).toHaveAttribute("data-status", "question"); await expect(page.getByTestId("maker-says")).toContainText("¿También el meñique?");
    await page.getByTestId("answer-send").click(); await expect(cards(page).first().getByRole("alert")).toContainText("Write an answer first");
    await page.getByTestId("answer-text").fill("Sí, los cuatro."); await page.getByTestId("answer-send").click(); await expect(cards(page).first()).toHaveAttribute("data-status", "open");

    // cambia el clip y la deja lista. La página que ya estaba abierta sigue enseñando el de antes: no deja cerrar ni aprobar
    manage("start", r.id, "«los dedos juntos» → forma de la mano → juntarlos"); change("V"); manage("ready", r.id, "Dedos cambiados. Medido con el banco.");
    await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));                // la persona vuelve a la pestaña await expect(page.getByTestId("outdated")).toBeVisible({ timeout: 90_000 });
    await expect(page.getByTestId("resolve")).toBeDisabled(); await expect(page.getByTestId("verdict-correct")).toBeDisabled();
    await page.getByRole("button", { name: "Reload" }).click(); await shown(page, "letter B");
    await expect(item(page)).toHaveAttribute("data-current", "1"); await expect(page.getByTestId("outdated")).toHaveCount(0);
    expect(await diff(page, before, await hand.screenshot()), "la mano que se ve es otra").toBeGreaterThan(0.02);

    // no le convence: la reabre; quien corrige repite, y ahora sí
    await expect(page.getByTestId("maker-says")).toContainText("Dedos cambiados");
    await page.getByTestId("reopen").click(); await page.getByTestId("reopen-text").fill("Siguen separados"); await page.getByTestId("reopen-send").click(); await expect(cards(page).first()).toHaveAttribute("data-status", "reopened");
    manage("start", r.id, "siguen separados → juntarlos del todo"); change("U"); manage("ready", r.id, "Juntos del todo."); await page.reload(); await shown(page, "letter B");
    const said2 = page.getByTestId("maker-says"); await said2.locator("summary").click(); await expect(said2.getByRole("table")).toContainText(sha(JSON.stringify(lib.clips.letter_U)).slice(0, 12));
    await page.getByTestId("resolve").click(); await expect(page.getByTestId("review-message")).toContainText("Now judge the whole sign"); await expect(cards(page).first()).toHaveAttribute("data-status", "resolved");
    expect((await state(request, "letter", "B")).level, "cerrar la corrección no aprueba la seña").toBeNull();

    // aprueba con los dos avatares
    await page.getByTestId("verdict-correct").click(); await expect(page.getByTestId("review-message")).toHaveText("Saved: correct with Woman."); await expect(item(page)).toHaveAttribute("data-state", "partly_approved");
    await expect(page.getByTestId("verdict-correct")).toBeDisabled();                          // dos veces no
    await page.getByTestId("check-other").click(); await expect(page.getByTestId("sign-player")).toHaveAttribute("data-view", "man"); await shown(page, "letter B");
    await expect(page.getByTestId("verdict-correct")).toBeEnabled(); await page.getByTestId("verdict-correct").click(); await expect(item(page)).toHaveAttribute("data-state", "approved");
    expect(await state(request, "letter", "B")).toMatchObject({ state: "approved", level: "VALIDADA" });
    await page.getByTestId("review-filter").selectOption("approved"); await expect(page.getByTestId("review-list").locator('[data-item="letter B"]')).toBeVisible();

    // el clip vuelve a cambiar: la aprobación caduca y la seña vuelve a la cola, con su historial
    change("V"); await page.reload(); await shown(page, "letter B"); await expect(item(page)).toHaveAttribute("data-state", "expired");
    expect(await state(request, "letter", "B")).toMatchObject({ state: "expired", level: null, avatars: { woman: "expired", man: "expired" } });
    await expect(page.getByTestId("review-expired")).toHaveCount(2); await expect(page.getByTestId("verdict-correct")).toBeEnabled();
    await page.getByTestId("review-filter").selectOption("todo"); await expect(page.getByTestId("review-list").locator('[data-item="letter B"]')).toContainText("Changed since approval");
    expect(manage("pending")).toMatch(/CADUCADAS[^]*letra B: woman, man/);
    await cards(page).filter({ hasText: "Los dedos deben ir juntos" }).getByText(/History/).click(); await expect(cards(page).filter({ hasText: "Los dedos deben ir juntos" }).locator("ol > li")).toHaveCount(9);

    // un respaldo viejo no pisa lo que se hizo después
    await page.getByTestId("import-file").setInputFiles(backup); await expect(page.getByTestId("backup-message")).toContainText("0 new, 0 updated");
    expect((await reviews(request, "letter", "B")).find((x) => x.id === r.id)!.status).toBe("resolved");
    await page.getByTestId("import-file").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") }); await expect(page.getByTestId("backup-error")).toContainText("Nothing was imported");
  } finally { writeFileSync(file, original); }
});

test("si la API no responde, el texto no se pierde y se guarda una sola vez", async ({ page, request }) => {
  await open(page, "/review?k=letter&id=C"); await shown(page, "letter C");
  let down = true; await page.route(`**${API}/reviews`, (r) => (down && r.request().method() === "POST" ? r.abort() : r.fallback()));
  await page.getByTestId("verdict-correction").click(); await page.getByTestId("correction-text").fill("Más cerrada");
  await expect(page.getByTestId("save-error")).toContainText("Not saved"); await expect(page.getByTestId("save-state")).toHaveText("");
  await page.getByTestId("correction-done").click(); await expect(form(page)).toBeVisible();     // no se cierra como si estuviera guardada
  await axe(page, "sin guardar");
  await page.getByTestId("next-item").click(); await expect(page.getByRole("alert").filter({ hasText: "only in this browser" })).toBeVisible();
  expect(await reviews(request, "letter", "C")).toEqual([]);
  down = false; await page.reload(); await page.getByRole("button", { name: "Letter C", exact: true }).click(); await shown(page, "letter C");
  await expect(page.getByTestId("correction-text")).toHaveValue("Más cerrada"); await expect(form(page)).toHaveAttribute("data-state", "saved");
  expect((await reviews(request, "letter", "C")).map((x) => x.text)).toEqual(["Más cerrada"]);
  // se cierra la página sin esperar al guardado: lo último que se escribió también llega
  await page.getByTestId("correction-text").fill("Más cerrada, como una O"); await page.goto("/status");
  await expect(async () => expect((await reviews(request, "letter", "C")).map((x) => x.text)).toEqual(["Más cerrada, como una O"])).toPass({ timeout: 10_000 });
});

test("editar y borrar lo propio; lo de otra persona, no", async ({ page, request }) => {
  const other = await request.post(`${API}/reviews`, { headers: headers("beto"), data: { item: { kind: "letter", id: "D" }, verdict: "needs_correction", text: "De Beto", part: null, hand: null, severity: null, fluent: null, context: { avatar: "man", clip_sha256: null, playback_sha256: null, glb_sha256: null } } }); expect(other.status()).toBe(201);
  await open(page, "/review?k=letter&id=D"); await shown(page, "letter D");
  await page.getByTestId("verdict-not-sure").click(); await expect(page.getByTestId("review-message")).toContainText("not sure"); await page.getByTestId("correction-text").fill("No la conozco"); await page.getByTestId("correction-done").click();
  const mine = cards(page).filter({ hasText: "No la conozco" }), theirs = cards(page).filter({ hasText: "De Beto" });
  await expect(theirs).toBeVisible(); await expect(theirs.getByRole("button")).toHaveCount(0);
  await mine.getByTestId("review-edit").click(); await page.getByTestId("correction-text").fill("Creo que es otra variante"); await page.getByTestId("correction-done").click(); await expect(cards(page).filter({ hasText: "Creo que es otra variante" })).toHaveCount(1); await expect(mine).toHaveCount(0);
  // aprobar por error y deshacerlo
  await page.getByTestId("verdict-correct").click(); await expect(item(page)).toContainText("Woman: approved");
  await cards(page).filter({ hasText: "Undo this approval" }).getByTestId("review-delete").click(); await page.getByTestId("review-delete-yes").click(); await expect(item(page)).toContainText("Woman: not sure");
  await cards(page).filter({ hasText: "Creo que" }).getByTestId("review-delete").click(); await page.getByTestId("review-delete-yes").click(); await expect(cards(page)).toHaveCount(1);
  expect((await reviews(request, "letter", "D")).map((x) => x.text)).toEqual(["De Beto"]);
});

test("solo con teclado; los atajos se apagan y no estorban al escribir", async ({ page, request }) => {
  await open(page, "/review?k=letter&id=E"); await shown(page, "letter E");
  await page.keyboard.press("n"); await expect(page.getByTestId("correction-text")).toBeFocused();
  await page.keyboard.type("junk, cinco"); await expect(page.getByTestId("correction-text")).toHaveValue("junk, cinco"); await expect(item(page)).toHaveAttribute("data-item", "letter E");   // j, u, n, k, c son letras, no atajos
  await expect(form(page)).toHaveAttribute("data-state", "saved");
  for (let i = 0; i < 12 && !(await page.getByTestId("correction-done").evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
  await page.keyboard.press("Enter"); await expect(form(page)).toHaveCount(0); await expect(page.getByTestId("verdict-correction")).toBeFocused();
  await page.keyboard.press("j"); await expect(item(page)).toHaveAttribute("data-item", "letter F"); await expect(page.locator("#review-title")).toBeFocused(); await shown(page, "letter F");
  await page.keyboard.press("c"); await expect(page.getByTestId("review-message")).toHaveText("Saved: correct with Woman.");
  await page.keyboard.press("w"); await expect(page.getByTestId("sign-player")).toHaveAttribute("data-view", "man"); await shown(page, "letter F");
  await page.keyboard.press("k"); await expect(item(page)).toHaveAttribute("data-item", "letter E"); await shown(page, "letter E");
  await page.getByTestId("shortcuts").focus(); await page.keyboard.press("Space"); await expect(page.getByTestId("shortcuts")).not.toBeChecked();
  await page.keyboard.press("j"); await page.keyboard.press("c"); await page.waitForTimeout(500); await expect(item(page)).toHaveAttribute("data-item", "letter E");
  await page.reload(); await expect(page.getByTestId("shortcuts")).not.toBeChecked();
  expect((await reviews(request, "letter", "E")).map((x) => x.verdict)).toEqual(["needs_correction"]); expect((await reviews(request, "letter", "F")).map((x) => [x.verdict, x.context.avatar])).toEqual([["correct", "woman"]]);
});

test("filtros, avance y seguir donde quedó", async ({ page }) => {
  await open(page); const list = page.getByTestId("review-list").locator("button");
  await expect(page.getByTestId("review-progress")).toContainText(/\d+ of 26 letters reviewed/); await expect(page.getByTestId("review-progress")).toContainText(/of [\d,]+ words reviewed/);
  await page.getByTestId("kind-sign").click(); await page.getByTestId("review-filter").selectOption("all");
  // ROJAS primero, después el resto; las que se deletrean no están
  const low = await list.evaluateAll((xs) => xs.map((x) => x.textContent!.includes("Low accuracy"))); expect(low.length).toBeGreaterThan(200); expect(low.lastIndexOf(true)).toBeLessThan(low.indexOf(false) === -1 ? Infinity : low.length);
  expect(low.slice(0, low.lastIndexOf(true) + 1).every(Boolean), "las de baja fidelidad van juntas, al principio").toBe(true);
  await page.getByTestId("review-find").fill("why"); await list.filter({ hasText: /^why/i }).first().click(); await shown(page, (await item(page).getAttribute("data-item"))!); const key = await item(page).getAttribute("data-item"); expect(key).toMatch(/^sign /);
  await page.goto("/words"); await page.goto("/review"); await expect(item(page)).toHaveAttribute("data-item", key!); await expect(page.getByTestId("kind-sign")).toHaveAttribute("aria-pressed", "true");
});

test("lo que firma la página es lo que sirve la API, en letras y en palabras de cada tipo", async ({ page, request }) => {
  const index = (f: string) => { try { return JSON.parse(readFileSync(path.join(PUBLIC_COPY, "avatars/private", f), "utf8")); } catch { return null; } }, m = index("i8/activos.json"), senas = Object.entries((m?.palabras ?? {}) as Record<string, string>).flatMap(([g, f]) => index(`i8/${f}`)?.senas.filter((x: { glosa: string }) => x.glosa === g) ?? []) as Record<string, unknown>[];
  const ids = ["touch", "steps", "skin", "hands"].flatMap((k) => { const e = senas.find((x) => x[k]); return e ? [`LP:${e.glosa}`] : []; }), old = index("lhts/index.json")?.senas.find((x: { glosa: string }) => !m?.palabras?.[x.glosa]); if (old) ids.push(`LP:${old.glosa}`);
  await open(page, "/review?k=letter&id=J"); await shown(page, "letter J"); await expect(item(page)).toHaveAttribute("data-current", "1");
  const items = ((await (await request.get(`${API}/items`, { headers: headers() })).json()) as { items: { kind: string; id: string; clip_sha256: string }[] }).items;
  for (const id of new Set(ids)) { expect(items.some((x) => x.id === id), id).toBe(true); await page.goto(`/review?k=sign&id=${encodeURIComponent(id)}`); if (await item(page).getAttribute("data-item") !== `sign ${id}`) continue; await shown(page, `sign ${id}`); await expect(item(page), id).toHaveAttribute("data-current", "1"); }
});

test("se abren los avatares de la app, se eligen los de antes, siempre dice cuáles se ven, y una aprobación guardada no cambia (D-I8-89 y D-I8-92)", async ({ page, request }) => {
  test.info().annotations.push({ type: "glb-ajeno", description: "pide los activos y los de antes a propósito" });
  for (const f of ["mujer_r3", "mujer_r4b"]) test.skip(!(await request.head(`/models/avatar_asl_${f}.glb`)).headers()["content-type"]?.includes("gltf"), "faltan esos GLB");
  const cual = page.getByTestId("signer-shown"), estado = async () => ((await (await request.get(`${API}/items`, { headers: headers() })).json()) as { items: { kind: string; id: string; avatars: Record<string, string> }[] }).items.find((x) => x.kind === "letter" && x.id === "L")!.avatars.woman;
  await open(page, "/review?k=letter&id=L"); await shown(page, "letter L"); await expect(cual).toHaveAttribute("data-set", "App"); await expect(cual).toContainText("avatar_asl_mujer_r4b.glb");
  await page.getByTestId("verdict-correct").click(); await expect(page.getByTestId("review-message")).toContainText("Saved: correct with Woman"); expect(await estado()).toBe("approved");
  await page.getByTestId("signers-previous").click(); await expect(cual).toHaveAttribute("data-set", "Previous", { timeout: 60_000 }); await expect(cual).toContainText("avatar_asl_mujer_r3.glb"); await expect(item(page)).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  await expect(page.getByTestId("outdated")).toHaveCount(0); await expect(page.getByTestId("verdict-correct")).toBeDisabled(); await expect(page.getByTestId("verdict-not-sure")).toBeDisabled(); await expect(page.getByTestId("verdict-correction")).toBeEnabled();
  await expect(page.getByTestId("verdict-why")).toContainText("switch to the app signers"); expect(await estado()).toBe("approved");
  // la elección se recuerda al pasar a otra seña; al volver, se puede aprobar otra vez
  await page.goto("/review?k=letter&id=O"); await shown(page, "letter O"); await expect(cual).toHaveAttribute("data-set", "Previous");
  await page.getByTestId("signers-active").click(); await expect(cual).toHaveAttribute("data-set", "App", { timeout: 60_000 }); await expect(page.getByTestId("verdict-correct")).toBeEnabled({ timeout: 60_000 });
});

// los anteriores (D-I8-69) tampoco: la app sirve los activos, y una aprobación es de lo que se sirve
for (const [cual, pide, hace_falta] of [["públicos", "avatar=legacy", "mujer_r4b"], ["anteriores", "activos=antes", "mujer"]] as const) test(`con los avatares ${cual} se puede mirar, pero no aprobar`, async ({ page, request }) => {
  test.info().annotations.push({ type: "glb-ajeno", description: `pide los ${cual} a propósito` });
  test.skip(!(await request.head(`/models/avatar_asl_${hace_falta}.glb`)).headers()["content-type"]?.includes("gltf"), "faltan esos GLB, o sin los privados los públicos son los que se sirven");
  await open(page, `/review?k=letter&id=G&${pide}`); await shown(page, "letter G");
  await expect(page.getByTestId("outdated")).toBeVisible(); await expect(page.getByTestId("verdict-correct")).toBeDisabled(); await expect(page.getByTestId("verdict-correction")).toBeEnabled();
});

test("accesibilidad: cada pantalla del modo, también en un teléfono", async ({ page, request }) => {
  const ctx = { avatar: null, clip_sha256: null, playback_sha256: null, glb_sha256: null }, add = async (id: string) => (await (await request.post(`${API}/reviews`, { headers: headers(), data: { item: { kind: "letter", id }, verdict: "needs_correction", text: "Más recto", part: "movement", hand: "right", severity: "low", fluent: null, context: ctx } })).json()).id as string;
  const q = await add("H"), r = await add("H"); manage("ask", q, "¿Qué dedo?"); manage("start", r, "recto → índice"); manage("ready", r, "Índice recto");
  await open(page, "/review?k=letter&id=H"); await shown(page, "letter H"); await expect(cards(page)).toHaveCount(2); await expect(page.getByTestId("review-waiting")).toBeVisible();
  for (const s of await page.locator("summary").all()) await s.click();
  await axe(page, "pregunta, lista para mirar e historial");
  await page.getByTestId("reopen").click(); await page.getByTestId("reopen-send").click(); await axe(page, "reabrir, con error");
  await page.getByTestId("verdict-correction").click(); await page.getByTestId("correction-done").click(); await expect(page.getByTestId("correction-text")).toHaveAttribute("aria-invalid", "true"); await axe(page, "corrección vacía");
  await page.getByTestId("correction-discard").click(); await expect(form(page)).toHaveCount(0);
  await page.getByTestId("kind-sign").click(); await axe(page, "lista de palabras"); await page.getByTestId("kind-letter").click();
  await page.setViewportSize({ width: 390, height: 844 }); await page.reload(); await shown(page, "letter H"); await axe(page, "teléfono");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "sin desplazamiento horizontal").toBeLessThanOrEqual(0);
  // todos en una sola consulta: uno por uno eran más de cien y, sin tarjeta gráfica, con los avatares activos cada una tarda 1,4 s (D-I8-92)
  const controles = await page.getByTestId("review-desk").locator("button:visible, select:visible, summary:visible").evaluateAll((es) => es.filter((e) => !e.closest('[data-testid="sign-player"]')).map((e) => { const b = e.getBoundingClientRect(); return { lado: Math.min(b.width, b.height), texto: e.textContent ?? "" }; }));
  expect(controles.length).toBeGreaterThan(30); for (const c of controles) expect(c.lado, c.texto).toBeGreaterThanOrEqual(44);
  await page.getByRole("button", { name: "Change", exact: true }).click(); await expect(page.getByTestId("review-gate")).toBeVisible(); await axe(page, "cambiar quién revisa");
});
