/**
 * Recuadro de la mano en una pantalla de práctica. Cada cámara guarda el suyo, y el motor usa exactamente el que se ve: el
 * guardado, llevado dentro de lo que la pantalla muestra de la cámara. Mientras se ajusta, la práctica está en pausa.
 */
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { LettersEngine } from "@signseal/vision";
import { useRoi } from "@/store/roi";
import { useSettings } from "@/store/settings";
import { isPhoneLike } from "./device";
import { cameraOf, clampRoi, inRoi, type PresetId, presetRoi, type Rect, resizeRoi, type Roi, roiKey, type Size, toCamera, toScreen, visibleRoi } from "./roi";
import type { useRuntime } from "./useRuntime";

export interface HandBox {
  /** el recuadro y el escenario, en px de pantalla */
  rect: Rect; stage: Size;
  /** a lo que vuelve `reset` */
  preset: PresetId; choose: (p: PresetId) => void; reset: () => void;
  adjusting: boolean; open: () => void; close: () => void;
  /** primera vez con esta cámara: hay que preguntar si la mano cabe. `confirm`: sí cabe */
  ask: boolean; confirm: () => void;
  /** Los dos reciben px de pantalla, respetan los límites y guardan. `move` conserva el tamaño que se le da; `resize` deja quieto el borde que no cambió desde `from`. */
  move: (to: Rect) => void; resize: (from: Rect, to: Rect) => void;
}

/** `waiting`: la práctica todavía no empieza; solo entonces se pregunta, y empezar sin contestar vale como un sí. `pause` detiene el intento y dice si había uno; `resume` lo empieza de nuevo. `on` en false: sin recuadro, cuenta el cuadro entero. */
export function useHandBox(on: boolean, video: RefObject<HTMLVideoElement | null>, r: ReturnType<typeof useRuntime>, engine: LettersEngine | null,
  { waiting, pause, resume }: { waiting: boolean; pause: () => boolean; resume: () => void }): HandBox | null {
  const hand = useSettings((s) => s.dominantHand), mirror = useSettings((s) => s.mirrorView);
  const ready = on && r.state.status === "ready";
  const [size, setSize] = useState<{ frame: Size; stage: Size } | null>(null);
  const [adjusting, setAdjusting] = useState(false);
  const paused = useRef(false);

  useEffect(() => {
    const v = video.current;
    if (!ready || !v) return;
    const read = () => {
      const frame = { w: v.videoWidth, h: v.videoHeight }, stage = { w: v.clientWidth, h: v.clientHeight };
      if (frame.w && frame.h && stage.w && stage.h) setSize((s) => (s && s.frame.w === frame.w && s.frame.h === frame.h && s.stage.w === stage.w && s.stage.h === stage.h ? s : { frame, stage }));
    };
    read();
    const o = new ResizeObserver(read);
    o.observe(v); v.addEventListener("resize", read);                       // `resize`: el celular giró y la cámara cambió de forma
    return () => { o.disconnect(); v.removeEventListener("resize", read); setSize(null); setAdjusting(false); paused.current = false; };
  }, [ready, video]);

  const key = useMemo(() => (size && r.camera.current ? roiKey(r.camera.current.track.getSettings(), size.frame, hand) : null), [size, hand, r.camera]);
  const saved = useRoi((s) => (key ? s.boxes[key] : undefined)), save = useRoi((s) => s.save);
  const preset: PresetId = saved?.preset ?? (isPhoneLike() || (size && size.frame.h > size.frame.w) ? "mobile" : "laptop");
  const area = useMemo(() => size && visibleRoi(size.frame, size.stage, mirror), [size, mirror]);
  const roi = useMemo(() => size && area && clampRoi(saved?.roi ?? presetRoi(preset, size.frame, hand), size.frame, area), [size, area, saved, preset, hand]);
  const camera = key && cameraOf(key), asked = useRoi((s) => !!camera && (s.asked.includes(camera) || Object.keys(s.boxes).some((k) => cameraOf(k) === camera))), confirm = useRoi((s) => s.confirm);
  useEffect(() => { if (camera && !waiting) confirm(camera); }, [camera, waiting, confirm]);
  useEffect(() => { engine?.setBox(roi ? (h) => inRoi(h, roi) : null, roi); }, [engine, roi]);

  if (!size || !area || !roi || !key || !camera) return null;
  const { frame, stage } = size;
  const put = (x: Roi, p = preset) => save(key, { preset: p, roi: x }), cam = (x: Rect) => toCamera(x, frame, stage, mirror);
  const choose = (p: PresetId) => put(clampRoi(presetRoi(p, frame, hand), frame, area), p);
  return {
    rect: toScreen(roi, frame, stage, mirror), stage, preset, choose, reset: () => choose(preset), adjusting,
    ask: waiting && !asked, confirm: () => confirm(camera),
    open: () => { confirm(camera); paused.current = pause(); setAdjusting(true); },
    close: () => { setAdjusting(false); engine?.restart(); if (paused.current) resume(); paused.current = false; },
    move: (to) => put(clampRoi(cam(to), frame, area)),
    resize: (from, to) => put(resizeRoi(cam(from), cam(to), frame, area)),
  };
}
