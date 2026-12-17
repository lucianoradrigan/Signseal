import { useEffect, useState } from "react";
import { WordsEngine, type WordsFrame } from "@signseal/vision";
import type { useRuntime } from "./useRuntime";
import { useSettings } from "@/store/settings";

export function useWordsEngine(r: ReturnType<typeof useRuntime>) {
  const hand = useSettings((s) => s.dominantHand);
  const [engine, setEngine] = useState<WordsEngine | null>(null);
  const [frame, setFrame] = useState<WordsFrame | null>(null);
  useEffect(() => {
    if (r.state.status !== "ready" || !r.runtime.current || !r.camera.current) return;
    const e = new WordsEngine(r.runtime.current, r.camera.current, { dominant: hand });
    let last = 0;
    const off = e.onFrame((f) => { const now = performance.now(); if (now - last > 120) { last = now; setFrame(f); } });
    e.start(); setEngine(e);
    return () => { off(); e.close(); setEngine(null); };
  }, [r.state.status, hand, r.runtime, r.camera]);
  return { engine, frame };
}
