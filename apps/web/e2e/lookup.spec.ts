import { readFileSync } from "node:fs";
import type { APIRequestContext } from "@playwright/test";
import { conVista, expect, glbDe, hayActivos, sinVideos, test } from "./avatars";

const FIDELIDAD = JSON.parse(readFileSync(new URL("../src/lib/fidelity.json", import.meta.url), "utf8")) as { signs_i8: Record<string, string> };

/** Texto → Seña (I2.2): chips, aviso de gramática, reproductor paso a paso y "Practice this sign". Sin cámara. */
test("Texto → Seña: frase con seña, deletreo y número", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });      // el reproductor arranca en pausa: pasos deterministas
  await sinVideos(page);                                     // diccionario original; con los videos, ver la prueba siguiente
  await page.goto("/look-up");
  await page.getByTestId("lookup-input").fill("Thank you, Ana! 2 dogs");
  await page.getByTestId("lookup-go").click();
  const chips = page.getByTestId("chips").locator("li");
  await expect(chips).toHaveCount(4);
  await expect(chips.nth(0)).toContainText("thank you");
  await expect(chips.nth(1)).toContainText("A-N-A");
  await expect(chips.nth(2)).toContainText("number, fingerspelled");
  await expect(page.getByText("Word-by-word signing, not ASL grammar")).toBeVisible();
  await expect(page.getByText("Reference not yet validated by a Deaf signer")).toBeVisible();
  await expect(page.getByTestId("sign-player").locator("canvas")).toBeVisible();
  await expect(page.getByTestId("player-label")).toContainText("thank you");
  // paso a paso: siguiente seña → letra A, con su botón de práctica
  await page.getByTestId("all-controls").click(); await page.getByTestId("step-mode").check();
  await page.getByTestId("speed-0.25").click();
  await expect(page.getByTestId("speed-0.25")).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("next-sign").click();
  await expect(page.getByTestId("player-label")).toContainText("Letter A");
  await expect(page.getByTestId("practice-this")).toHaveAttribute("href", /letters\?letter=A/);
  // keyframes: avanzar no rompe
  await page.getByTestId("next-key").click();
  expect(errors).toEqual([]);
});

const MANIFIESTO = "/avatars/private/i8/activos.json";
/** el manifiesto de versiones nuevas de esta máquina; null si no está */
const activos = async (request: APIRequestContext) => { const r = await request.get(MANIFIESTO); return /json/.test(r.headers()["content-type"] ?? "") ? ((await r.json()) as { palabras?: Record<string, string> }) : null; };

/** Con los videos de referencia solo son señas las palabras que tienen video (regla de la persona, 19-12). */
test("Texto → Seña: con los videos de esta máquina, lo que no tiene video se deletrea", async ({ page, request }) => {
  const idx = await request.get("/avatars/private/lifeprint/index.json");
  test.skip(!/json/.test(idx.headers()["content-type"] ?? ""), "sin videos de referencia en esta máquina");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/look-up?q=mother%20ana");
  const chips = page.getByTestId("chips").locator("li");
  await expect(chips).toHaveCount(2);
  await expect(chips.nth(0)).toContainText("mother");
  await expect(chips.nth(1)).toContainText("A-N-A");
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-clip-key", "sign_LP:mother");
  await expect(page.getByTestId("lifeprint-note")).toBeVisible();
  await expect(page.getByTestId("fidelity-unreviewed").or(page.getByTestId("fidelity-low"))).toBeVisible();
});

/** I8 (P-04): THANK YOU vuelve como seña, con un clip local de `private/i8`; sin el manifiesto se deletrea, como antes. */
test("Texto → Seña: THANK YOU es una seña en esta máquina", async ({ page, request }) => {
  test.skip(!(await activos(request))?.palabras?.["thank you"], "sin el clip de THANK YOU en esta máquina");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/look-up?q=thank%20you");
  const chips = page.getByTestId("chips").locator("li"), player = page.getByTestId("sign-player");
  await expect(chips).toHaveCount(1);
  await expect(chips.locator("button")).toHaveAttribute("data-kind", "sign");
  await expect(player).toHaveAttribute("data-clip-key", "sign_LP:thank you");
  await expect(page.getByTestId("lifeprint-note")).toContainText("Lifeprint");
  // el aviso es el del estado registrado de este clip, que cambia cuando cambian las medidas (AMARILLA en T11, ROJA desde D-I8-60 por el recorrido)
  const estado = FIDELIDAD.signs_i8["LP:thank you"], [sale, noSale] = estado === "ROJA" ? ["fidelity-low", "fidelity-unreviewed"] : ["fidelity-unreviewed", "fidelity-low"];
  expect(["ROJA", "AMARILLA"]).toContain(estado);
  await expect(page.getByTestId(sale)).toBeVisible();
  await expect(page.getByTestId(noSale)).toHaveCount(0);
  await page.route(`**${MANIFIESTO}`, (r) => r.fulfill({ status: 404 }));
  await page.reload();
  await expect(chips).toHaveCount(2);
  await expect(chips.nth(0)).toContainText("T-H-A-N-K");
  await expect(chips.nth(1)).toContainText("Y-O-U");
});

/** I8 (P-21): el video de estas palabras no muestra su seña (APARTMENT y GOOD AFTERNOON eran la seña británica): se deletrean, con un aviso. */
test("Words y Look up: sin una seña válida, la palabra se deletrea con un aviso", async ({ page, request }) => {
  const idx = await request.get("/avatars/private/lhts/index.json");
  test.skip(!/json/.test(idx.headers()["content-type"] ?? ""), "sin videos de referencia en esta máquina");
  const pedidos: string[] = [];
  page.on("request", (r) => { if (r.url().includes(".f16")) pedidos.push(r.url()); });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const player = page.getByTestId("sign-player"), aviso = page.getByTestId("no-sign");
  for (const [w, letra] of [["apartment", "A"], ["good afternoon", "G"], ["computer", "C"]]) {
    await page.goto(`/words?w=${encodeURIComponent(`LP:${w}`)}`);
    await expect(page.getByTestId("word-title")).toHaveText(w);
    await expect(aviso).toContainText("No sign available");
    await expect(player).toHaveAttribute("data-clip-key", `letter_${letra}`);
    await expect(page.getByTestId("lifeprint-note")).toHaveCount(0);
    await page.goto(`/look-up?q=${encodeURIComponent(w)}`);
    await expect(page.getByTestId("chips").locator("li")).toHaveCount(1);
    await expect(page.getByTestId("chips").locator("button")).toHaveAttribute("data-kind", "spell");
    await expect(aviso).toContainText(w);
    await expect(player).toHaveAttribute("data-clip-key", `letter_${letra}`);
  }
  expect(pedidos, "no se descarga ningún clip de seña").toEqual([]);
  // un título de capítulo no sale en Words; una palabra con seña no lleva el aviso
  await page.goto("/words");
  await page.getByTestId("words-filter").fill("tips");
  await expect(page.getByTestId("words-empty")).toContainText("tips");       // N05: la búsqueda mira en todas las palabras
  await page.goto("/words?w=LP%3Agood%20morning");
  await expect(player).toHaveAttribute("data-clip-key", "sign_LP:good morning");
  await expect(aviso).toHaveCount(0);
});

/** I8 (P-05): el diccionario local tiene "palabras" de una letra (c a z), pero buscar una letra muestra la de Spelling. */
test("Texto → Seña: cada palabra usa la seña que lleva su nombre, no la de otra que la tiene como variante", async ({ page, request }) => {
  test.skip(!/json/.test((await request.get("/avatars/private/lhts/index.json")).headers()["content-type"] ?? ""), "sin videos de referencia en esta máquina");
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/look-up");
  for (const w of ["store", "dad", "mom", "grandpa", "grandma", "food", "alligator", "present", "goodbye", "repeat", "broken", "debit card", "spirit", "vaccine", "shop"]) {
    await page.getByTestId("lookup-input").fill(w); await page.getByTestId("lookup-go").click();
    const chips = page.getByTestId("chips").locator("li"); await expect(chips).toHaveCount(1); await expect(chips.first()).toContainText(w); await expect(page.getByTestId("player-label")).toContainText(w, { ignoreCase: true });
  }
  const store = page.waitForRequest(/gqLwL33hXKg_03220/); await page.reload(); await page.getByTestId("lookup-input").fill("i need to go to the store"); await page.getByTestId("lookup-go").click(); await store;
  await expect(page.getByTestId("chips").locator("li").last()).toContainText("store");
});

test("Texto → Seña: una sola letra muestra la letra de Spelling, no el video del diccionario", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const chips = page.getByTestId("chips").locator("li"), player = page.getByTestId("sign-player");
  for (const q of ["c", "I", "j"]) {
    await page.goto(`/look-up?q=${q}`);
    await expect(chips).toHaveCount(1);
    await expect(chips.locator("button")).toHaveAttribute("data-kind", "spell");
    await expect(player).toHaveAttribute("data-clip-key", `letter_${q.toUpperCase()}`);
    await expect(page.getByTestId("player-label")).toContainText(`Letter ${q.toUpperCase()}`);
    await expect(page.getByTestId("lifeprint-note")).toHaveCount(0);
  }
  await expect(page.getByText("J and Z move: the signer traces them in the air")).toBeVisible();
  // desde el diccionario integrado pasa lo mismo
  await page.goto("/look-up?q=mother");
  await page.getByTestId("lookup-input").fill("K");
  await page.getByTestId("lookup-go").click();
  await expect(player).toHaveAttribute("data-clip-key", "letter_K");
});

test("Texto → Seña: J/Z con aviso de movimiento", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });      // arranca en pausa: la letra activa no avanza sola
  await page.goto("/look-up?q=jazz");
  await expect(page.getByTestId("chips")).toContainText("J-A-Z-Z");
  await expect(page.getByText("J and Z move: the signer traces them in the air")).toBeVisible();
  const player = page.getByTestId("sign-player");
  await expect(player).toHaveAttribute("data-clip", "clean");          // el trazo sale del clip, no de la foto fija
  await expect(player).toContainText("Moving letter: the little finger traces a J");
  await expect(page.getByText(/shown as static/)).toHaveCount(0);
  // "What to watch" tampoco puede decir que la letra se queda quieta
  await page.getByTestId("all-controls").click(); await page.getByTestId("step-mode").check();
  const watch = page.getByTestId("watch-panel");
  await expect(watch).toContainText("The little finger traces a J");
  await expect(watch).not.toContainText("Holds still");
  await page.getByTestId("next-sign").click();
  await expect(watch).toContainText("Holds still");                   // A
  await page.getByTestId("next-sign").click();
  await expect(player).toContainText("Moving letter: the index finger traces a Z");
  await expect(watch).toContainText("The index finger traces a Z");
});

test("diccionario integrado: buscar → ver", async ({ page }) => {
  await page.goto("/look-up");
  await page.getByPlaceholder("Filter…").fill("mother");
  await page.getByRole("button", { name: "mother", exact: true }).click();
  await expect(page).toHaveURL(/look-up\?q=mother/);
  await expect(page.getByTestId("practice-this")).toHaveAttribute("href", /practice\/words\?sign=ASLLEX/);
});

/** I3: selector de vista recordado en el dispositivo, panel "What to watch" y controles nuevos de la barra. */
test("reproductor I3/I3.1: Woman/Man, qué mirar, bucle y repetir; vistas extra solo con ?debug=1", async ({ page, request, avatars }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/look-up?q=hello");
  const player = page.getByTestId("sign-player");
  await expect(player.locator("canvas")).toBeVisible();
  await expect(player).toHaveAttribute("data-view", "woman");          // por defecto: Woman
  // I3.1 (D-I3.1-01): en la interfaz solo Woman y Man
  // las vistas privadas de I5 ("likeness") solo aparecen si su GLB está en esta máquina (fuera de git)
  await expect(page.getByTestId("view-select").locator("option").filter({ hasNotText: "likeness" })).toHaveCount(2);
  await page.getByTestId("all-controls").click(); await page.getByTestId("step-mode").check();
  await expect(page.getByTestId("watch-panel")).toContainText("Active hand");
  await expect(page.getByTestId("loop")).toHaveAttribute("aria-pressed", "false");          // sin bucle con movimiento reducido
  await page.getByTestId("loop").click();
  await expect(page.getByTestId("loop")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("repeat-sign").click();
  await page.getByTestId("view-select").selectOption("man");
  await expect(player).toHaveAttribute("data-view", "man");
  await page.reload();
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-view", "man");        // recordado en el dispositivo
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
  await page.goto("/look-up?q=hello&debug=1");
  const opciones = page.getByTestId("view-select").locator("option").filter({ hasNotText: "likeness" });
  if (avatars === "activos" && await hayActivos(request)) {
    // I7: con los avatares nuevos no hay vistas extra, ni con ?debug=1; siguen en ?avatar=legacy
    await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
    await expect(opciones).toHaveCount(2);
    await page.evaluate(() => { const k = "signseal.settings.v1", s = JSON.parse(localStorage.getItem(k)!); s.state.avatarView = "skeleton"; localStorage.setItem(k, JSON.stringify(s)); });
  } else {
    // Simple, Skeleton y Classic siguen accesibles (no se borraron); I4: también los avatares de I3
    await expect(opciones).toHaveCount(7);
    await page.getByTestId("view-select").selectOption("woman_i3");
    await expect(page.getByTestId("sign-player")).toHaveAttribute("data-avatar", "ready", { timeout: 60_000 });
    for (const v of ["skeleton", "classic", "simple", "woman", "skeleton"]) {
      await page.getByTestId("view-select").selectOption(v);
      await expect(page.getByTestId("sign-player")).toHaveAttribute("data-view", v);
    }
  }
  // una vista de depuración guardada no aparece fuera de ?debug=1: se ve Woman
  await page.goto("/look-up?q=hello");
  await expect(page.getByTestId("sign-player")).toHaveAttribute("data-view", "woman");
  await expect(page.getByTestId("avatar-error")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("reproductor I3.1: con ?debug=1, si el GLB no carga, mensaje y figura simple detrás", async ({ page, request, avatars }) => {
  const ruta = await glbDe(request, avatars, "woman");
  await page.route((u) => u.pathname === ruta, (r) => (r.request().method() === "GET" ? r.fulfill({ status: 404, body: "" }) : r.continue()));
  await conVista(page, "woman");
  await page.goto("/look-up?q=hello&debug=1");
  await expect(page.getByTestId("avatar-error")).toContainText("The 3D signer couldn't load.", { timeout: 20_000 });
  await expect(page.getByTestId("avatar-error")).toContainText("Debug: showing the simple figure");
  await expect(page.getByTestId("sign-player").locator("canvas")).toBeVisible();
});
