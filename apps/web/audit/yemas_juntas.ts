/** D-DIC-06: ángulos de la forma `O2` (yemas juntas en punta). Busca el pulgar y los nudillos que juntan las yemas en el esqueleto, cerca de una forma escrita a mano. Solo escribe en pantalla.
 *   node tools/audit/cargador.mjs yemas_juntas.ts */
import { applyHandshape, BONES, fk, type Handshape, restPose } from "@signseal/asl-core";
import { FOLD_SHAPES } from "@/lib/foldShapes";
type V = [number, number, number];
const D = ["Index", "Middle", "Ring", "Little"] as const, id = (n: string) => BONES.findIndex((b) => b.name === n), TIP = [...D, "Thumb"].map((f) => id(`right${f}Tip`)), DIS = [...D, "Thumb"].map((f) => id(`right${f}Distal`));
const dist = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), medio = (a: V, b: V): V => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
function mide(h: Handshape) {
  const p = restPose(); applyHandshape(p, "right", h); const { pos } = fk(p), t = TIP.map((i) => pos[i] as V), d = DIS.map((i) => pos[i] as V);
  return { pulgar: dist(t[4], medio(t[0], t[1])), vecinas: [0, 1, 2].map((k) => dist(t[k], t[k + 1])), distal: Math.min(...[0, 1, 2, 3].map((k) => dist(d[k], d[4]))) };
}
const forma = (x: number[]): Handshape => ({ fingers: { Index: [x[0], x[1], x[8], x[9]], Middle: [x[2], x[3], x[8], x[9]], Ring: [x[4], x[5], x[8], x[9]], Little: [x[6], x[7], x[8], x[9]] }, thumb: x.slice(10) as Handshape["thumb"] });
const X0 = [60, -2, 62, 0, 60, 3, 55, 8, 25, 12, 30, 20, 0, 12, 5], ANCHO = [15, 8, 15, 8, 15, 8, 18, 10, 12, 8, 30, 30, 30, 20, 20];
export default function () {
  const mm = (h: Handshape) => { const m = mide(h); return `pulgar–yemas ${(m.pulgar * 1000).toFixed(0)} mm · vecinas ${m.vecinas.map((v) => (v * 1000).toFixed(0)).join(" ")} · distales ${(m.distal * 1000).toFixed(0)}`; };
  for (const k of ["O", "F", "C", "O2", "B"]) console.log(k, mm(FOLD_SHAPES[k]));
  const coste = (x: number[]) => { const m = mide(forma(x)); return ((m.pulgar - 0.012) / 0.004) ** 2 + m.vecinas.reduce((s, v) => s + ((v - 0.016) / 0.004) ** 2, 0) + Math.max(0, (0.018 - m.distal) / 0.003) ** 2 + x.reduce((s, v, i) => s + ((v - X0[i]) / ANCHO[i]) ** 2, 0) * 0.35; };
  let s = 7; const az = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1; let mejor = X0, c = coste(X0);
  for (let r = 0; r < 6; r++) { let x = X0.map((v, i) => v + (r ? az() * ANCHO[i] : 0)), cx = coste(x); for (let i = 0; i < 25000; i++) { const g = 0.5 * (1 - i / 25000) + 0.01, y = x.map((v, k) => (az() > 0.3 ? v + az() * ANCHO[k] * g : v)), cy = coste(y); if (cy < cx) { x = y; cx = cy; } } console.log("vuelta", r, cx.toFixed(2)); if (cx < c) { mejor = x; c = cx; } }
  const h = forma(mejor.map((v) => Math.round(v * 2) / 2)); console.log(mm(h), JSON.stringify(h));
}
