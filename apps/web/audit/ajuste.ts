/**
 * Ajusta la forma de una letra sobre la piel de los avatares (I8, T07): busca los ángulos que cumplen los rasgos de §6 de frente
 * y a ± 40° sin que un dedo atraviese otro, cerca de una pose de partida escrita a mano. No usa el video, ni M1: el video solo
 * comprueba el resultado después (S2), para que estos ángulos se puedan versionar (D-I8-15).
 */
import { applyHandshape, type Handshape, HS_LIMITS, type HandOrient, letterPose, type RigPose } from "@signseal/asl-core";
import type { AvatarNode } from "./avatar";
import { ATRAVIESA, atraviesa, type Dedo, Mano, type Rasgo, rasgos, rasgosGirados } from "./rasgos";

export interface Forma { shape: Handshape; orient: HandOrient; /** dedo con el que el controlador cierra el pulgar */ touch?: "index" | "middle" }
type Meta = (h: Mano) => number;                         // costo ≥ 0 de lo que §6 no dice con un número: dónde descansa el pulgar
export interface Plan { partida: Forma; metas: Meta; /** σ de cada ángulo alrededor de la partida, en grados: dedos y pulgar */ sigma?: [number, number]; /** dedos que no se mueven de la partida */ fijos?: Dedo[] }

const DEDOS = ["Index", "Middle", "Ring", "Little"] as const;
const LIM = [...DEDOS.flatMap(() => HS_LIMITS.finger), ...HS_LIMITS.thumb];
export const aVector = (s: Handshape) => [...DEDOS.flatMap((f) => s.fingers[f]), ...s.thumb];
export const aForma = (x: number[]): Handshape => ({ fingers: Object.fromEntries(DEDOS.map((f, k) => [f, x.slice(k * 4, k * 4 + 4)])) as Handshape["fingers"], thumb: x.slice(16, 21) as Handshape["thumb"] });

/** la letra quieta en el espacio del contrato: brazo de deletreo, muñeca de `orient` y dedos de `shape` */
export function pose(f: Forma): RigPose {
  const p = letterPose({ letters: { X: f }, shapes: {} }, "X");
  applyHandshape(p, "right", f.shape);
  if (f.touch) p.touch = { right: f.touch };
  return p;
}
const quieta = (av: AvatarNode, p: RigPose) => { for (let i = 0; i < (p.touch ? 3 : 1); i++) av.poner(p, 0.1); return new Mano(av.cuadro().mano.right, "right", av.malla("right")); };

/** cuánto falta para cumplir un rasgo con holgura, en unidades comparables entre ángulos, distancias y fracciones */
function falta(r: Rasgo): number {
  if (!Number.isFinite(r.margen)) return 5;
  const e = /^(recto|nudillo|cerrado|doblado|abiertos|curvo|pulgar_recto)/.test(r.id) ? 10 : /^(sobre|delante|libre|cruce)/.test(r.id) ? 1.5 : /^(pulgar_se_ve|asoma|palma|arriba)/.test(r.id) ? 0.25 : 0.05;
  return Math.max(0, 0.4 - r.margen / e);
}
export function costo(L: string, plan: Plan, avs: AvatarNode[], x: number[]): number {
  const p = pose({ ...plan.partida, shape: aForma(x) }), x0 = aVector(plan.partida.shape), [sd, sp] = plan.sigma ?? [12, 25];
  let c = 0;
  for (const av of avs) {
    const h = quieta(av, p);
    for (const r of [...rasgos(L, h), ...rasgosGirados(L, h)]) { const f = falta(r); c += f * f + f; }
    const a = Math.max(0, atraviesa(h).valor - ATRAVIESA * 0.7) / 0.02; c += a * a + a;
    c += plan.metas(h);
  }
  c /= avs.length;
  x.forEach((v, i) => { c += 0.02 * ((v - x0[i]) / (i < 16 ? sd : sp)) ** 2; const [a, b] = LIM[i]; c += Math.max(0, a - v, v - b) / 3; });
  // dedos vecinos parecidos y última articulación acompañando a la media, como en una mano relajada
  for (let k = 0; k < 4; k++) c += 0.002 * Math.max(0, Math.abs(x[k * 4 + 3] - 0.6 * x[k * 4 + 2]) - 15);
  return c;
}

/** generador con semilla: mismo resultado en cada corrida */
const azar = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function ajustar(L: string, plan: Plan, avs: AvatarNode[], semilla = 1, inicios = 80, mejores = 1): { forma: Forma; costo: number } {
  const r = azar(semilla), x0 = aVector(plan.partida.shape), f = (x: number[]) => costo(L, plan, avs, x), libre = x0.map((_, i) => i >= 16 || !(plan.fijos ?? []).includes((Math.floor(i / 4) + 2) as Dedo));
  let x = x0, c = f(x0);
  // el pulgar tiene varios mínimos: primero se prueba en muchos sitios
  const cand: { x: number[]; c: number }[] = [{ x, c }];
  for (let k = 0; k < inicios; k++) { const y = x0.map((v, i) => (i < 16 ? v : v + (r() - 0.5) * 80)); cand.push({ x: y, c: f(y) }); }
  cand.sort((a, b) => a.c - b.c);
  let mejor = { x, c };
  for (const s of cand.slice(0, mejores)) {
    x = s.x; c = s.c;
    for (const paso of [12, 6, 3, 1.5, 0.75]) for (let vuelta = 0; vuelta < 10; vuelta++) {
      const antes = c;
      for (let i = 0; i < x.length; i++) if (libre[i]) for (const g of [1, -1]) { const y = [...x]; y[i] += g * paso; const d = f(y); if (d < c - 1e-6) { x = y; c = d; break; } }
      for (let k = 0; k < 12; k++) { const y = x.map((v, i) => (libre[i] ? v + (r() + r() + r() - 1.5) * paso * 0.8 : v)), d = f(y); if (d < c - 1e-6) { x = y; c = d; } }
      if (antes - c < 1e-3) break;
    }
    if (c < mejor.c) mejor = { x, c };
  }
  return { forma: { ...plan.partida, shape: aForma(mejor.x.map((v) => Math.round(v * 2) / 2)) }, costo: mejor.c };
}
