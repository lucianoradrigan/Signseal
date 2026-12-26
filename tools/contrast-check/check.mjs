#!/usr/bin/env node
/**
 * Contraste WCAG 2.2 de los tokens de color (I3, D-I3-05). Lee `@theme` de apps/web/src/styles/app.css, resuelve los alias
 * var(--…) y comprueba cada combinación usada en la UI. Texto normal ≥ 4,5:1; componentes de UI y texto grande ≥ 3:1.
 * Uso: node tools/contrast-check/check.mjs [--json out.json] [--md out.md]. Sale con código 1 si alguna combinación falla.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const css = readFileSync(join(root, "apps/web/src/styles/app.css"), "utf8");
const theme = css.slice(css.indexOf("@theme"), css.indexOf("}", css.indexOf("@theme")));
const raw = Object.fromEntries([...theme.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const resolve = (n, d = 0) => { const v = raw[n]; if (!v) throw new Error(`token ${n} no existe`); const m = v.match(/var\(--color-([\w-]+)\)/); return m && d < 5 ? resolve(m[1], d + 1) : v; };
const lum = (hex) => {
  const h = hex.replace("#", ""), c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const l = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
};
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// el velo sobre la cámara es translúcido: su peor caso es la imagen totalmente blanca detrás. Se calcula del token, así que bajarle la opacidad se nota aquí
const [, cr, cg, cb, ca] = resolve("scrim").match(/rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/) ?? [];
if (ca === undefined) throw new Error("--color-scrim debe ser rgb(r g b / a)");
raw["scrim-blanco"] = "#" + [cr, cg, cb].map((c) => Math.round(c * ca + 255 * (1 - ca)).toString(16).padStart(2, "0")).join("");

// [primer plano, fondo, mínimo, uso]
const PAIRS = [
  ["ink", "paper", 4.5, "texto principal sobre blanco"],
  ["ink", "surface", 4.5, "texto sobre superficie"],
  ["muted", "paper", 4.5, "texto secundario sobre blanco"],
  ["muted", "surface", 4.5, "texto secundario sobre superficie"],
  ["ink", "page", 4.5, "texto principal sobre el fondo de página"],
  ["muted", "page", 4.5, "texto secundario sobre el fondo de página"],
  ["brand-900", "page", 4.5, "botón fantasma / enlaces sobre el fondo de página"],
  ["brand-700", "page", 3, "foco visible sobre el fondo de página"],
  ["field", "page", 3, "borde de campos sobre el fondo de página"],
  ["brand-100", "brand-900", 4.5, "texto secundario en la portada morada"],
  ["muted", "brand-100", 4.5, "texto secundario sobre estado seleccionado"],
  ["paper", "brand-900", 4.5, "botón principal (texto blanco sobre morado)"],
  ["paper", "brand-700", 4.5, "texto blanco sobre morado medio (pasos, chips activos)"],
  ["brand-900", "paper", 4.5, "botón fantasma / enlaces morados"],
  ["brand-700", "paper", 4.5, "texto morado medio sobre blanco"],
  ["brand-950", "brand-100", 4.5, "badge / aviso morado"],
  ["brand-950", "brand-200", 4.5, "hover de superficies moradas"],
  ["brand-900", "brand-100", 4.5, "botón fantasma en hover"],
  ["brand-700", "paper", 3, "foco visible (contorno) sobre blanco"],
  ["brand-700", "surface", 3, "foco visible sobre superficie"],
  ["hl-ink", "hl-100", 4.5, "pista educativa: texto oscuro sobre amarillo"],
  ["hl-ink", "hl-300", 4.5, "resaltado fuerte"],
  ["ok-700", "ok-100", 4.5, "resultado correcto (con ícono y texto)"],
  ["bad-700", "bad-100", 4.5, "error / revisar"],
  ["paper", "bad-700", 4.5, "botón de peligro"],
  ["ink", "neutral-100", 4.5, "sin evidencia"],
  ["ink", "hl-100", 4.5, "texto principal dentro de una pista"],
  ["field", "paper", 3, "borde de campos y opciones; interruptor apagado"],
  ["muted", "active-bg", 4.5, "texto secundario dentro de la opción elegida"],
  ...[["active", "marca o activo"], ["detect", "detectando"], ["success", "acierto"], ["retry", "reintento"]].flatMap(([k, use]) => [
    [`${k}-ink`, `${k}-bg`, 4.5, `${use}: texto`],
    [`${k}-ink`, "paper", 4.5, `${use}: texto sobre blanco`],
    [`${k}-line`, "paper", 3, `${use}: borde sobre blanco`],
    [`${k}-line`, `${k}-bg`, 3, `${use}: borde sobre su fondo`],
    [`${k}-video`, "scrim-blanco", 5, `${use}: sobre la cámara, con imagen blanca detrás`],
    [`${k}-video`, "brand-950", 3, `${use}: borde del recuadro, claro sobre su orilla oscura`],
  ]),
  ...[["idle", "sin mano o en espera"], ["paused", "en pausa"]].flatMap(([k, use]) => [
    [`${k}-video`, "scrim-blanco", 5, `${use}: sobre la cámara, con imagen blanca detrás`],
    [`${k}-video`, "brand-950", 3, `${use}: borde del recuadro, claro sobre su orilla oscura`],
  ]),
  ["brand-950", "paper", 3, "orilla oscura del recuadro, con imagen blanca detrás"],
];
const rows = PAIRS.map(([fg, bg, min, use]) => {
  const r = ratio(resolve(fg), resolve(bg));
  return { fg, bg, fg_hex: resolve(fg), bg_hex: resolve(bg), ratio: Math.round(r * 100) / 100, min, pass: r >= min, use };
});
// el amarillo nunca como texto sobre blanco: se documenta que falla (por eso está prohibido)
const forbidden = ["hl-500", "hl-300"].map((fg) => ({ fg, bg: "paper", ratio: Math.round(ratio(resolve(fg), resolve("paper")) * 100) / 100, note: "prohibido como texto" }));
const args = process.argv.slice(2), arg = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
if (arg("--json")) writeFileSync(arg("--json"), JSON.stringify({ rows, forbidden }, null, 2));
if (arg("--md")) {
  const md = ["| Primer plano | Fondo | Hex | Contraste | Mínimo | AA | Uso |", "|---|---|---|---|---|---|---|",
    ...rows.map((r) => `| ${r.fg} | ${r.bg} | ${r.fg_hex} / ${r.bg_hex} | ${r.ratio.toFixed(2)}:1 | ${r.min}:1 | ${r.pass ? "sí" : "**NO**"} | ${r.use} |`),
    "", "Prohibido (texto amarillo sobre blanco): " + forbidden.map((f) => `${f.fg} ${f.ratio}:1`).join(", ")];
  writeFileSync(arg("--md"), md.join("\n") + "\n");
}
for (const r of rows) console.log(`${r.pass ? "ok " : "FAIL"} ${r.ratio.toFixed(2).padStart(6)}:1 (≥${r.min}) ${r.fg} on ${r.bg} — ${r.use}`);
const bad = rows.filter((r) => !r.pass);
console.log(bad.length ? `${bad.length} combinaciones fallan` : `todas las ${rows.length} combinaciones pasan AA`);
process.exit(bad.length ? 1 : 0);
