/**
 * Controles de la cámara del zoom de manos (I8, T17): vistas, giro o desplazamiento con botones, acercar y volver al encuadre automático. Todo lo
 * que se hace arrastrando o pellizcando sobre el recuadro se puede hacer también aquí y con el teclado.
 */
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Hand, Move, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef } from "react";
import { autoView, framesHands, HAND_VIEWS, type HandView, isAuto, pan, SHIFT, turn, TURN, ZOOM, zoomBy } from "@/lib/handView";
import { cn } from "@/lib/utils";
import { Button, CHOSEN, GROUP, segment } from "./ui/button";

const LABEL = { front: "Front", side: "Side", palm: "Palm", back: "Back", top: "Top" } as const;
type Change = (f: (v: HandView) => HandView) => void;
/** una flecha gira la cámara alrededor de la mano o, en modo "Move", la desplaza */
const arrow = (dx: number, dy: number, move: boolean) => (v: HandView) => (move ? pan(v, dx * SHIFT, dy * SHIFT) : turn(v, dx * TURN, dy * TURN));

/** `part`: en la práctica, las vistas quedan a la vista y lo demás va en "More controls" */
export function HandZoomControls({ view, onChange, move, onMove, compact, part }: { view: HandView; onChange: Change; move: boolean; onMove: (m: boolean) => void; compact: boolean; part?: "views" | "rest" }) {
  const ib = "h-11 w-11", verb = move ? "Move" : "Rotate";
  if (part === "views") return (
    <div role="group" aria-label="Hand view" className={cn(GROUP, "min-w-0 flex-1 basis-60 flex-nowrap")} data-testid="hand-camera" data-view={view.view} data-following={isAuto(view) ? "1" : "0"}>
      {HAND_VIEWS.map((k) => <button key={k} type="button" aria-pressed={view.view === k} onClick={() => onChange(() => autoView(k))} data-testid={`hand-view-${k}`} className={cn(segment(view.view === k), "min-w-0 flex-1 px-0")}>{LABEL[k]}</button>)}
    </div>
  );
  return (
    <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Hand camera" data-testid={part ? "hand-camera-more" : "hand-camera"} data-view={view.view} data-following={isAuto(view) ? "1" : "0"}>
      {!part && <div role="group" aria-label="Hand view" className={GROUP}>
        {HAND_VIEWS.map((k) => <button key={k} type="button" aria-pressed={view.view === k} onClick={() => onChange(() => autoView(k))} data-testid={`hand-view-${k}`}
          className={segment(view.view === k)}>{LABEL[k]}</button>)}
      </div>}
      <Button variant="ghost" className={cn("min-h-11 gap-2 px-3 text-label", isAuto(view) && CHOSEN)} aria-pressed={isAuto(view)} onClick={() => onChange((v) => autoView(v.view))} data-testid="hand-follow"><Hand aria-hidden className="h-5 w-5" />Follow hand</Button>
      <Button variant="ghost" size="icon" className={ib} onClick={() => onChange((v) => zoomBy(v, 1 / ZOOM.step))} aria-label="Zoom out on the hand" data-testid="hand-zoom-out"><ZoomOut aria-hidden /></Button>
      <Button variant="ghost" size="icon" className={ib} onClick={() => onChange((v) => zoomBy(v, ZOOM.step))} aria-label="Zoom in on the hand" data-testid="hand-zoom-in"><ZoomIn aria-hidden /></Button>
      {!compact && <>
        {([["left", ArrowLeft, -1, 0], ["right", ArrowRight, 1, 0], ["up", ArrowUp, 0, 1], ["down", ArrowDown, 0, -1]] as const).map(([d, I, x, y]) => (
          <Button key={d} variant="ghost" size="icon" className={ib} onClick={() => onChange(arrow(x, y, move))} aria-label={`${verb} the hand camera ${d}`} data-testid={`hand-${d}`}><I aria-hidden /></Button>
        ))}
        <Button variant="ghost" className={cn("min-h-11 gap-2 px-3 text-label", move && CHOSEN)} aria-pressed={move} onClick={() => onMove(!move)} data-testid="hand-move"><Move aria-hidden className="h-5 w-5" />Move instead of rotate</Button>
        <span className="text-sm text-muted">Drag to rotate · Shift or two fingers to move · wheel or pinch to zoom{framesHands(view) ? "" : " · fingers may be out of view"}</span>
      </>}
    </div>
  );
}

/** teclado sobre el recuadro; true si la tecla era suya */
export function handKey(e: React.KeyboardEvent, onChange: Change, move: boolean): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[e.key], n = Number(e.key);
  if (d) onChange(arrow(d[0], d[1], e.shiftKey !== move));
  else if (e.key === "+" || e.key === "=") onChange((v) => zoomBy(v, ZOOM.step));
  else if (e.key === "-" || e.key === "_") onChange((v) => zoomBy(v, 1 / ZOOM.step));
  else if (e.key === "0" || e.key === "Home") onChange((v) => autoView(v.view));
  else if (n >= 1 && n <= HAND_VIEWS.length) onChange(() => autoView(HAND_VIEWS[n - 1]));
  else return false;
  e.preventDefault(); e.stopPropagation();
  return true;
}

/** ratón, lápiz y táctil sobre el recuadro: arrastrar gira; con Shift, el botón derecho, dos dedos o "Move", desplaza; rueda y pellizco acercan */
export function useHandGestures(el: React.RefObject<HTMLElement | null>, onChange: Change, move: boolean, on: boolean) {
  const st = useRef({ onChange, move }); st.current = { onChange, move };
  useEffect(() => {
    const e = el.current; if (!e || !on) return;
    const pts = new Map<number, { x: number; y: number }>(), change: Change = (f) => st.current.onChange(f);
    const drag = (dx: number, dy: number, moving: boolean) => { const h = e.clientHeight || 1; change((v) => (moving ? pan(v, -dx / h, dy / h) : turn(v, (-dx / h) * Math.PI, (dy / h) * Math.PI))); };
    const down = (ev: PointerEvent) => { if (pts.size >= 2) return; pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); e.setPointerCapture(ev.pointerId); };
    const go = (ev: PointerEvent) => {
      const p = pts.get(ev.pointerId); if (!p) return;
      const dx = ev.clientX - p.x, dy = ev.clientY - p.y;
      if (pts.size === 1) drag(dx, dy, st.current.move || ev.shiftKey || (ev.buttons & 6) !== 0);
      else {
        // dos dedos: el punto medio desplaza y la separación acerca
        const o = [...pts].find(([id]) => id !== ev.pointerId)![1], d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(ev.clientX - o.x, ev.clientY - o.y);
        drag(dx / 2, dy / 2, true); if (d0 > 10 && d1 > 10) change((v) => zoomBy(v, d1 / d0));
      }
      p.x = ev.clientX; p.y = ev.clientY;
    };
    const up = (ev: PointerEvent) => { pts.delete(ev.pointerId); };
    const wheel = (ev: WheelEvent) => { ev.preventDefault(); change((v) => zoomBy(v, Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : 0.0015)))); };
    const menu = (ev: Event) => ev.preventDefault();
    e.addEventListener("pointerdown", down); e.addEventListener("pointermove", go); e.addEventListener("pointerup", up); e.addEventListener("pointercancel", up); e.addEventListener("wheel", wheel, { passive: false }); e.addEventListener("contextmenu", menu);
    return () => { e.removeEventListener("pointerdown", down); e.removeEventListener("pointermove", go); e.removeEventListener("pointerup", up); e.removeEventListener("pointercancel", up); e.removeEventListener("wheel", wheel); e.removeEventListener("contextmenu", menu); };
  }, [el, on]);
}
