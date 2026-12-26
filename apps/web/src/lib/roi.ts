/**
 * Recuadro de la mano. Una sola fuente de verdad: `Roi`, en [0, 1] sobre el cuadro original de la cámara y SIN espejo. El
 * motor lo usa tal cual; la pantalla lo convierte con `toScreen` y, al arrastrar, vuelve con `toCamera`.
 */
import type { Hand } from "@/store/settings";

export interface Roi { x: number; y: number; w: number; h: number }
/** lo mismo, en px del escenario */
export type Rect = Roi;
export interface Size { w: number; h: number }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** dónde deja `object-cover` el cuadro entero: tamaño y esquina, en px del escenario (lo que sobra queda fuera) */
function cover(frame: Size, stage: Size): Rect {
  const s = Math.max(stage.w / frame.w, stage.h / frame.h), w = frame.w * s, h = frame.h * s;
  return { x: (stage.w - w) / 2, y: (stage.h - h) / 2, w, h };
}
export function toScreen(r: Roi, frame: Size, stage: Size, mirror: boolean): Rect {
  const c = cover(frame, stage), w = r.w * c.w, x = c.x + r.x * c.w;
  return { x: mirror ? stage.w - x - w : x, y: c.y + r.y * c.h, w, h: r.h * c.h };
}
export function toCamera(r: Rect, frame: Size, stage: Size, mirror: boolean): Roi {
  const c = cover(frame, stage), x = mirror ? stage.w - r.x - r.w : r.x;
  return { x: (x - c.x) / c.w, y: (r.y - c.y) / c.h, w: r.w / c.w, h: r.h / c.h };
}

/** lado mínimo: 25 % del lado menor del cuadro */
const MIN = 0.25;
const minSize = (frame: Size): Size => { const m = MIN * Math.min(frame.w, frame.h); return { w: m / frame.w, h: m / frame.h }; };

const WHOLE: Roi = { x: 0, y: 0, w: 1, h: 1 };
/** Lo que se ve del cuadro: `object-cover` recorta una cámara 4:3 o vertical. El recuadro no sale de aquí, para que siempre se vea lo que cuenta. */
export function visibleRoi(frame: Size, stage: Size, mirror: boolean): Roi {
  return toCamera({ x: 0, y: 0, w: stage.w, h: stage.h }, frame, stage, mirror);
}
/** Dentro de `area` (el cuadro, o lo que se ve de él) y con el tamaño mínimo. Si solo se movió, conserva el tamaño: al llegar al borde, se detiene. */
export function clampRoi(r: Roi, frame: Size, area: Roi = WHOLE): Roi {
  const min = minSize(frame), w = clamp(r.w, Math.min(min.w, area.w), area.w), h = clamp(r.h, Math.min(min.h, area.h), area.h);
  return { x: clamp(r.x, area.x, area.x + area.w - w), y: clamp(r.y, area.y, area.y + area.h - h), w, h };
}
/** Cambio de tamaño de `from` (válido) a `to`: el borde que no se movió se queda quieto, aunque el otro llegue a un límite. */
export function resizeRoi(from: Roi, to: Roi, frame: Size, area: Roi = WHOLE): Roi {
  const min = minSize(frame);
  const axis = (a0: number, len0: number, a: number, len: number, m: number, lo: number, hi: number): [number, number] => {
    const b0 = a0 + len0, b = a + len;
    if (Math.abs(a - a0) > Math.abs(b - b0)) { const p = clamp(a, lo, b0 - m); return [p, b0 - p]; }
    return [a0, clamp(b, a0 + m, hi) - a0];
  };
  const [x, w] = axis(from.x, from.w, to.x, to.w, Math.min(min.w, area.w), area.x, area.x + area.w);
  const [y, h] = axis(from.y, from.h, to.y, to.h, Math.min(min.h, area.h), area.y, area.y + area.h);
  return { x, y, w, h };
}

export type PresetId = "laptop" | "webcam" | "mobile";
/** centro (desde el centro del cuadro: hacia la mano dominante y hacia abajo) y tamaño, en lados menores del cuadro */
const PRESETS: Record<PresetId, { side: number; down: number; w: number; h: number }> = {
  laptop: { side: 0.42, down: 0.05, w: 0.5, h: 0.6 },
  webcam: { side: 0.35, down: 0.05, w: 0.42, h: 0.5 },
  mobile: { side: 0.22, down: 0.3, w: 0.52, h: 0.6 },
};
export function presetRoi(id: PresetId, frame: Size, hand: Hand): Roi {
  const p = PRESETS[id], m = Math.min(frame.w, frame.h), w = (p.w * m) / frame.w, h = (p.h * m) / frame.h;
  const side = hand === "right" ? -1 : 1;              // sin espejo, la mano derecha de la persona sale a la izquierda de la imagen
  return clampRoi({ x: 0.5 + (side * p.side * m) / frame.w - w / 2, y: 0.5 + (p.down * m) / frame.h - h / 2, w, h }, frame);
}

const PALM = [0, 5, 9, 13, 17];
/** centro de la palma, en las coordenadas de `hand` ([21][x, y, …]) */
export function palmCenter(hand: number[][]): [number, number] {
  return [0, 1].map((c) => PALM.reduce((s, k) => s + hand[k][c], 0) / PALM.length) as [number, number];
}
/** el recuadro que cuenta mide 15 % más que el dibujado, con el mismo centro */
const GROW = 0.15;
/** ¿cuenta esta mano? `hand` va en [0, 1] sobre el cuadro, como la da MediaPipe (no la isótropa de `handIso`) */
export function inRoi(hand: number[][], r: Roi): boolean {
  const [x, y] = palmCenter(hand), gx = (r.w * GROW) / 2, gy = (r.h * GROW) / 2;
  return x >= r.x - gx && x <= r.x + r.w + gx && y >= r.y - gy && y <= r.y + r.h + gy;
}

/** la cámara de esa clave, sin importar cómo esté girada ni qué mano se use */
export const cameraOf = (key: string) => key.split("|").slice(0, -2).join("|");
/** Cada cámara, orientación y mano guardan su recuadro. `frame` es el tamaño real del video, que en un celular gira. */
export function roiKey(s: Pick<MediaTrackSettings, "deviceId" | "facingMode">, frame: Size, hand: Hand): string {
  return [s.deviceId || s.facingMode || "camera", frame.h > frame.w ? "portrait" : "landscape", hand].join("|");
}
