import { useEffect, useState } from "react";
import { WordsEngine, type WordsFrame } from "@signseal/vision";
import type { BodySeen } from "./stage";
import type { useRuntime } from "./useRuntime";
import { useSettings } from "@/store/settings";

/** cuadros seguidos (0,27 s) para avisar que falta la cara o los hombros: al hacer una seña, una mano los tapa un momento */
const AWAY = 8;
/** Qué falta para ver a la persona. Que esté todo se nota al instante; que falte algo, tras `AWAY` cuadros. */
export function bodyTracker() {
  let seen: BodySeen | null = null, away = 0;
  return (f: Pick<WordsFrame, "framing">): BodySeen => {
    const now: BodySeen = f.framing === "hand" ? "ok" : f.framing;
    away = seen && now !== seen && now !== "ok" ? away + 1 : 0;
    if (away === 0 || away >= AWAY) { seen = now; away = 0; }
    return seen!;
  };
}

/** Crea el motor de palabras cuando el runtime y la cámara están listos. `frame`, para mostrar; `seen` cambia con la persona, no con cada cuadro. */
export function useWordsEngine(r: ReturnType<typeof useRuntime>) {
  const hand = useSettings((s) => s.dominantHand);
  const [engine, setEngine] = useState<WordsEngine | null>(null);
  const [frame, setFrame] = useState<Pick<WordsFrame, "framing" | "active"> | null>(null);
  const [seen, setSeen] = useState<BodySeen | null>(null);
  useEffect(() => {
    if (r.state.status !== "ready" || !r.runtime.current || !r.camera.current) return;
    const e = new WordsEngine(r.runtime.current, r.camera.current, { dominant: hand });
    let last = 0;
    const track = bodyTracker(), off = e.onFrame((f) => {
      setSeen(track(f));
      const now = performance.now();
      if (now - last > 120) { last = now; setFrame((p) => (p?.framing === f.framing && p.active === f.active ? p : f)); }
    });
    e.start(); setEngine(e);
    let gone = false, unplug = () => {};
    if (import.meta.env.DEV) void import("@/dev/syntheticBody").then((m) => { if (!gone) unplug = m.connect(e, r.camera.current!.video); });
    return () => { gone = true; unplug(); off(); e.close(); setEngine(null); setSeen(null); setFrame(null); };
  }, [r.state.status, hand, r.runtime, r.camera]);
  return { engine, frame, seen };
}
