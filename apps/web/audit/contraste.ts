/**
 * ¿El banco mide lo que se ve? Abre la app real, en pausa, y compara cada hueso de brazos y manos del avatar en pantalla con el
 * del banco en la misma letra o el mismo cuadro de la palabra.
 */
import { createRequire } from "node:module";
import path from "node:path";
import { Vector3 } from "three";
import type { AvatarNode } from "./avatar";
import { cargarAvatar } from "./avatar";
import { type Animacion, buscar, cargarCatalogo, glb, letra, palabra, QUIENES, WEB } from "./catalogo";

const HUESO = /^(left|right)(UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/;
type Puntos = Record<string, [number, number, number]>;
function delBanco(av: AvatarNode, a: Animacion, i: number): Puntos {
  av.base(a.base); av.ctl.setBaseProgress(i / Math.max(1, a.poses.length - 1)); for (let k = 0; k < 5; k++) av.sostener(a.poses[i]);
  av.root.updateMatrixWorld(true);
  const c = av.model.bones.get("hips")!.getWorldPosition(new Vector3());
  const out: Puntos = Object.fromEntries([...av.model.bones].filter(([n]) => HUESO.test(n)).map(([n, b]) => [n, b.getWorldPosition(new Vector3()).sub(c).toArray()]));
  av.base(null);
  return out;
}

export async function contraste(letras = ["B", "F", "T"], palabras = ["mother", "eat", "book"]): Promise<{ seña: string; avatar: string; mm: number; hueso: string }[]> {
  const req = createRequire(path.join(WEB, "package.json")), cat = await cargarCatalogo(), out: { seña: string; avatar: string; mm: number; hueso: string }[] = [];
  const { createServer } = req("vite") as typeof import("vite"), { chromium } = req("@playwright/test") as typeof import("@playwright/test");
  const srv = await createServer({ configFile: path.join(WEB, "vite.config.ts"), root: WEB, logLevel: "error", cacheDir: path.join(WEB, "node_modules/.vite-contraste"), server: { host: "127.0.0.1", port: 5184, strictPort: false, hmr: false, watch: null } });
  await srv.listen();
  const base = srv.resolvedUrls!.local[0], br = await chromium.launch();
  try {
    await Promise.all(QUIENES.map(async (q) => {
      const av = await cargarAvatar(glb(q)), ctx = await br.newContext({ reducedMotion: "reduce", viewport: { width: 1100, height: 800 } }), pg = await ctx.newPage();
      const leer = () => pg.evaluate(() => {
        const m = (window as unknown as { __aslCtl: { model: { bones: Map<string, { matrixWorld: { elements: number[] } }> } } }).__aslCtl.model.bones, p = (n: string) => m.get(n)!.matrixWorld.elements.slice(12, 15), h = p("hips");
        return Object.fromEntries([...m.keys()].map((n) => [n, p(n).map((x, k) => x - h[k])]));
      }) as Promise<Puntos>;
      const comparar = async (seña: string, esperado: Puntos) => {
        // la app necesita unos cuadros para llegar: se espera a que coincida y, si no, se informa la diferencia
        let peor = { mm: Infinity, hueso: "" };
        for (let k = 0; k < 40 && peor.mm > 0.5; k++) {
          await pg.waitForTimeout(150);
          const x = await leer(), d = Object.entries(esperado).map(([n, p]) => ({ hueso: n, mm: 1000 * Math.hypot(...p.map((c, j) => c - x[n][j])) }));
          const m = d.reduce((a, b) => (b.mm > a.mm ? b : a)); if (m.mm < peor.mm) peor = m;
        }
        out.push({ seña, avatar: q, mm: Math.round(peor.mm * 100) / 100, hueso: peor.hueso });
      };
      const abrir = async (ruta: string) => {
        await pg.goto(`${base}${ruta}`);
        await pg.getByTestId("view-select").first().selectOption(q, { timeout: 60_000 });
        await pg.locator(`[data-testid="sign-player"][data-view="${q}"][data-avatar="ready"]`).first().waitFor({ timeout: 60_000 });
        await pg.waitForTimeout(800);
      };
      await abrir("spelling?debug=1");
      for (const L of letras) { await pg.getByTestId(`letter-${L}`).click(); const a = letra(cat, L); await comparar(`letra ${L}`, delBanco(av, a, Math.floor(a.poses.length / 2))); }
      for (const w of palabras) if (buscar(cat, w)) {
        const a = await palabra(cat, buscar(cat, w)!), i = Math.floor(a.poses.length / 2);
        await abrir(`words?w=${encodeURIComponent(buscar(cat, w)!.sign_id)}&debug=1`);
        await pg.getByRole("slider", { name: "Position" }).fill(String(i));
        await comparar(`${w}, cuadro ${i}`, delBanco(av, a, i));
      }
      await ctx.close();
    }));
  } finally { await br.close(); await srv.close(); }
  return out;
}
export default async function () { for (const r of await contraste()) console.log(`${r.mm <= 1 ? "✓" : "✗"} ${r.avatar} · ${r.seña}: ${r.mm} mm (${r.hueso})`); }
