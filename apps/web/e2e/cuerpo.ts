/** Una persona sintética para las E2E de Word practice: entra por `window.__signsealBody` (solo en desarrollo) y recorre la rejilla, el segmentador, M2 y la sesión de verdad. */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { conVista, expect } from "./avatars";
import { MANOS } from "./manos";

const DATOS = path.resolve(import.meta.dirname, "../.artifacts/modelos-v1.0.1/datos"), N = 132 * 4, HOMBROS = [53, 54], CODOS_Y_MANOS = [55, 65];
interface Sena { sign_id: string; glosa: string; plantilla: string }
const LEXICO = (JSON.parse(readFileSync(path.join(DATOS, "lexico.json"), "utf8")) as { senas: Sena[] }).senas;
/** Señas que M2 reconoce en esta cadena con cualquier reposo antes, de 0 a 4 s (182 de 205). Las sesiones de estas pruebas salen de aquí, para saber qué debe pasar. */
export const SENAS = ["night", "cat", "book", "horse", "cow", "bird", "tiger", "milk", "radio", "shower", "water", "pig"];
const sena = (g: string) => LEXICO.find((s) => s.glosa === g)!;
export const idDe = (g: string) => sena(g).sign_id;

const leer = (g: string): number[][] => {
  const b = readFileSync(path.join(DATOS, sena(g).plantilla)), u = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const x = Array.from(u, (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e === 0 ? s * 2 ** -14 * (f / 1024) : e === 31 ? (f ? NaN : s * Infinity) : s * 2 ** (e - 15) * (1 + f / 1024); });
  return Array.from({ length: x.length / N }, (_, k) => x.slice(k * N, k * N + N));
};
/** el cuerpo de esa plantilla, quieto y con los brazos abajo, fuera de la imagen */
const reposo = (c: number[]) => c.map((v, i) => (i < 42 * 4 || (i >= CODOS_Y_MANOS[0] * 4 && i < CODOS_Y_MANOS[1] * 4) ? NaN : v));
const BASE = reposo(leer("cat")[0]);
/** centro y ancho de los hombros (mediana), con la misma escala en los dos ejes */
const hombros = (cs: number[][]) => {
  const m = (k: number, j: number) => { const v = cs.map((c) => c[k * 4 + j]).filter((x) => x === x).sort((a, b) => a - b); return v[v.length >> 1]; }, [l, r] = HOMBROS;
  return { x: (m(l, 0) + m(r, 0)) / 2, y: (m(l, 1) + m(r, 1)) / 2, ancho: Math.hypot(((m(l, 0) - m(r, 0)) * 9) / 16, m(l, 1) - m(r, 1)) };
};
/**
 * La seña, hecha por la persona de `BASE`: cada plantilla la grabó alguien de otro tamaño y en otro lugar. El preprocesado mide con los hombros de los
 * últimos 2 s, así que cambiar de cuerpo al empezar la seña la deforma: "night" salía "pig" con más de 0,2 s de reposo antes.
 */
const cuadros = (g: string): number[][] => {
  const cs = leer(g), a = hombros(cs), b = hombros([BASE]), k = b.ancho / a.ancho;
  return cs.map((c) => c.map((v, i) => (i % 4 === 0 ? b.x + (v - a.x) * k : i % 4 === 1 ? b.y + (v - a.y) * k : i % 4 === 2 ? v * k : v)));
};
/** mano abierta a la altura del hombro derecho. Las plantillas vienen de una cámara vertical de 9:16 */
const abierta = () => {
  const c = BASE.slice(), M = MANOS[5], k = 0.16 / (Math.max(...M.map((m) => m[1])) - Math.min(...M.map((m) => m[1]))), x0 = c[HOMBROS[1] * 4], y0 = c[HOMBROS[1] * 4 + 1];
  M.forEach(([x, y, z], j) => { const i = (21 + j) * 4; c[i] = x0 + ((x - M[0][0]) * k * 16) / 9; c[i + 1] = y0 + (y - M[0][1]) * k; c[i + 2] = (z * k * 16) / 9; c[i + 3] = 1; });
  return c;
};
export type Que = "reposo" | "abierta" | "nadie" | "sin cara" | { sena: string };
/** `x`, `y`: cuánto se corre en la imagen, en [0, 1]. `tapada`: en qué parte de los cuadros del medio no se ve la mano. */
export interface Donde { x?: number; y?: number; tapada?: number }
/** Cambia lo que hace la persona: queda quieta, muestra la mano abierta, no está, o hace una seña una vez y baja las manos. */
export async function hacer(page: Page, que: Que, { x: dx = 0, y: dy = 0, tapada = 0 }: Donde = {}) {
  let f = que === "nadie" ? null : que === "reposo" ? [BASE] : que === "abierta" ? [abierta()] : que === "sin cara" ? [BASE.map((v, i) => (i >= 67 * 4 ? NaN : v))] : [...cuadros(que.sena), BASE];
  if (f && tapada) { const n = f.length - 1, a = (n * (1 - tapada)) / 2; f = f.map((c, t) => (t >= a && t < n - a ? c.map((v, i) => (i < 42 * 4 ? NaN : v)) : c)); }
  await page.evaluate(({ f, dx, dy }) => {
    const v = document.querySelector("video")!, a = 9 / 16 / (v.videoWidth / v.videoHeight);       // misma forma en la cámara que haya
    window.__signsealBody!(f && f.map((c) => c.map((x, i) => (i % 4 === 0 ? 0.5 + dx + (x - 0.5) * a : i % 4 === 1 ? x + dy : i % 4 === 2 ? x * a : x))));
  }, { f, dx, dy });
}
/** Sin avatar: sin tarjeta gráfica, dibujarlo le quita cuadros al motor. Las palabras de la sesión salen solo de `senas`. */
export async function abrirSenas(page: Page, { ruta = "/practice/words", senas = SENAS }: { ruta?: string; senas?: string[] } = {}) {
  await page.route("**/api/v1/signs", async (r) => { const res = await r.fetch(), j = await res.json() as { senas: Sena[] }; await r.fulfill({ response: res, json: { ...j, senas: j.senas.map((s) => (senas.includes(s.glosa) ? s : { ...s, plantilla: null })) } }); });
  await page.goto(ruta);
  const bajar = page.getByTestId("words-download"), empezar = page.getByTestId("start");
  await expect(bajar.or(empezar).first()).toBeVisible();
  if (await bajar.isVisible()) await bajar.getByRole("button").click();
  await expect(empezar).toBeEnabled({ timeout: 120_000 });
  await page.waitForFunction(() => !!window.__signsealBody);
  await hacer(page, "reposo");
  await expect(page.getByTestId("camera-stage")).toHaveAttribute("data-state", "ready");
}
export { conVista };
