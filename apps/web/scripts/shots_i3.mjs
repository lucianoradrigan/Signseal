// Capturas del paquete I3 (solo avatares e interfaz; sin cámara: no se concede permiso de cámara y nada se graba).
// Uso: node scripts/shots_i3.mjs <dir_salida>  (con el servidor de desarrollo en http://localhost:5173)
import { chromium } from "@playwright/test";
import fs from "node:fs";
const OUT = process.argv[2]; fs.mkdirSync(`${OUT}/raw`, { recursive: true });
const BASE = "http://localhost:5173";
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const settings = (v) => JSON.stringify({ state: { avatarView: v, onboarded: true }, version: 0 });
async function page(view, w = 1440, h = 1000) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  await p.addInitScript((s) => localStorage.setItem("signseal.settings.v1", s), settings(view));
  return p;
}
async function player(p, q, view) {
  await p.goto(`${BASE}/look-up?q=${encodeURIComponent(q)}`);
  await p.getByTestId("sign-player").locator("canvas").waitFor();
  if (view === "woman" || view === "man") await p.getByText("Loading avatar").waitFor({ state: "detached", timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(1200);
}
const shotPlayer = async (p, f) => {
  await p.getByTestId("sign-player").evaluate((e) => e.scrollIntoView({ block: "center" }));
  await p.getByTestId("sign-player").locator("canvas").screenshot({ path: f });
};

if (!process.env.ONLY_ROUTES) {
// (b) manos: letras A S T M N I Y K P G Q, cámara "Hands", fotograma clave medio
const LET = "ASTMNIYKPGQ".split("");
for (const view of ["woman", "man", "simple"]) {
  const p = await page(view);
  for (const L of LET) {
    await player(p, L, view);
    await p.getByTestId("next-key").click(); await p.waitForTimeout(300);
    await p.getByTestId("cam-hands").click();
    for (let r = 0; r < 2; r++) await p.getByRole("button", { name: "Rotate right" }).click();     // 3/4: el doblez de los dedos se ve (de frente queda en escorzo)
    await p.waitForTimeout(500);
    await shotPlayer(p, `${OUT}/raw/hand_${view}_${L}.png`);
  }
  await p.context().close();
  console.log("manos", view);
}
if (process.env.ONLY_HANDS) { await b.close(); process.exit(0); }
// (d) 3 señas × 3 momentos × vistas (incluida la clásica, el maniquí "cute" de I2)
const SIGNS = ["hello", "thank you", "where"];
for (const view of ["woman", "man", "simple", "classic"]) {
  const p = await page(view);
  for (const s of SIGNS) {
    await player(p, s, view);
    for (let k = 0; k < 3; k++) {
      await shotPlayer(p, `${OUT}/raw/sign_${s.replace(" ", "_")}_${view}_${k}.png`);
      await p.getByTestId("next-key").click(); await p.waitForTimeout(400);
    }
  }
  await p.context().close();
  console.log("señas", view);
}
}
// (e) rutas a 1440 y 390 px, sin cámara
const ROUTES = ["/", "/welcome", "/learn/letters", "/learn/letters/A", "/practice/letters", "/practice/speed", "/practice/spell", "/practice/words?sign=ASLLEX:A_01_027",
  "/dictionary", "/dictionary/ASLLEX:A_01_027", "/look-up?q=hello%20my%20name", "/progress", "/settings", "/labs/turns", "/status", "/phone", "/test-drive", "/replay"];
for (const [w, h] of [[1440, 1000], [390, 844]]) {
  const p = await page("woman", w, h);
  for (const r of ROUTES) {
    await p.goto(BASE + r); await p.waitForLoadState("networkidle").catch(() => {}); await p.waitForTimeout(1500);
    const name = r.replace(/[/?=:%&]+/g, "_").replace(/^_|_$/g, "") || "home";
    await p.screenshot({ path: `${OUT}/raw/route_${name}_${w}.png`, fullPage: true });
  }
  await p.context().close();
  console.log("rutas", w);
}
await b.close();
