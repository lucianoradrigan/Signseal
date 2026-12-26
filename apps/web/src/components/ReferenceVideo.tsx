/** Panel del comparador (I8, T18): dibuja el cuadro del video que le pide el bucle del reproductor, en el mismo dibujo que el cuerpo y el zoom. */
import { Film } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { decodeFrames, type Frames, type Reference } from "@/lib/referenceVideo";
import { Button } from "./ui/button";

/** lo llama el bucle con la posición de la línea de tiempo */
export type DrawVideo = (t: number, mirror: boolean) => void;

export function ReferenceVideo({ reference, draw }: { reference: Reference; draw: React.RefObject<DrawVideo | null> }) {
  const canvas = useRef<HTMLCanvasElement>(null), label = useRef<HTMLSpanElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading"), [done, setDone] = useState(0), [error, setError] = useState(""), [again, setAgain] = useState(0);
  useEffect(() => {
    const ab = new AbortController(); let frames: Frames | null = null, shown = "";
    setState("loading"); setDone(0);
    decodeFrames(reference.frames, ab.signal, (f) => { if (!ab.signal.aborted) setDone(f); }).then((f) => {
      if (ab.signal.aborted) { f.close(); return; }
      frames = f; setState("ready");
    }).catch((e) => { if (!ab.signal.aborted) { setError(e instanceof Error ? e.message : String(e)); setState("error"); } });
    draw.current = (t, mirror) => {
      const c = canvas.current, r = frames && reference.at(t), key = r ? `${r.v}#${r.f}${mirror}` : ""; if (!c || !frames || key === shown) return;
      const g = c.getContext("2d")!, b = r && frames.get(r); shown = key;
      if (label.current) label.current.textContent = r ? String(r.f) : "–";
      if (!b) { g.clearRect(0, 0, c.width, c.height); return; }
      if (c.width !== b.width || c.height !== b.height) { c.width = b.width; c.height = b.height; }
      g.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? c.width : 0, 0); g.drawImage(b, 0, 0);
    };
    return () => { ab.abort(); draw.current = null; frames?.close(); if (canvas.current) canvas.current.width = canvas.current.height = 0; };
  }, [reference, draw, again]);
  return (
    <>
      <div className="relative" data-testid="reference-video" data-state={state}>
        <canvas ref={canvas} role="img" aria-label="Reference video of a person signing, at the same moment as the 3D signer" className="aspect-video w-full rounded-2xl border border-line bg-black/5 object-contain" />
        {state !== "ready" && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center" role={state === "error" ? "alert" : "status"}>
          <p className="rounded-xl bg-white/95 px-3 py-2 text-sm tabular-nums text-ink">{state === "loading" ? `Loading the video… ${Math.round(done * 100)}%` : `The video couldn't load. ${error}`}</p>
          {state === "error" && <Button onClick={() => setAgain((n) => n + 1)}>Retry</Button>}
        </div>}
      </div>
      <div className="self-center text-sm text-muted">
        <p className="font-semibold text-brand-950"><Film aria-hidden className="mr-1 inline h-4 w-4" />Reference video</p>
        <p>It follows the same clock as the signer: pause, step or slow down and both stay on the same moment.</p>
        <p aria-hidden>Video frame <span ref={label}>–</span></p>
        <p>Used on this computer only.</p>
      </div>
    </>
  );
}
