import { chromium } from "@playwright/test";
const S = "/tmp/claude-1000/s/213088062442/scratchpad/i31";
const headed = process.env.HEADED === "1";
const b = await chromium.launch({ headless: !headed, args: (headed || process.env.GPU) ? ["--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=gl"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, ignoreHTTPSErrors: true });
const p = await ctx.newPage();
const log = [];
p.on("console", (m) => log.push(`console.${m.type()}: ${m.text()}`));
p.on("pageerror", (e) => log.push(`pageerror: ${e.message}\n${e.stack}`));
p.on("requestfailed", (r) => log.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
p.on("response", (r) => { if (/avatars|meshopt|GLTF|SignPlayer/.test(r.url())) log.push(`resp ${r.status()} ${r.url()} ${r.headers()["content-type"]}`); });
const base = process.env.BASE ?? "https://localhost";
for (const [name, url] of [["empty", "/look-up"], ["hello", "/look-up?q=hello"]]) {
  await p.goto(base + url); await p.waitForTimeout(6000);
  const info = await p.evaluate(() => {
    const c = document.querySelector("[data-testid=sign-player] canvas");
    const gl = c && (c.getContext("webgl2") || c.getContext("webgl"));
    const dbg = gl?.getExtension("WEBGL_debug_renderer_info");
    return { player: !!document.querySelector("[data-testid=sign-player]"), view: document.querySelector("[data-testid=sign-player]")?.getAttribute("data-view"),
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null, status: [...document.querySelectorAll("[role=status]")].map((e) => e.textContent),
      ls: localStorage.getItem("signseal.settings.v1") };
  });
  log.push(`${name}: ${JSON.stringify(info)}`);
  await p.screenshot({ path: `${S}/${process.env.TAG ?? "x"}_${name}.png` });
}
console.log(log.join("\n"));
await b.close();
