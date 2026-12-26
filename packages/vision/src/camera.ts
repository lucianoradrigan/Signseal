/** Cámara: getUserMedia 960×540 (o 640×480) a 30 fps, sin espejar (el espejo es solo CSS de la vista previa). */
export interface CameraHandle { stream: MediaStream; track: MediaStreamTrack; video: HTMLVideoElement; width: number; height: number;
  fps: number; stop: () => void }
export type CameraErrorKind = "denied" | "missing" | "busy" | "insecure" | "unknown";
export class CameraError extends Error { constructor(public kind: CameraErrorKind, msg: string) { super(msg); } }

export const PRESETS = { hd: { width: 960, height: 540 }, sd: { width: 640, height: 480 } } as const;

/**
 * Abre la cámara hasta que `signal` se cancele: salir en cualquier momento, también mientras se pide el permiso o arranca
 * el video, la apaga. Si algo falla después de recibirla, se apaga antes de devolver el error.
 */
export async function openCamera(video: HTMLVideoElement, preset: keyof typeof PRESETS, signal: AbortSignal): Promise<CameraHandle> {
  signal.throwIfAborted();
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
  const stop = () => {
    signal.removeEventListener("abort", stop);
    for (const t of stream.getTracks()) t.stop();
    if (video.srcObject === stream) video.srcObject = null;      // un reintento puede haber puesto ya la suya
  };
  signal.addEventListener("abort", stop);
  try {
    signal.throwIfAborted();
    video.srcObject = stream;
    video.muted = true; video.playsInline = true;
    await video.play();
    signal.throwIfAborted();
  } catch (e) { stop(); throw e; }
  const s = track.getSettings();
  return { stream, track, video, width: s.width ?? video.videoWidth, height: s.height ?? video.videoHeight, fps: s.frameRate ?? 30, stop };
}

/** Tamaño de procesamiento: lado mayor ≤ maxSide (960 por defecto; el escalón de la escalera baja a 640). */
export function processSize(w: number, h: number, maxSide = 960): [number, number] {
  const s = Math.max(w, h);
  if (s <= maxSide) return [w, h];
  return [Math.round((w * maxSide) / s), Math.round((h * maxSide) / s)];
}

/**
 * Wake Lock hasta que `signal` se cancele (si el navegador lo permite); si llega después de salir, se suelta al recibirlo. El navegador lo suelta al
 * ocultar la pestaña: al volver se pide otra vez, porque en una sesión manos libres nadie toca el teclado y la pantalla se apagaría.
 */
export async function keepAwake(signal: AbortSignal): Promise<void> {
  const ask = async () => {
    try {
      const lock = await (navigator as any).wakeLock?.request("screen");
      const release = () => { void lock?.release?.(); };
      if (signal.aborted) release(); else signal.addEventListener("abort", release, { once: true });
    } catch { /* sin Wake Lock la práctica sigue igual */ }
  };
  if (!signal.aborted) globalThis.document?.addEventListener("visibilitychange", () => { if (!document.hidden) void ask(); }, { signal });
  await ask();
}
