/** Manos sintéticas para las E2E de práctica: entran por `window.__signsealHands` (solo en desarrollo) y recorren la rejilla, el recuadro, M1 y la sesión de verdad. */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { applyHandshape, avatarHandPoints, type HandLib, letterPose, setHandOrient, solveLetter } from "@signseal/asl-core";
import { conVista, expect } from "./avatars";

const leer = (f: string) => JSON.parse(readFileSync(path.resolve(import.meta.dirname, f), "utf8"));
/** Biblioteca pública de manos. El avatar tiene la vertical hacia arriba, y la imagen, hacia abajo: por eso se giran los puntos */
const LIB: HandLib = leer("../../../tools/avatars/handshapes.json"), giro = (H: number[][]) => H.map(([x, y, z]) => [x, -y, -z]);
const cinco = solveLetter(null, 1, "right");
setHandOrient(cinco, "right", { fingers: [0, 1, 0.06], palm: [0, -0.06, 1] }); applyHandshape(cinco, "right", LIB.shapes["5"].shape);
/** 21 puntos con la misma escala en los dos ejes: las manos reales de alfabeto.json, menos B, S y T, que M1 no reconoce y salen de la biblioteca, como la "5" */
export const MANOS: Record<string, number[][]> = {
  ...Object.fromEntries((leer("../.artifacts/modelos-v1.0.1/datos/alfabeto.json") as { letra: string; mano: number[][]; ancho: number; alto: number }[]).map((m) => [m.letra, m.mano.map(([x, y, z]) => [(x * m.ancho) / m.alto, y, (z * m.ancho) / m.alto])])),
  ...Object.fromEntries(["B", "S", "T"].map((L) => [L, giro(avatarHandPoints(letterPose(LIB, L, "right"), "right"))])), 5: giro(avatarHandPoints(cinco, "right")),
};
/**
 * Números 1 a 9 (N09): "n7" es una mano real de ASL-HG con la palma hacia la cámara (CC BY 4.0; `numeros.json` dice de dónde sale). De ella salen "izq7", la misma con la
 * izquierda; "dorso7", girada para enseñar el dorso, que es un cálculo y no una foto; y "lado7", acostada 80°. La "5" de arriba es la mano abierta del avatar.
 */
const NUMEROS = leer("../../../packages/vision/test/numeros.json").manos as Record<string, number[][]>;
for (const [n, H] of Object.entries(NUMEROS)) Object.assign(MANOS, { [`n${n}`]: H, [`izq${n}`]: H.map(([x, y, z]) => [-x, y, z]), [`dorso${n}`]: H.map(([x, y, z]) => [-x, y, -z]), [`lado${n}`]: H.map(([x, y, z]) => [0.17 * x - 0.98 * y, 0.98 * x + 0.17 * y, z]) });

/** Sin avatar: sin tarjeta gráfica, dibujarlo ocupa la máquina y atrasa los relojes. */
export async function sinAvatar(page: Page, ajustes: Record<string, unknown> = {}) {
  await conVista(page, "skeleton", ajustes);
  await page.addInitScript(() => {
    const contexto = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, ...x: unknown[]) { return /webgl/.test(k) ? null : (contexto as (...a: unknown[]) => unknown).call(this, k, ...x); } as typeof contexto;
  });
}
/** abre una práctica y cambia la cámara por las manos sintéticas; empieza sin ninguna mano */
export async function abrirConManos(page: Page, ruta: string) {
  await page.goto(ruta);
  await expect(page.getByTestId("state-frame")).toBeVisible({ timeout: 90_000 });
  await page.waitForFunction(() => !!window.__signsealHands);
  await poner(page, null);
}
/** Pone la mano de esa letra, la mano abierta ("5"), la de un número ("n7") o ninguna. `dx`: cuánto se corre del centro del recuadro, en anchos del recuadro. */
export async function poner(page: Page, que: string | null, dx = 0) {
  await page.evaluate(([mano, dx]) => {
    if (!mano) { window.__signsealHands!(null); return; }
    const v = document.querySelector("video")!, W = v.videoWidth, H = v.videoHeight, a = W / H, espejo = v.classList.contains("-scale-x-100");
    // centro del recuadro que se ve → punto de la cámara (la imagen llena el escenario)
    const e = v.getBoundingClientRect(), r = document.querySelector("[data-testid=state-frame]")!.getBoundingClientRect(), s = Math.max(e.width / W, e.height / H);
    const px = (r.left + r.width * (0.5 + dx) - e.left - e.width / 2) / s / W, p = [0.5 + (espejo ? -px : px), 0.5 + (r.top + r.height / 2 - e.top - e.height / 2) / s / H];
    const palma = [0, 1].map((c) => [0, 5, 9, 13, 17].reduce((t, i) => t + mano[i][c], 0) / 5), ys = mano.map((m) => m[1]), k = 0.3 / (Math.max(...ys) - Math.min(...ys));
    window.__signsealHands!(mano.flatMap(([x, y, z]) => [p[0] + ((x - palma[0]) * k) / a, p[1] + (y - palma[1]) * k, (z * k) / a]));
  }, [que && MANOS[que], dx] as const);
}

export interface Paso { t: number; estado: string; letrero: string; cuenta: string | null; letra: string | null; avance: string | null }
/** Anota cada cambio de la pantalla con su hora (s), y todo lo que toca la persona. */
export async function grabar(page: Page) {
  await page.evaluate(() => {
    const V = window as unknown as { __pasos: Paso[]; __toques: string[] }, q = (t: string) => document.querySelector(`[data-testid=${t}]`)?.textContent ?? null, t0 = performance.now(); let antes = "";
    V.__pasos = []; V.__toques = [];
    for (const e of ["pointerdown", "click", "keydown", "touchstart", "wheel"]) window.addEventListener(e, () => { V.__toques.push(e); }, true);
    const mirar = () => {
      const p = { estado: (document.querySelector("[data-testid=camera-stage]") as HTMLElement | null)?.dataset.state ?? "-", letrero: q("stage-state") ?? "", cuenta: q("countdown"), letra: q("target-letter") ?? q("target-word"), avance: q("session-progress") }, s = JSON.stringify(p);
      if (s !== antes) { antes = s; V.__pasos.push({ t: (performance.now() - t0) / 1000, ...p }); }
    };
    mirar(); new MutationObserver(mirar).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  });
}
export const pasos = (page: Page) => page.evaluate(() => (window as unknown as { __pasos: Paso[] }).__pasos);
export const toques = (page: Page) => page.evaluate(() => (window as unknown as { __toques: string[] }).__toques);
