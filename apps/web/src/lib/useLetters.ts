import { useEffect, useRef, useState } from "react";
import { LettersEngine, type LetterFrame } from "@signseal/vision";
import type { useRuntime } from "./useRuntime";
import { useSettings } from "@/store/settings";

/** Crea el motor de letras cuando el runtime y la cámara están listos. */
export function useLettersEngine(r: ReturnType<typeof useRuntime>) {
  const hand = useSettings((s) => s.dominantHand);
  const engine = useRef<LettersEngine | null>(null);
  const [frame, setFrame] = useState<LetterFrame | null>(null);
  const [ladder, setLadder] = useState(0);
  const [live, setLive] = useState<LettersEngine | null>(null);
  useEffect(() => {
    if (r.state.status !== "ready" || !r.runtime.current || !r.camera.current) return;
    const e = new LettersEngine(r.runtime.current, r.camera.current, { dominant: hand }, setLadder);
    engine.current = e;
    let last = 0;
    const off = e.on((f) => { const now = performance.now(); if (f.decision || f.held?.length || now - last > 100) { last = now; setFrame(f); } });
    e.start();
    setLive(e);
    return () => { off(); e.close(); engine.current = null; setLive(null); };
  }, [r.state.status, hand, r.runtime, r.camera]);
  return { engine: live, frame, ladder };
}
