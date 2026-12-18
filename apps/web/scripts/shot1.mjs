// captura rápida de una vista del reproductor (solo avatar e interfaz; sin cámara). Uso: node shot1.mjs <q> <view> <out.png> [nextKeys]
import { chromium } from "@playwright/test";
const [q, view, out, nk = "0"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
await p.addInitScript((v) => localStorage.setItem("signseal.settings.v1", JSON.stringify({ state: { avatarView: v, onboarded: true }, version: 0 })), view);
await p.goto(`http://localhost:5173/look-up?q=${encodeURIComponent(q)}`);
await p.getByTestId("sign-player").locator("canvas").waitFor();
await p.waitForTimeout(1500);
for (let i = 0; i < Number(nk); i++) { await p.getByTestId("next-key").click(); await p.waitForTimeout(400); }
await p.getByTestId("sign-player").screenshot({ path: out });
await b.close();
