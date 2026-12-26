import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Hand = "left" | "right";
/** vista del reproductor (I3, D-I3-04): avatares GLB, maniquí movido por el rig, esqueleto de landmarks o maniquí de I2 */
/** I5: woman_3d / man_3d, avatares privados (parecido con consentimiento), solo si existen en /avatars/private/ */
export type AvatarView = "woman" | "man" | "woman_3d" | "man_3d" | "woman_i3" | "man_i3" | "simple" | "skeleton" | "classic";
interface Settings {
  dominantHand: Hand;
  mirrorView: boolean;
  debug: boolean;
  speedBest: Record<string, number>;       // letra → mejor tiempo (s), solo en este dispositivo
  handAlertDismissed: boolean;
  /** primera vez completada (mano, cámara, privacidad) */
  onboarded: boolean;
  /** registro local de intentos (I2.6): apagado por defecto; landmarks con casilla aparte */
  logAttempts: boolean;
  logLandmarks: boolean;
  avatarView: AvatarView;
  /** en las prácticas: el avatar a la vista, y su vista de la mano cambia en cada repetición */
  guide: boolean; angles: boolean;
  /** fuera de la práctica: todos los controles del reproductor a la vista */
  controls: boolean; setControls: (v: boolean) => void;
  setGuide: (v: boolean) => void; setAngles: (v: boolean) => void;
  setAvatarView: (v: AvatarView) => void;
  setOnboarded: (v: boolean) => void;
  setLogAttempts: (v: boolean) => void;
  setLogLandmarks: (v: boolean) => void;
  setHand: (h: Hand) => void;
  setMirror: (m: boolean) => void;
  setDebug: (d: boolean) => void;
  recordSpeed: (letter: string, s: number) => boolean;
  dismissHandAlert: () => void;
  reset: () => void;
}
const initial = { dominantHand: "right" as Hand, mirrorView: true, debug: false, speedBest: {}, handAlertDismissed: false,
  onboarded: false, logAttempts: false, logLandmarks: false, avatarView: "woman" as AvatarView, guide: true, angles: true, controls: false };

export const useSettings = create<Settings>()(persist((set, get) => ({
  ...initial,
  setHand: (dominantHand) => set({ dominantHand, handAlertDismissed: false }),
  setMirror: (mirrorView) => set({ mirrorView }),
  setOnboarded: (onboarded) => set({ onboarded }),
  setControls: (controls) => set({ controls }),
  setGuide: (guide) => set({ guide }),
  setAngles: (angles) => set({ angles }),
  setAvatarView: (avatarView) => set({ avatarView }),
  setLogAttempts: (logAttempts) => set(logAttempts ? { logAttempts } : { logAttempts, logLandmarks: false }),
  setLogLandmarks: (logLandmarks) => set({ logLandmarks }),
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
