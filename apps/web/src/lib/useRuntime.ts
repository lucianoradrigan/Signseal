import { useCallback, useEffect, useRef, useState } from "react";
import { debugFromUrl, useSettings } from "@/store/settings";
import type { Candidate } from "./wordCandidate";
import { wordTuning } from "./wordTuning";
import { CameraError, type CameraHandle, createRuntime, keepAwake, type Mode, openCamera, type Runtime, type Telemetry } from "@signseal/vision";

export type RuntimeState =
  | { status: "idle" }
  | { status: "loading"; done: number; total: number }
  | { status: "camera" }
  | { status: "ready" }
  | { status: "error"; kind: "camera-denied" | "camera-missing" | "camera-busy" | "camera-lost" | "integrity" | "load"; message: string };

/** Descarga/arranca el runtime de un modo y abre la cámara; libera cámara y workers al salir de la ruta. `trial`: la pantalla admite `?m2=candidato`, porque lo avisa y no guarda esos intentos (N10) */
export function useRuntime(mode: Mode, video: React.RefObject<HTMLVideoElement | null>, enabled: boolean, trial = false) {
  const [state, setState] = useState<RuntimeState>({ status: "idle" });
  const [tele, setTele] = useState<Telemetry | null>(null);
  const rt = useRef<Runtime | null>(null);
  const cam = useRef<CameraHandle | null>(null);
  /** la cámara sigue abierta, pero dejó de mandar imagen (otra app la tomó, se cerró la tapa) */
  const [muted, setMuted] = useState(false);
  const [gen, setGen] = useState(0);
  /** `?m2=candidato`, solo en desarrollo; null: se practica con el modelo de siempre */
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const retry = useCallback(() => setGen((g) => g + 1), []);

  useEffect(() => {
    if (!enabled) return;
    const ac = new AbortController();
    let off = () => {};
    let alive = true;
    (async () => {
      try {
        setState({ status: "loading", done: 0, total: 1 });
        let other: Uint8Array<ArrayBuffer> | undefined;
        if (import.meta.env.DEV && trial) {
          const { loadCandidate, wantsCandidate } = await import("./wordCandidate"), c = wantsCandidate() ? await loadCandidate(ac.signal) : null;
          if (!alive) return;
          setCandidate(c?.info ?? null); other = c?.bytes;
        }
        const r = await createRuntime(mode, (done, total) => { if (alive && !ac.signal.aborted) setState({ status: "loading", done, total }); }, ac.signal, { lanes: mode === "words" ? wordTuning().lanes : 1, ...(other && { models: { m2_palabras_v4: other } }) });
        if (!alive) { r.close(); return; }
        rt.current = r;
        off = r.meter.on(setTele) as () => void;
        if (debugFromUrl() || useSettings.getState().debug) (window as unknown as { __signsealMeter?: unknown }).__signsealMeter = r.meter;  // solo depuración/rendimiento
        setState({ status: "camera" });
        cam.current = await openCamera(video.current!, "hd", ac.signal);
        await keepAwake(ac.signal);
        if (!alive) return;
        const on = { signal: ac.signal }, { track } = cam.current;
        track.addEventListener("ended", () => { ac.abort(); setState({ status: "error", kind: "camera-lost", message: "MediaStreamTrack ended" }); }, on);
        track.addEventListener("mute", () => setMuted(true), on); track.addEventListener("unmute", () => setMuted(false), on);
        setState({ status: "ready" });
      } catch (e) {
        ac.abort();                                   // corta las demás descargas: su progreso no debe tapar el error
        if (!alive) return;
        if (e instanceof CameraError) {
          setState({ status: "error", kind: e.kind === "denied" || e.kind === "insecure" ? "camera-denied" : e.kind === "busy" ? "camera-busy" : "camera-missing", message: e.message });
        } else setState({ status: "error", kind: (e as Error).name === "IntegrityError" || /SHA-256/.test(String(e)) ? "integrity" : "load", message: String(e) });
      }
    })();
    return () => {
      alive = false;
      ac.abort();                                     // también apaga la cámara y suelta el Wake Lock, aunque estén a medio pedir
      off();
      cam.current = null;
      rt.current?.close(); rt.current = null;
      setState({ status: "idle" }); setMuted(false);
    };
  }, [mode, enabled, gen, video, trial]);

  return { state, tele, runtime: rt, camera: cam, muted, retry, candidate };
}
