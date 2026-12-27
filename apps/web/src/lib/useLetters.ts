import { useEffect, useRef, useState } from "react";
import { type HandReader, LettersEngine, type LetterFrame } from "@signseal/vision";
import type { HandSeen } from "./stage";
import type { useRuntime } from "./useRuntime";
import { useSettings } from "@/store/settings";

const RANK: Record<HandSeen, number> = { none: 0, outside: 1, in: 2 };
/** cuadros seguidos (0,27 s) para dar la mano por perdida: MediaPipe a veces la suelta un cuadro y el letrero parpadearía */
const AWAY = 8;
/** Dónde se ve la mano. Aparecer o entrar en el recuadro se nota al instante; salir o perderse, tras `AWAY` cuadros. */
export function handTracker() {
  let seen: HandSeen | null = null, away = 0;
  return (f: Pick<LetterFrame, "present" | "outside">): HandSeen => {
    const now: HandSeen = f.present ? "in" : f.outside ? "outside" : "none";
    away = seen && RANK[now] < RANK[seen] ? away + 1 : 0;
    if (away === 0 || away >= AWAY) { seen = now; away = 0; }
    return seen!;
  };
}

/** Crea el motor de letras cuando el runtime y la cámara están listos. `seen` cambia con la mano, no con cada cuadro. `read`: qué lee la mano en lugar de M1 (los números). */
export function useLettersEngine(r: ReturnType<typeof useRuntime>, read?: HandReader) {
  const hand = useSettings((s) => s.dominantHand);
  const engine = useRef<LettersEngine | null>(null);
  const [seen, setSeen] = useState<HandSeen | null>(null);
  const [ladder, setLadder] = useState(0);
  const [live, setLive] = useState<LettersEngine | null>(null);
  useEffect(() => {
    if (r.state.status !== "ready" || !r.runtime.current || !r.camera.current) return;
    const e = new LettersEngine(r.runtime.current, r.camera.current, { dominant: hand, read }, setLadder);
    engine.current = e;
    const track = handTracker(), off = e.on((f) => setSeen(track(f)));
    e.start();
    setLive(e);
    let gone = false, unplug = () => {};
    if (import.meta.env.DEV) void import("@/dev/syntheticHands").then((m) => { if (!gone) unplug = m.connect(e, r.camera.current!.video); });
    return () => { gone = true; unplug(); off(); e.close(); engine.current = null; setLive(null); setSeen(null); };
  }, [r.state.status, hand, read, r.runtime, r.camera]);
  return { engine: live, seen, ladder };
}
