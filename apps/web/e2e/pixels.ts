import type { Locator, Page } from "@playwright/test";

/** Lectura de píxeles en memoria: no se guarda ninguna captura. Sin `fetch(data:…)`, que la política de contenido bloquea. */

/** fracción de píxeles que cambia entre dos capturas */
export function diff(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(async ([a64, b64]) => {
    const load = async (s: string) => { const bm = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))]));
      const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext("2d")!; g.drawImage(bm, 0, 0); return g.getImageData(0, 0, bm.width, bm.height); };
    const A = await load(a64), B = await load(b64);
    let ch = 0;
    for (let i = 0; i < A.data.length; i += 4) if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 30) ch++;
    return ch / (A.data.length / 4);
  }, [a.toString("base64"), b.toString("base64")] as const);
}

/** en la zona central: fracción que difiere del fondo y fracción que cambia entre dos capturas */
export function stats(page: Page, a: Buffer, b: Buffer): Promise<{ fg: number; changed: number }> {
  return page.evaluate(async ([a64, b64]) => {
    const load = async (s: string) => { const bm = await createImageBitmap(new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))]));
      const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext("2d")!; g.drawImage(bm, 0, 0); return g.getImageData(0, 0, bm.width, bm.height); };
    const A = await load(a64), B = await load(b64), { width: W, height: H } = A;
    const x0 = Math.floor(W * 0.2), x1 = Math.floor(W * 0.8), y0 = Math.floor(H * 0.15), y1 = Math.floor(H * 0.95);
    const bg = [0, 1, 2].map((k) => A.data[(2 * W + 2) * 4 + k]);           // esquina superior izquierda = fondo
    let fg = 0, ch = 0, n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * W + x) * 4; n++;
      if (Math.abs(A.data[i] - bg[0]) + Math.abs(A.data[i + 1] - bg[1]) + Math.abs(A.data[i + 2] - bg[2]) > 60) fg++;
      if (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]) > 30) ch++;
    }
    return { fg: fg / n, changed: ch / n };
  }, [a.toString("base64"), b.toString("base64")] as const);
}

/**
 * En todo el lienzo: fracción ocupada por el avatar y altura (0 = arriba) de su primer píxel. Se mide sobre un fondo verde
 * liso y sin las etiquetas: contra el degradado claro de la página, la ropa y la piel claras contaban como fondo.
 */
export async function cover(page: Page, canvas: Locator): Promise<{ fg: number; top: number }> {
  const visor = page.getByTestId("sign-player");
  const capas = (v: string) => visor.locator(".absolute").evaluateAll((xs, w) => { for (const x of xs) (x as HTMLElement).style.visibility = w; }, v);
  const fondo = (on: boolean) => canvas.evaluate((el, o) => { const s = el.parentElement!.style; s.background = o ? "#00ff00" : ""; s.borderRadius = o ? "0" : ""; s.boxShadow = o ? "none" : ""; }, on);
  await capas("hidden"); await fondo(true);                  // por CSSOM: la política de contenido bloquea `<style>`
  const png = (await canvas.screenshot()).toString("base64");
  await fondo(false); await capas("");
  return page.evaluate(async (a64) => {
    const bm = await createImageBitmap(new Blob([Uint8Array.from(atob(a64), (c) => c.charCodeAt(0))]));
    const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext("2d")!; g.drawImage(bm, 0, 0);
    const { data: D, width: W, height: H } = g.getImageData(0, 0, bm.width, bm.height);
    let fg = 0, top = H;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = (y * W + x) * 4;
      if (D[i] + 255 - D[i + 1] + D[i + 2] > 80) { fg++; if (y < top) top = y; }
    }
    return { fg: fg / (W * H), top: top / H };
  }, png);
}

/** el lienzo del avatar entero a la vista: la barra fija de la página, arriba, lo tapaba en parte */
export async function aLaVista(canvas: Locator) {
  await canvas.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - (document.querySelector("header")?.getBoundingClientRect().bottom ?? 0) - 8));
}
export const seek = (page: Page, v: number) => page.getByRole("slider", { name: "Position" }).evaluate((el, x) => {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!; set.call(el, String(x)); el.dispatchEvent(new Event("input", { bubbles: true }));
}, v);

/** silueta de lo que hay en un lienzo: una rejilla de 48 × 48 y sus bordes izquierdo y derecho (0 a 1), sobre un fondo verde liso */
export async function silueta(page: Page, canvas: Locator): Promise<{ filas: boolean[][]; x0: number; x1: number }> {
  const fondo = (on: boolean) => canvas.evaluate((el, o) => { const s = el.parentElement!.style; s.background = o ? "#00ff00" : ""; s.borderRadius = o ? "0" : ""; s.boxShadow = o ? "none" : "";
    for (const x of el.parentElement!.parentElement!.querySelectorAll<HTMLElement>(".absolute")) x.style.visibility = o ? "hidden" : ""; }, on);
  await fondo(true); const png = (await canvas.screenshot()).toString("base64"); await fondo(false);
  return page.evaluate(async (a64) => {
    const bm = await createImageBitmap(new Blob([Uint8Array.from(atob(a64), (c) => c.charCodeAt(0))])), N = 48;
    const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext("2d")!; g.drawImage(bm, 0, 0);
    const { data: D, width: W, height: H } = g.getImageData(0, 0, bm.width, bm.height), filas = Array.from({ length: N }, () => Array<boolean>(N).fill(false));
    let x0 = W, x1 = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = (y * W + x) * 4; if (D[i] + 255 - D[i + 1] + D[i + 2] > 80) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
    for (let r = 0; r < N; r++) for (let k = 0; k < N; k++) { const i = (Math.floor(((r + 0.5) * H) / N) * W + Math.floor(((k + 0.5) * W) / N)) * 4; filas[r][k] = D[i] + 255 - D[i + 1] + D[i + 2] > 80; }
    return { filas, x0: x0 / W, x1: x1 / W };
  }, png);
}
