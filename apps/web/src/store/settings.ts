import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Hand = "left" | "right";
interface Settings {
  dominantHand: Hand;
  mirrorView: boolean;
  debug: boolean;
  speedBest: Record<string, number>;       // letra → mejor tiempo (s), solo en este dispositivo
  handAlertDismissed: boolean;
  setHand: (h: Hand) => void;
  setMirror: (m: boolean) => void;
  setDebug: (d: boolean) => void;
  recordSpeed: (letter: string, s: number) => boolean;
  dismissHandAlert: () => void;
  reset: () => void;
}
const initial = { dominantHand: "right" as Hand, mirrorView: true, debug: false, speedBest: {}, handAlertDismissed: false };

export const useSettings = create<Settings>()(persist((set, get) => ({
  ...initial,
  setHand: (dominantHand) => set({ dominantHand, handAlertDismissed: false }),
  setMirror: (mirrorView) => set({ mirrorView }),
  setDebug: (debug) => set({ debug }),
  recordSpeed: (letter, s) => {
    const prev = get().speedBest[letter];
    if (prev !== undefined && prev <= s) return false;
    set({ speedBest: { ...get().speedBest, [letter]: s } });
    return true;
  },
  dismissHandAlert: () => set({ handAlertDismissed: true }),
  reset: () => set(initial),
}), { name: "signseal.settings.v1" }));

/** ?debug=1 activa el panel sin tocar los ajustes guardados. */
export const debugFromUrl = () => new URLSearchParams(location.search).get("debug") === "1";
