import { type APIRequestContext, expect, type Page, test as base } from "@playwright/test";

/**
 * Con qué avatares corre cada prueba (I8, P1). "activos": los que ve la persona, `/models/avatar_asl_*.glb` si están en
 * esta máquina. "legacy": los públicos, pidiéndolos en la URL con `?avatar=legacy`, como lo haría ella. Los proyectos
 * `legacy-*` de playwright.config.ts repiten las mismas pruebas con la segunda opción.
 * Al terminar se comprueba que no se haya descargado ningún GLB del otro grupo: así no se prueba el avatar equivocado sin
 * enterarse.
 */
export type Avatars = "activos" | "legacy";
const ACTIVO = { woman: "/models/avatar_asl_mujer_r4b.glb", man: "/models/avatar_asl_hombre_r4b.glb" };
const PUBLICO = { woman: "/avatars/woman_comic.glb", man: "/avatars/man_comic.glb" };

export async function hayActivos(request: APIRequestContext): Promise<boolean> {
  const ok = await Promise.all(Object.values(ACTIVO).map(async (u) => { const r = await request.head(u); return r.ok() && !/text\/html/.test(r.headers()["content-type"] ?? ""); }));
  return ok.every(Boolean);
}
/** ruta del GLB que debe pedir la vista */
export async function glbDe(request: APIRequestContext, avatars: Avatars, view: "woman" | "man"): Promise<string> {
  if (avatars === "activos" && await hayActivos(request)) return ACTIVO[view];
  if (avatars === "activos") test.info().annotations.push({ type: "avatar", description: "sin GLB privados en esta máquina: se probó el público" });
  return PUBLICO[view];
}
const conLegacy = (url: string) => {
  const [resto, hash] = url.split("#"), [ruta, q] = resto.split("?");
  const p = new URLSearchParams(q);
  if (p.has("avatar")) return url;
  return `${ruta}?${q ? `${q}&` : ""}avatar=legacy${hash ? `#${hash}` : ""}`;
};

export const test = base.extend<{ avatars: Avatars }>({
  avatars: ["activos", { option: true }],
  page: async ({ page, avatars, request }, use) => {
    const glb = new Set<string>();
    page.on("request", (r) => { const p = new URL(r.url()).pathname; if (r.method() === "GET" && p.endsWith(".glb")) glb.add(p); });
    if (avatars === "legacy") { const goto = page.goto.bind(page); page.goto = (url, o) => goto(conLegacy(url), o); }
    await use(page);
    const ajeno = avatars === "legacy" ? /^\/models\/avatar_asl/ : await hayActivos(request) ? /^\/avatars\// : /^$/;
    if (!test.info().annotations.some((a) => a.type === "glb-ajeno")) expect([...glb].filter((p) => ajeno.test(p)), `GLB de otro grupo con avatares "${avatars}"`).toEqual([]);
  },
});
export { expect };

/** WHAT en Words: `/words` a secas ya no muestra un avatar (N05). En una máquina sin sus videos, sale la primera pregunta con seña */
export const PALABRA = "/words?c=question-words&w=LP:what";
/** sin los videos de referencia de esta máquina: el diccionario original completo y sus clips limpios */
export async function sinVideos(page: Page) {
  await page.route(/\/avatars\/private\/(lifeprint|lhts)\/index\.json$/, (r) => r.fulfill({ json: { senas: [] } }));
}
/** la persona ya pasó la bienvenida y eligió esta vista. `controls`: con todos los controles del reproductor a la vista; lo de fábrica lo prueba `presentacion.spec.ts` */
export async function conVista(page: Page, view: string, extra: Record<string, unknown> = {}) {
  await page.addInitScript((s) => { if (!localStorage.getItem("signseal.settings.v1")) localStorage.setItem("signseal.settings.v1", s); }, JSON.stringify({ state: { avatarView: view, onboarded: true, controls: true, ...extra }, version: 0 }));
}
/** Espera a que terminen los fundidos (M10). A media entrada, un texto medio transparente todavía no tiene su contraste, y axe lo contaría como falla. */
export const quieta = (page: Page) => page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => Number(a.effect?.getComputedTiming().endTime) < 2000).map((a) => a.finished)).then(() => {}));
