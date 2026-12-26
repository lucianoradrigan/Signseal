/** Recuadros guardados en este navegador, uno por cámara (`roiKey`). La clave lleva el `deviceId`: no se registra ni se exporta. */
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { PresetId, Roi } from "@/lib/roi";

/** `preset` es a lo que vuelve Reset en esa cámara */
export interface SavedBox { preset: PresetId; roi: Roi }
interface RoiStore {
  boxes: Record<string, SavedBox>; save: (key: string, box: SavedBox) => void;
  /** cámaras (`cameraOf`) con las que ya se preguntó si la mano cabe */
  asked: string[]; confirm: (camera: string) => void;
  clear: () => void;
}

/** sin permiso para guardar, o con el espacio lleno, el recuadro dura lo que la página */
const storage: StateStorage = {
  getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sigue en memoria */ } },
  removeItem: (k) => { try { localStorage.removeItem(k); } catch { /* nada que borrar */ } },
};
const valid = (b: unknown): b is SavedBox => {
  const { preset, roi } = (b ?? {}) as Partial<SavedBox>;
  return ["laptop", "webcam", "mobile"].includes(preset!) && !!roi && [roi.x, roi.y, roi.w, roi.h].every(Number.isFinite);
};

export const useRoi = create<RoiStore>()(persist((set) => ({
  boxes: {},
  save: (key, box) => set((s) => ({ boxes: { ...s.boxes, [key]: box } })),
  asked: [],
  confirm: (camera) => set((s) => (s.asked.includes(camera) ? s : { asked: [...s.asked, camera] })),
  clear: () => set({ boxes: {}, asked: [] }),
}), {
  name: "signseal.roi.v1", storage: createJSONStorage(() => storage), partialize: (s) => ({ boxes: s.boxes, asked: s.asked }),
  merge: (saved, now) => {
    const { boxes = {}, asked } = (saved ?? {}) as Partial<RoiStore>;
    return { ...now, boxes: Object.fromEntries(Object.entries(boxes).filter(([, b]) => valid(b))), asked: Array.isArray(asked) ? asked.filter((c) => typeof c === "string") : [] };
  },
}));
