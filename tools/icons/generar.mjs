#!/usr/bin/env node
// Íconos PNG de la foca desde apps/web/public/favicon.svg, el único dibujo que se edita a mano. Se ejecuta solo si cambia ese archivo.
//   node tools/icons/generar.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const WEB = path.resolve(import.meta.dirname, "../../apps/web"), PUB = path.join(WEB, "public"), { chromium } = createRequire(path.join(WEB, "package.json"))("@playwright/test");
const svg = readFileSync(path.join(PUB, "favicon.svg"), "utf8");
// iOS pinta de negro lo transparente y redondea por su cuenta: el suyo va cuadrado, sobre el violeta del fondo
const ICONOS = [["apple-touch-icon.png", 180, true], ["icon-192.png", 192, false], ["icon-512.png", 512, false]];
const nav = await chromium.launch();
try {
  const page = await nav.newPage({ deviceScaleFactor: 1 });
  for (const [nombre, lado, cuadrado] of ICONOS) {
    await page.setViewportSize({ width: lado, height: lado });
    await page.setContent(`<style>html,body{margin:0;background:${cuadrado ? "#3d1d86" : "transparent"}}svg{display:block;width:${lado}px;height:${lado}px}</style>${cuadrado ? svg.replace('rx="15"', 'rx="0"') : svg}`);
    writeFileSync(path.join(PUB, nombre), await page.screenshot({ omitBackground: !cuadrado }));
    console.log(nombre);
  }
} finally { await nav.close(); }
