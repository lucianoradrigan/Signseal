/** Cámara: getUserMedia 960×540 (o 640×480) a 30 fps, sin espejar (el espejo es solo CSS de la vista previa). */
export interface CameraHandle { stream: MediaStream; track: MediaStreamTrack; video: HTMLVideoElement; width: number; height: number;
  fps: number; stop: () => void }
export type CameraErrorKind = "denied" | "missing" | "busy" | "insecure" | "unknown";
export class CameraError extends Error { constructor(public kind: CameraErrorKind, msg: string) { super(msg); } }

export const PRESETS = { hd: { width: 960, height: 540 }, sd: { width: 640, height: 480 } } as const;

export async function openCamera(video: HTMLVideoElement, preset: keyof typeof PRESETS = "hd"): Promise<CameraHandle> {
  if (!navigator.mediaDevices?.getUserMedia) throw new CameraError("insecure", "getUserMedia no disponible (¿contexto no seguro?)");
  let stream: MediaStream;
  try {
    const p = PRESETS[preset];
    stream = await navigator.mediaDevices.getUserMedia({ audio: false,
      video: { width: { ideal: p.width }, height: { ideal: p.height }, frameRate: { ideal: 30, max: 30 }, facingMode: "user" } });
  } catch (e) {
    const n = (e as DOMException).name;
    throw new CameraError(n === "NotAllowedError" || n === "SecurityError" ? "denied" : n === "NotFoundError" || n === "OverconstrainedError" ? "missing"
      : n === "NotReadableError" ? "busy" : "unknown", String(e));
  }
  const track = stream.getVideoTracks()[0];
  video.srcObject = stream;
  video.muted = true; video.playsInline = true;
  await video.play();
  const s = track.getSettings();
  const stop = () => { for (const t of stream.getTracks()) t.stop(); video.srcObject = null; };
  return { stream, track, video, width: s.width ?? video.videoWidth, height: s.height ?? video.videoHeight, fps: s.frameRate ?? 30, stop };
}

/** Tamaño de procesamiento: lado mayor ≤ maxSide (960 por defecto; el escalón de la escalera baja a 640). */
export function processSize(w: number, h: number, maxSide = 960): [number, number] {
  const s = Math.max(w, h);
  if (s <= maxSide) return [w, h];
  return [Math.round((w * maxSide) / s), Math.round((h * maxSide) / s)];
}

/** Wake Lock mientras la cámara está activa (si el navegador lo permite). */
export async function keepAwake(): Promise<() => void> {
  try {
    const lock = await (navigator as any).wakeLock?.request("screen");
    return () => { void lock?.release?.(); };
  } catch { return () => {}; }
}
