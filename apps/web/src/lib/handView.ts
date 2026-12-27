/**
 * Lo que la persona pide a la cámara del zoom de manos (I8, T17; criterios en D-I8-61): la vista y lo que gira, acerca o desplaza con ratón,
 * táctil, teclado o botones. Solo números, sin three: vive fuera del bucle de dibujo, así que cambiar de Woman a Man no lo toca.
 */
import { BONE_INDEX, fk, type RigPose } from "@signseal/asl-core";

export const HAND_VIEWS = ["front", "side", "palm", "back", "top"] as const;
export type HandViewName = (typeof HAND_VIEWS)[number];
export type Side = "left" | "right";
export interface HandView {
  view: HandViewName;
  /** giro sobre la vista, en radianes */ yaw: number; pitch: number;
  /** 1: el encuadre automático */ zoom: number;
  /** cuánto se corre la cámara a la derecha y arriba, en altos del cuadro automático */ panX: number; panY: number;
}
export const ZOOM = { min: 0.5, max: 5, step: 1.25 } as const;
export const TURN = Math.PI / 12, SHIFT = 0.08;
const clamp = (x: number, m: number) => Math.min(m, Math.max(-m, x));

export const autoView = (view: HandViewName = "front"): HandView => ({ view, yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 });
/** ¿la cámara encuadra sola? Al girar sigue encuadrando; al acercar o desplazar decide la persona */
export const framesHands = (v: HandView) => v.zoom === 1 && v.panX === 0 && v.panY === 0;
export const isAuto = (v: HandView) => framesHands(v) && v.yaw === 0 && v.pitch === 0;
export const turn = (v: HandView, yaw: number, pitch: number): HandView => {
  const y = v.yaw + yaw;
  return { ...v, yaw: Math.atan2(Math.sin(y), Math.cos(y)), pitch: clamp(v.pitch + pitch, 1.45) };
};
export const zoomBy = (v: HandView, f: number): HandView => {
  const z = Math.min(ZOOM.max, Math.max(ZOOM.min, v.zoom * f));
  return { ...v, zoom: Math.abs(z - 1) < 1e-3 ? 1 : z };         // acercar y alejar lo mismo vuelve al encuadre automático
};
/** `x`, `y`: fracciones del alto que se ve ahora (con el zoom puesto) */
export const pan = (v: HandView, x: number, y: number): HandView => ({ ...v, panX: clamp(v.panX + x / v.zoom, 1), panY: clamp(v.panY + y / v.zoom, 1) });
/** ¿se dibujan solo las manos? De frente se ve el cuerpo; desde otro lado la cámara quedaría dentro o detrás de él */
export const handsAlone = (v: HandView) => v.view !== "front" || Math.abs(v.yaw) > 0.9 || Math.abs(v.pitch) > 0.7;

/** distancia mínima (m) de la cámara: con el cuerpo detrás (Words, de frente) y con las manos solas. Una mano no llena el cuadro, para que se note si se mueve */
export const NEAR = { body: 0.62, alone: 0.44 } as const;

/** a cuánto del reposo (m) y en qué parte de los cuadros de una seña cuenta una mano como usada (D-I8-61) */
export const IN_USE = { away: 0.1, share: 0.3 } as const;
/** Números de una mano en los que quien enseña deja el otro brazo a 11 o 12 cm del reposo del avatar: sin esto cuenta como usada y el recuadro muestra medio cuerpo (N11, D-PN-22) */
export const ONE_HANDED: ReadonlySet<string> = new Set(["LP:two", "LP:seven", "LP:twelve"]);
/** manos que usa una seña, según sus poses; si no levanta ninguna, la que más se aparta. `id`: el de su clip, para `ONE_HANDED` */
export function handsInUse(poses: RigPose[], idle: RigPose | null, id?: string): Side[] {
  if (id && ONE_HANDED.has(id)) return ["right"];
  const wrists = (p: RigPose) => { const f = fk(p).pos; return { left: f[BONE_INDEX.leftHand], right: f[BONE_INDEX.rightHand] }; };
  if (!poses.length) return ["right"];
  const rest = wrists(idle ?? poses[0]), W = poses.map(wrists);
  const away = (s: Side) => W.map((w) => Math.hypot(...w[s].map((x, k) => x - rest[s][k]))), D = { left: away("left"), right: away("right") };
  const used = (["left", "right"] as const).filter((s) => D[s].filter((d) => d > IN_USE.away).length >= IN_USE.share * poses.length);
  return used.length ? used : [Math.max(...D.left) > Math.max(...D.right) ? "left" : "right"];
}
/** la mano que seña: la única que se usa o, si son dos, la derecha, salvo que la izquierda haga bastante más camino. Sin espejo */
export function leadHand(poses: RigPose[], used: Side[]): Side {
  if (used.length === 1) return used[0];
  const path = { left: 0, right: 0 }; let prev: number[][] | null = null;
  for (const p of poses) {
    const f = fk(p).pos, w = [f[BONE_INDEX.leftHand], f[BONE_INDEX.rightHand]];
    if (prev) (["left", "right"] as const).forEach((s, i) => { path[s] += Math.hypot(...w[i].map((x, k) => x - prev![i][k])); });
    prev = w;
  }
  return path.left > 1.5 * path.right ? "left" : "right";
}
