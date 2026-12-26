import { useEffect, useRef, useState } from "react";
import { createVisionRuntime, FramePump, keepAwake, Ladder, openCamera, type FramingIssue, framingHolistic, framingHand } from "@signseal/vision";
import { CameraStage } from "./CameraStage";
import { Badge, Notice, Progress } from "./ui/card";
import { Button } from "./ui/button";

export interface CheckState { hands: boolean; face: boolean; torso: boolean; fps: number; framing: FramingIssue | null }
const has = (f: Float32Array, a: number, b: number) => { for (let k = a; k < b; k++) if (f[k * 4] === f[k * 4]) return true; return false; };

/**
 * Prueba de cámara (primera vez y test drive): silueta de encuadre, indicador de calidad (manos, cara, torso) y fps.
 * Holistic en portátil; en celular solo la mano (letras). Libera cámara y worker al desmontar.
 */
export function CameraCheck({ task, onState }: { task: "holistic" | "hand"; onState?: (s: CheckState) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [st, setSt] = useState<CheckState | null>(null);
  const [load, setLoad] = useState<{ done: number; total: number } | null>({ done: 0, total: 1 });
  const [err, setErr] = useState<string | null>(null);
  const [gen, setGen] = useState(0);
  useEffect(() => {
    const ac = new AbortController();
    let cleanup = () => {};
    (async () => {
      try {
        setErr(null);
        const rt = await createVisionRuntime(task, (done, total) => { if (!ac.signal.aborted) setLoad({ done, total }); }, ac.signal);
        if (ac.signal.aborted) { rt.close(); return; }
        cleanup = () => rt.close();
        const cam = await openCamera(video.current!, "hd", ac.signal);
        await keepAwake(ac.signal);
        if (ac.signal.aborted) return;
        setLoad(null);
        const pump = new FramePump(cam, rt.vision, rt.meter, new Ladder(task === "hand" ? "letters" : "words"));
        pump.maxInFlight = task === "holistic" ? 2 : 1;
        let last = 0;
        rt.vision.onLandmarks((o) => {
          rt.meter.frame();
          const now = performance.now();
          if (now - last < 150) return;
          last = now;
          const s: CheckState = task === "holistic"
            ? { hands: has(o.frame!, 0, 42), face: has(o.frame!, 67, 132), torso: o.frame![53 * 4] === o.frame![53 * 4] && o.frame![54 * 4] === o.frame![54 * 4],
                fps: rt.meter.t.fps, framing: framingHolistic(o.frame!) }
            : { hands: o.hand![0] === o.hand![0], face: false, torso: false, fps: rt.meter.t.fps, framing: framingHand(o.hand!) };
          setSt(s); onState?.(s);
        });
        pump.start();
        cleanup = () => { pump.stop(); rt.close(); };
      } catch (e) { if (!ac.signal.aborted) setErr((e as Error).message ?? String(e)); }
    })();
    return () => { ac.abort(); cleanup(); };
  }, [task, gen]); // eslint-disable-line react-hooks/exhaustive-deps
  const item = (label: string, ok: boolean | undefined) => <Badge tone={ok ? "moss" : "amber"}>{label}: {ok ? "visible" : "not visible"}</Badge>;
  return (
    <div className="space-y-3" data-testid="camera-check">
      {load && !err && <div className="space-y-1" aria-live="polite"><p className="tabular-nums">Loading the hand tracker… {load.total > 1 ? `${(load.done / 1e6).toFixed(1)} of ${(load.total / 1e6).toFixed(1)} MB` : ""}</p>
        <Progress value={load.total ? load.done / load.total : 0} label="Loading" /></div>}
      {err && <Notice role="alert" tone="rose" className="space-y-2"><p>Camera problem: {err}</p><Button variant="outline" onClick={() => setGen((g) => g + 1)}>Try again</Button></Notice>}
      <CameraStage video={video} framing={st?.framing ?? null} needs={task === "holistic" ? "full" : "hand"} />
      <div className="flex flex-wrap gap-2" aria-live="polite" data-testid="quality">
        {item("Hands", st?.hands)}
        {task === "holistic" && item("Face", st?.face)}
        {task === "holistic" && item("Shoulders", st?.torso)}
        <Badge className="tabular-nums" tone={st && st.fps >= 15 ? "moss" : "amber"}>{st ? `${st.fps.toFixed(0)} fps` : "– fps"}</Badge>
      </div>
    </div>
  );
}
