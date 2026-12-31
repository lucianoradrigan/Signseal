/**
 * Cómo se mueve la muñeca del avatar comparada con la del video (D-I8-72): recorrido total, a lo ancho y a lo alto, velocidad y aceleración (p95), pausas y lugar.
 * Uso: [SIGNSEAL_AVATARES=r1] [SIGNSEAL_REAL='{"clave":valor}'] node tools/audit/cargador.mjs movimiento.ts <salida.json> [n repartidas | 0 = todas | palabra,palabra…]
 */
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { cargarAvatar } from "./avatar";
import { cargarCatalogo, glb, palabra, QUIENES, WEB } from "./catalogo";
import { cuantil, mediana } from "./geom";
import { recorrer, serieDe, tramoDe } from "./medir";
import { comparar, serieAvatar } from "./proyeccion";
import type { P2 } from "./referencia";

const N = +(process.env.AUDIT_PROCESOS ?? 10), r3 = (x: number) => (Number.isFinite(x) ? Math.round(x * 1e3) / 1e3 : null);
export interface Mov { glosa: string; q: string; amp: number | null; ax: number | null; ay: number | null; alto: number | null; pos: number | null; yemas: number | null; vel: number | null; ace: number | null; pausaR: number | null; pausaA: number | null; coincide: number | null }
async function parte(k: number, cuales: string, salida: string) {
  const cat = await cargarCatalogo(), n = Number(cuales), S = (Number.isNaN(n) ? cat.signs.filter((s) => cuales.split(",").includes(s.glosa.replaceAll(" ", "_"))) : cat.signs.filter((_, i, a) => !n || i % Math.max(1, Math.floor(a.length / n)) === 0)).filter((_, i) => i % N === k), out: Mov[] = [];
  const avs = await Promise.all(QUIENES.map((q) => cargarAvatar(glb(q))));
  for (const s of S) {
    const a = await palabra(cat, s); if (!a.ref || a.ref.girada) continue; const tr = tramoDe(a), { serie } = serieDe(a, a.ref);
    QUIENES.forEach((q, i) => {
      const C = recorrer(avs[i], a), av = serieAvatar(C), M = Object.fromEntries(comparar(serie, av, C, tr).medidas.map((m) => [m.id, m.valor]));
      // la mano que más recorre en el video
      const T = (["left", "right"] as const).map((h) => { const P: [P2, P2, number][] = []; for (let t = tr.a; t < tr.b; t++) { const r = serie.mano[h][t], x = av.mano[h][t]; if (r?.ok[0] && x) P.push([r.w, x.w, t]); } return P; });
      const rango = (P: [P2, P2, number][], w: 0 | 1, e: 0 | 1) => { const v = P.map((p) => p[w][e]); return v.length > 7 ? cuantil(v, 0.95) - cuantil(v, 0.05) : 0; };
      const P = T.sort((x, y) => Math.hypot(rango(y, 0, 0), rango(y, 0, 1)) - Math.hypot(rango(x, 0, 0), rango(x, 0, 1)))[0], raz = (e: 0 | 1) => (rango(P, 0, e) > 0.15 ? rango(P, 1, e) / rango(P, 0, e) : NaN);
      const v = [[], []] as number[][], ac = [[], []] as number[][]; for (let j = 1; j < P.length - 1; j++) if (P[j + 1][2] - P[j - 1][2] === 2) for (const w of [0, 1] as const) { const [x, y, z] = [P[j - 1][w], P[j][w], P[j + 1][w]]; v[w].push(Math.hypot(z[0] - x[0], z[1] - x[1]) / 2); ac[w].push(Math.hypot(z[0] - 2 * y[0] + x[0], z[1] - 2 * y[1] + x[1])); }
      const quieta = v.map((x) => x.map((y) => y < 0.008)), m = v[0].length, frac = (x: boolean[]) => x.filter(Boolean).length / m;
      out.push({ glosa: s.glosa, q, amp: r3(M.amplitud), ax: r3(raz(0)), ay: r3(raz(1)), alto: r3(mediana(P.map((p) => p[0][1]))), pos: r3(M.posicion), yemas: r3(M.yemas), vel: m > 7 ? r3(cuantil(v[1], 0.95) / cuantil(v[0], 0.95)) : null, ace: m > 7 ? r3(cuantil(ac[1], 0.95) / cuantil(ac[0], 0.95)) : null, pausaR: m > 7 ? r3(frac(quieta[0])) : null, pausaA: m > 7 ? r3(frac(quieta[1])) : null, coincide: m > 7 ? r3(quieta[0].filter((x, j) => x === quieta[1][j]).length / m) : null });
    });
  }
  writeFileSync(salida, JSON.stringify(out));
}
export default async function (a: string[]) {
  if (a[0] === "parte") return parte(+a[1], a[2], a[3]);
  const dir = mkdtempSync(path.join(tmpdir(), "mov-")), t0 = Date.now();
  await Promise.all(Array.from({ length: N }, (_, i) => promisify(execFile)("node", [path.join(WEB, "../../tools/audit/cargador.mjs"), "movimiento.ts", "parte", String(i), a[1] ?? "0", path.join(dir, `${i}.json`)], { maxBuffer: 1 << 26 })));
  const T = Array.from({ length: N }, (_, i) => JSON.parse(readFileSync(path.join(dir, `${i}.json`), "utf8")) as Mov[]).flat(); writeFileSync(a[0], JSON.stringify(T));
  for (const q of QUIENES) {
    const G = T.filter((x) => x.q === q), v = (k: keyof Mov) => G.map((x) => x[k]).filter((x) => x !== null) as number[], p = (k: keyof Mov) => [0.05, 0.25, 0.5, 0.75, 0.95].map((c) => cuantil(v(k), c).toFixed(2)).join(" ");
    console.log(`${q.padEnd(5)} recorrido ${p("amp")} · <0,81 ${v("amp").filter((x) => x < 0.81).length} · >1,21 ${v("amp").filter((x) => x > 1.21).length} de ${v("amp").length}\n      ancho ${p("ax")} · alto ${p("ay")} · lugar ${p("pos")} · yemas ${p("yemas")}\n      velocidad ${p("vel")} · aceleración ${p("ace")} · pausas video ${mediana(v("pausaR")).toFixed(3)} avatar ${mediana(v("pausaA")).toFixed(3)} coinciden ${mediana(v("coincide")).toFixed(3)}`);
    for (const [n, x, y] of [["cara", -0.05, 9], ["pecho", -0.45, -0.05], ["vientre", -9, -0.45]] as const) { const Z = G.filter((g) => g.alto !== null && g.alto >= x && g.alto < y && g.amp !== null); console.log(`      ${n.padEnd(8)} n ${Z.length} recorrido ${mediana(Z.map((g) => g.amp!)).toFixed(3)} ancho ${mediana(Z.flatMap((g) => (g.ax === null ? [] : [g.ax]))).toFixed(3)} alto ${mediana(Z.flatMap((g) => (g.ay === null ? [] : [g.ay]))).toFixed(3)}`); }
  }
  console.log(`${Math.round((Date.now() - t0) / 1000)} s`);
}
