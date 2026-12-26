/** Ajuste del recuadro de la mano: el editor va sobre la cámara, y sus botones, debajo. Mover y cambiar de tamaño se puede arrastrando, tocando y con teclado. */
import { Minus, Move, Plus, RotateCcw } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PresetId, Rect, Size } from "@/lib/roi";
import type { HandSeen } from "@/lib/stage";
import type { HandBox } from "@/lib/useHandBox";
import { cn } from "@/lib/utils";
import { Button, GROUP, segment } from "./ui/button";

const CORNERS = ["tl", "tr", "bl", "br"] as const;
type Corner = (typeof CORNERS)[number];
/** medio control de 48 px, y medio punto visible */
const HIT = 24, KNOB = 14;
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const within = (v: number, half: number, size: number) => Math.min(size - half, Math.max(half, v));
const drag = (c: Corner, r: Rect, dx: number, dy: number): Rect => ({
  ...(c[1] === "l" ? { x: r.x + dx, w: r.w - dx } : { x: r.x, w: r.w + dx }), ...(c[0] === "t" ? { y: r.y + dy, h: r.h - dy } : { y: r.y, h: r.h + dy }),
});
const percent = (r: Rect, s: Size) => ({ x: Math.round((100 * r.x) / s.w), y: Math.round((100 * r.y) / s.h), w: Math.round((100 * r.w) / s.w), h: Math.round((100 * r.h) / s.h) });

export function BoxEditor({ box }: { box: HandBox }) {
  const { t } = useTranslation();
  const { rect: r, stage } = box;
  const layer = useRef<HTMLDivElement>(null), body = useRef<HTMLButtonElement>(null);
  const held = useRef<{ id: number; corner?: Corner; x: number; y: number; from: Rect } | null>(null);
  const [moved, setMoved] = useState(false);                                  // con teclado: el lector de pantalla dice dónde quedó
  useEffect(() => { body.current?.focus({ preventScroll: true }); }, []);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (held.current || e.button !== 0) return;
    const b = layer.current!.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const corner = (e.target as HTMLElement).closest<HTMLElement>("[data-corner]")?.dataset.corner as Corner | undefined;
    let from = r;
    if (!corner && (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h)) {     // tocar otro sitio lo lleva allí
      from = { ...r, x: within(x, r.w / 2, stage.w) - r.w / 2, y: within(y, r.h / 2, stage.h) - r.h / 2 };
      box.move(from);
    }
    layer.current!.setPointerCapture(e.pointerId);
    held.current = { id: e.pointerId, corner, x: e.clientX, y: e.clientY, from };
    setMoved(false);
  };
  const move = (e: PointerEvent) => {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    const dx = e.clientX - h.x, dy = e.clientY - h.y;
    if (h.corner) box.resize(h.from, drag(h.corner, h.from, dx, dy)); else box.move({ ...h.from, x: h.from.x + dx, y: h.from.y + dy });
  };
  const up = (e: PointerEvent) => { if (held.current?.id === e.pointerId) held.current = null; };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") { box.close(); return; }
    const d = ARROWS[e.key];
    if (!d) return;
    e.preventDefault();                                                        // la página no se desplaza
    const s = Math.max(4, Math.min(stage.w, stage.h) / 40), [dx, dy] = [d[0] * s, d[1] * s];
    if (e.shiftKey) box.resize(r, drag("br", r, dx, dy)); else box.move({ ...r, x: r.x + dx, y: r.y + dy });
    setMoved(true);
  };
  return (
    <div ref={layer} data-testid="box-editor" className="absolute inset-0 cursor-crosshair touch-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <button ref={body} type="button" data-testid="hand-box" aria-label={t("practice.box.name")} aria-describedby="hand-box-help" onKeyDown={key}
        className="absolute cursor-move rounded-2xl focus-visible:outline-4 focus-visible:-outline-offset-12 focus-visible:outline-white" style={{ left: r.x, top: r.y, width: r.w, height: r.h }} />
      {CORNERS.map((c) => {
        const x = c[1] === "l" ? r.x : r.x + r.w, y = c[0] === "t" ? r.y : r.y + r.h, cx = within(x, HIT, stage.w), cy = within(y, HIT, stage.h);
        return (
          <span key={c} data-corner={c} aria-hidden className={cn("absolute h-12 w-12", c === "tl" || c === "br" ? "cursor-nwse-resize" : "cursor-nesw-resize")} style={{ left: cx - HIT, top: cy - HIT }}>
            <span className="absolute h-7 w-7 rounded-full border-4 border-brand-950 bg-active-video" style={{ left: within(x, KNOB, stage.w) - cx + HIT - KNOB, top: within(y, KNOB, stage.h) - cy + HIT - KNOB }} />
          </span>
        );
      })}
      {/* por encima de las esquinas: en el recuadro más pequeño taparían todo el centro y no se podría mover */}
      <span aria-hidden data-testid="box-move" className="absolute flex h-12 w-12 cursor-move items-center justify-center rounded-full bg-scrim text-white" style={{ left: r.x + r.w / 2 - HIT, top: r.y + r.h / 2 - HIT }}><Move className="h-6 w-6" /></span>
      <span className="sr-only" aria-live="polite">{moved ? t("practice.box.where", percent(r, stage)) : ""}</span>
    </div>
  );
}

const PRESETS: PresetId[] = ["laptop", "webcam", "mobile"];
const GROWTH = 1.15;
export function BoxPanel({ box, seen }: { box: HandBox; seen: HandSeen | null }) {
  const { t } = useTranslation();
  const scale = (k: number) => { const r = box.rect, w = r.w * k, h = r.h * k; box.move({ x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h }); };
  return (
    <section aria-labelledby="box-panel-h" data-testid="box-panel" className="animate-panel space-y-3 rounded-2xl border border-line bg-card p-4">
      <h2 id="box-panel-h" className="text-heading">{t("practice.box.title")}</h2>
      <p id="hand-box-help">{t("practice.box.help")}</p>
      <p role="status" data-testid="box-hand" className="font-semibold">{t(`practice.box.hand.${seen ?? "none"}`)}</p>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t("practice.box.presets")} className={GROUP}>
          {PRESETS.map((p) => (
            <button key={p} type="button" aria-pressed={box.preset === p} onClick={() => box.choose(p)} data-testid={`box-${p}`} className={cn(segment(box.preset === p), "min-h-12 px-3")}>{t(`practice.box.${p}`)}</button>
          ))}
        </div>
        <Button variant="secondary" size="icon" aria-label={t("practice.box.smaller")} onClick={() => scale(1 / GROWTH)} data-testid="box-smaller"><Minus aria-hidden /></Button>
        <Button variant="secondary" size="icon" aria-label={t("practice.box.bigger")} onClick={() => scale(GROWTH)} data-testid="box-bigger"><Plus aria-hidden /></Button>
        <Button variant="secondary" onClick={box.reset} data-testid="box-reset"><RotateCcw aria-hidden className="h-5 w-5" /> {t("practice.box.reset")}</Button>
        <Button onClick={box.close} data-testid="box-done">{t("practice.box.done")}</Button>
      </div>
    </section>
  );
}
