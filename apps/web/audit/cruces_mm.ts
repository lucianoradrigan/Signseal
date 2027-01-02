/**
 * Lo que entra un brazo en otro, sin tarjeta gráfica (D-I8-86): las mismas cuentas de `cruces.ts`, en Node.
 *   [PARTE=i/n] SIGNSEAL_AVATARES=r3|r4 node tools/audit/cargador.mjs cruces_mm.ts <salida.json> [palabra,palabra… | 0 = todas]
 */
import path from "node:path"; import { writeFileSync } from "node:fs";
import { cargarAvatar } from "./avatar"; import { cargarCatalogo, palabra, QUIENES, WEB } from "./catalogo"; import { ASL_MODELS } from "@/lib/playerPoses"; import { medirMm } from "./cruces_dibujo"; import { tramoDe } from "./medir"; import { UC } from "./cruces";
export default async function ([salida, cuales = "0"]: string[]) {
  const [pi, pn] = (process.env.PARTE ?? "0/1").split("/").map(Number), t0 = Date.now(), cat = await cargarCatalogo(), S = (cuales === "0" ? cat.signs : cuales.split(",").map((w) => cat.signs.find((s) => s.glosa === w.replaceAll("_", " "))!).filter(Boolean)).filter((_, k) => k % pn === pi), T: unknown[] = [];
  for (const q of QUIENES) { const av = await cargarAvatar(path.join(WEB, "public", ASL_MODELS[q])); for (const s of S) { const a = await palabra(cat, s), t = tramoDe(a), I = Array.from({ length: t.b - t.a }, (_, k) => t.a + k).filter((_, k) => k % UC.paso === 0), C = medirMm(av, { poses: [...a.poses], base: a.base, cuadros: I });
    const f = { glosa: s.glosa, q, mm: [0, 1, 2, 3, 4, 5].map(() => [0, 0, 0]), fino: [0, 1, 2, 3, 4].map(() => [0, 0, 0]), /** tela estirada: mm y cuadro */ tira: [0, 0] }; C.forEach((c, k) => { if (c.tira > f.tira[0]) f.tira = [c.tira, I[k]]; for (const w of ["mm", "fino"] as const) f[w].forEach((g, j) => { const x = c[w][j]; if (x > g[0]) { g[0] = x; g[2] = I[k]; } if (k) g[1] = Math.max(g[1], Math.min(x, C[k - 1][w][j])); }); }); T.push(f); } }
  writeFileSync(salida, JSON.stringify(T)); console.log(`${S.length} palabras, ${Math.round((Date.now() - t0) / 1000)} s`);
}
