/** Datos del spec del avatar ASL (avatar_pack_v5 → aslSpec.json) con tipos, y conversión de nombres de la cara. */
import spec from "./aslSpec.json";

export type FingerName = "thumb" | "index" | "middle" | "ring" | "little";
/** dedos: [flex proximal, flex intermedia, flex distal, abducción]; pulgar: [flex metacarpo, abd metacarpo, flex proximal, flex distal] */
export type HandAngles = Record<FingerName, [number, number, number, number]>;
export interface Preset {
  blend: Record<string, number>; head?: { pitch?: number; yaw?: number; roll?: number }; head_motion?: string;
  meaning?: string; then_after_ms?: number; blend_release?: Record<string, number>;
}
export const ARKIT_52: string[] = spec.blendshapes.required_all_52;
export const ARKIT_P0: string[] = spec.blendshapes.priority_P0_for_ASL;
export const PRESETS: Record<string, Preset> = Object.fromEntries(Object.entries(spec.asl_presets).filter(([k]) => !k.startsWith("_"))) as Record<string, Preset>;
export const HAND_SHAPES: Record<string, HandAngles> = Object.fromEntries(Object.entries(spec.hand_test_shapes).filter(([k]) => !k.startsWith("_"))) as unknown as Record<string, HandAngles>;
export const LIMITS = spec.skeleton.joint_limits_deg;
export const REQUIRED_BONES: string[] = [...spec.skeleton.required_body, ...spec.skeleton.required_face, ...spec.skeleton.required_fingers.left, ...spec.skeleton.required_fingers.right];
export const CAMERA = spec.camera_asl;
export const BUDGETS = spec.budgets;

/** nombre del solver / I4 ("eyeBlink_L", "mouthSmile_R") → ARKit ("eyeBlinkLeft", "mouthSmileRight") */
export const toArkit = (n: string) => n.replace(/_L$/, "Left").replace(/_R$/, "Right");
/** alias aceptados si el modelo no trae el nombre ARKit exacto (GLB de I4: sufijos _L/_R) */
export const arkitAliases = (n: string) => [n, n.replace(/Left$/, "_L").replace(/Right$/, "_R")];

/**
 * Movimiento de cabeza de un preset ("sacudida yaw ±15° a 2.5 Hz", "asentir pitch 0→12° a 2 Hz") → función del tiempo
 * (s) que devuelve grados {pitch, yaw, roll}. null si el texto no se entiende.
 */
export function parseHeadMotion(txt: string | undefined): ((t: number) => { pitch: number; yaw: number; roll: number }) | null {
  if (!txt) return null;
  const axis = /yaw/.test(txt) ? "yaw" : /pitch/.test(txt) ? "pitch" : /roll/.test(txt) ? "roll" : null;
  const hz = Number(/([\d.]+)\s*Hz/.exec(txt)?.[1] ?? NaN);
  if (!axis || !(hz > 0)) return null;
  const pm = /±\s*([\d.]+)/.exec(txt), rng = /(-?[\d.]+)\s*→\s*(-?[\d.]+)/.exec(txt);
  return (t: number) => {
    const o = { pitch: 0, yaw: 0, roll: 0 };
    const s = Math.sin(2 * Math.PI * hz * t);
    if (pm) o[axis] = Number(pm[1]) * s;
    else if (rng) { const a = Number(rng[1]), b = Number(rng[2]); o[axis] = a + (b - a) * (0.5 - 0.5 * Math.cos(2 * Math.PI * hz * t)); }
    return o;
  };
}
