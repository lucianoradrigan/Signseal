import { useEffect, useState } from "react";
import { type RoomIssue, WordsEngine, type WordsFrame } from "@signseal/vision";
import type { BodySeen } from "./stage";
import type { useRuntime } from "./useRuntime";
import { wordTuning } from "./wordTuning";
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

/** El encuadre que haría perder la mano, si se mantiene la mayor parte del último segundo: un paso o un gesto no lo encienden ni lo apagan. */
export function roomTracker() {
  const last: (RoomIssue | null)[] = []; let said: RoomIssue | null = null;
  return (f: Pick<WordsFrame, "room">): RoomIssue | null => {
    last.push(f.room ?? null); if (last.length > 30) last.shift();
    if (last.length === 30) for (const r of ["edge", "low", null] as const) if (last.filter((x) => x === r).length > 20) said = r;
    return said;
  };
}

/**
 * Cuándo se queda quieto el avatar (D-PN-14): desde que la seña empieza hasta que hay respuesta, o 1 s después si no la hubo. Si volviera a dibujarse al bajar
 * la mano, sin tarjeta gráfica le quitaría el turno a M2 justo cuando decide.
 */
export function useStill(attempting: boolean, signing: boolean): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (signing) { setStill(true); return; }
    const id = setTimeout(() => setStill(false), 1000);
    return () => clearTimeout(id);
  }, [signing]);
  return attempting && (signing || still);
}

/** Crea el motor de palabras cuando el runtime y la cámara están listos. `frame`, para mostrar; `seen` cambia con la persona, no con cada cuadro. */
export function useWordsEngine(r: ReturnType<typeof useRuntime>) {
  const hand = useSettings((s) => s.dominantHand);
  const [engine, setEngine] = useState<WordsEngine | null>(null);
  const [frame, setFrame] = useState<Pick<WordsFrame, "framing" | "active"> | null>(null);
  const [seen, setSeen] = useState<BodySeen | null>(null), [room, setRoom] = useState<RoomIssue | null>(null);
  useEffect(() => {
    if (r.state.status !== "ready" || !r.runtime.current || !r.camera.current) return;
    const tuning = wordTuning(), e = new WordsEngine(r.runtime.current, r.camera.current, { dominant: hand, tuning: tuning.engine });
    let last = 0;
    const track = bodyTracker(), place = tuning.advice ? roomTracker() : () => null, off = e.onFrame((f) => {
      setSeen(track(f)); setRoom(place(f));
      const now = performance.now();
      if (now - last > 120) { last = now; setFrame((p) => (p?.framing === f.framing && p.active === f.active ? p : f)); }
    });
    e.start(); setEngine(e);
    let gone = false, unplug = () => {};
    if (import.meta.env.DEV) void import("@/dev/syntheticBody").then((m) => { if (!gone) unplug = m.connect(e, r.camera.current!.video); });
    return () => { gone = true; unplug(); off(); e.close(); setEngine(null); setSeen(null); setRoom(null); setFrame(null); };
  }, [r.state.status, hand, r.runtime, r.camera]);
  return { engine, frame, seen, room };
}
