/** D-DIC-08: ángulos de las pinzas `F2`, `6`, `7`, `8` y del aro `O3`. Busca el pulgar y el dedo que juntan las yemas en el esqueleto, cerca de una forma escrita a mano. Solo escribe en pantalla.
 *   node tools/audit/cargador.mjs pinzas.ts */
import { applyHandshape, BONES, fk, type Handshape, restPose } from "@signseal/asl-core";
import { FOLD_SHAPES } from "@/lib/foldShapes";
type V = [number, number, number]; type A = [number, number, number, number];
const D = ["Index", "Middle", "Ring", "Little"] as const, id = (n: string) => BONES.findIndex((b) => b.name === n), tip = (f: string) => id(`right${f}Tip`), dis = (f: string) => id(`right${f}Distal`);
const dist = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mide = (h: Handshape, F: readonly string[]) => { const p = restPose(); applyHandshape(p, "right", h); const { pos } = fk(p); return { yemas: F.map((f) => dist(pos[tip(f)] as V, pos[tip("Thumb")] as V)), cuerpo: Math.min(...F.map((f) => dist(pos[dis(f)] as V, pos[dis("Thumb")] as V))) }; };
const mm = (h: Handshape, F: readonly string[]) => { const m = mide(h, F); return `yemas ${m.yemas.map((v) => (v * 1000).toFixed(0)).join(" ")} mm · distales ${(m.cuerpo * 1000).toFixed(0)}`; };
const AB: Record<string, A> = { Index: [3, 12, 4, 2], Middle: [3, 2, 4, 2], Ring: [3, -8, 4, 2], Little: [3, -18, 4, 2] };
function busca(nombre: string, F: readonly (typeof D)[number][], x0: number[], meta: number) {
  const forma = (x: number[]): Handshape => ({ fingers: Object.fromEntries(D.map((f) => { const i = F.indexOf(f); return [f, i < 0 ? AB[f] : [x[i * 4], x[i * 4 + 1], x[i * 4 + 2], x[i * 4 + 3]]]; })) as Handshape["fingers"], thumb: x.slice(F.length * 4) as Handshape["thumb"] });
  const ancho = [...F.flatMap(() => [14, 6, 14, 10]), 25, 25, 25, 20, 15];
  const coste = (x: number[]) => { const m = mide(forma(x), F); return m.yemas.reduce((s, v) => s + ((v - meta) / 0.003) ** 2, 0) + Math.max(0, (0.019 - m.cuerpo) / 0.003) ** 2 + x.reduce((s, v, i) => s + ((v - x0[i]) / ancho[i]) ** 2, 0) * 0.3; };
  let s = 11; const az = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1; let mejor = x0, c = coste(x0);
  for (let r = 0; r < 4; r++) { let x = x0.map((v, i) => v + (r ? az() * ancho[i] : 0)), cx = coste(x); for (let i = 0; i < 9000; i++) { const g = 0.5 * (1 - i / 9000) + 0.01, y = x.map((v, k) => (az() > 0.3 ? v + az() * ancho[k] * g : v)), cy = coste(y); if (cy < cx) { x = y; cx = cy; } } if (cx < c) { mejor = x; c = cx; } }
  const h = forma(mejor.map((v) => Math.round(v * 2) / 2)); console.log(nombre, c.toFixed(2), mm(h, F), JSON.stringify(h));
}
export default function () {
  console.log("F de hoy", mm(FOLD_SHAPES.F, ["Index"])); console.log("O de hoy", mm(FOLD_SHAPES.O, ["Index", "Middle"]));
  const T = [28, 20, 28, 28, 0];
  busca("F2", ["Index"], [50, 6, 62, 32, ...T], 0.011); busca("8", ["Middle"], [58, 0, 60, 32, ...T], 0.011); busca("7", ["Ring"], [64, -4, 60, 32, 36, 15, 30, 28, 0], 0.011); busca("6", ["Little"], [66, -8, 58, 30, 42, 8, 32, 28, 0], 0.011);
  busca("O3", D, [48, 3, 52, 30, 52, 2, 54, 30, 52, -1, 52, 30, 48, -6, 48, 28, ...T], 0.018);
}
