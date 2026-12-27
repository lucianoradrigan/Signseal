/**
 * Distribución de una práctica con cámara (§6.4 del documento de práctica manos libres). Desde 1024 px, la cámara y su barra a la izquierda y la
 * referencia a la derecha; entre 768 y 1023, todo en una columna; en menos, igual, con la referencia plegada en "Show me how".
 */
import { ChevronDown, Eye, EyeOff } from "lucide-react";
import { type ReactNode, useEffect, useId, useState, useSyncExternalStore } from "react";
import { useEmbedded } from "@/lib/embed";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";
import { PracticeTabs } from "@/routes/PracticeTabs";
import { Button } from "./ui/button";
import { Card } from "./ui/card";

const SIDE = "(min-width: 64rem)", STACK = "(min-width: 48rem)";
type Mode = "side" | "stack" | "fold";
const mode = (): Mode => (matchMedia(SIDE).matches ? "side" : matchMedia(STACK).matches ? "stack" : "fold");
const watch = (f: () => void) => {
  const q = [SIDE, STACK].map((x) => matchMedia(x));
  for (const m of q) m.addEventListener("change", f);
  return () => { for (const m of q) m.removeEventListener("change", f); };
};

interface Props {
  /** las pestañas de Spelling, u otras (Numbers). Word practice es de la sección Words y no las lleva (P-ML-54) */
  tabs?: ReactNode;
  title: ReactNode;
  /** descarga, errores */
  gate?: ReactNode;
  /** la cámara con su barra */
  stage: ReactNode;
  /** debajo de la barra: devolución, avisos, ajustes */
  children?: ReactNode;
  /** el avatar con la letra o la seña. Sin él, lo de abajo ocupa su lugar */
  reference?: ReactNode;
  /** lo que se ve en lugar de la referencia mientras no toca mostrarla. El avatar sigue cargado detrás, para que aparezca al instante */
  cover?: ReactNode;
  /** al subir, despliega la referencia (botón de cámara lenta) */
  reveal?: number;
}
export function PracticeLayout({ tabs = true, title, gate, stage, children, reference, cover, reveal = 0 }: Props) {
  const m = useSyncExternalStore(watch, mode), embedded = useEmbedded();
  const [open, setOpen] = useState(false), id = useId();
  const guide = useSettings((s) => s.guide), setGuide = useSettings((s) => s.setGuide);
  useEffect(() => { if (reveal > 0) { setOpen(true); setGuide(true); } }, [reveal, setGuide]);
  // en un celular ya hay un botón que la pliega: "Show me how"
  const fold = m === "fold", hiddenGuide = !fold && !guide, shown = fold ? open && !cover : guide;
  return (
    <div className={cn("space-y-4", !embedded && "lg:-mt-4")}>
      {tabs === true ? <PracticeTabs /> : tabs}
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        {title}
        {reference && !fold && (
          <Button variant="ghost" className="-my-2" onClick={() => setGuide(!guide)} data-testid="guide-toggle">
            {guide ? <EyeOff aria-hidden className="h-5 w-5" /> : <Eye aria-hidden className="h-5 w-5" />} {guide ? "Hide guide" : "Show guide"}
          </Button>
        )}
      </div>
      {gate}
      <div className="grid gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" data-testid="practice-layout" data-mode={m}>
        <div className="min-w-0 space-y-4">{stage}{reference && children}</div>
        <div className="min-w-0 space-y-3">
          {reference && hiddenGuide ? cover || <Card className="text-muted" data-testid="guide-hidden">The guide is hidden. Sign from memory, or use Show guide to see it.</Card> : reference ? (
            <>
              {fold && (cover || (
                <Button variant="outline" className="w-full" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} data-testid="show-me-how">
                  Show me how <ChevronDown aria-hidden className={cn("h-5 w-5 transition-[transform] duration-(--dur-base) ease-out", open && "[transform:rotate(180deg)]")} />
                </Button>
              ))}
              {/* plegada no existe: el avatar no gasta batería ni le quita cuadros a la cámara. `key`: el lienzo toma su tamaño al crearse */}
              <div id={id} key={m} hidden={!shown} className={cn("grid grid-cols-[minmax(0,1fr)] *:[grid-area:1/1]", fold && "animate-panel")}>
                {/* las dos en la misma celda: si la referencia es más baja que la explicación (sin avatar, en la versión pública), manda la explicación */}
                {shown && <div className={cn("min-w-0", cover && "invisible")}>{reference}</div>}
                {!fold && cover && <div className="min-w-0 *:h-full">{cover}</div>}
              </div>
            </>
          ) : <div className="space-y-4">{children}</div>}
        </div>
      </div>
    </div>
  );
}

/**
 * Debajo de la cámara: avance y último tiempo a la izquierda; los botones, a la derecha. El de ajustar el recuadro lo añade `CameraStage`. Si no hay
 * ancho, el texto pasa a dos líneas y los botones no se mueven; `above`: con poco ancho va encima, porque hay más de un botón.
 * `rows`: con ancho, `last` va siempre debajo de `progress`; así la barra mide lo mismo con cualquier palabra.
 */
export function SessionBar({ progress, last, note, above, rows, children }: { progress?: ReactNode; last?: ReactNode; /** cómo fue ese último tiempo frente a los de antes */ note?: ReactNode; above?: boolean; rows?: boolean; children?: ReactNode }) {
  return (
    <>
      <div className={cn("flex grow flex-wrap items-center gap-x-5 gap-y-1 tabular-nums", above ? "min-w-min" : "min-w-0", progress || last ? "basis-28" : "basis-0", above && "@max-xl:basis-full", rows && "@xl:flex-col @xl:items-start")}>
        {progress && <div data-testid="session-progress">{progress}</div>}
        {last && <p data-testid="session-last" className="text-muted">{last}</p>}
        {note && <p data-testid="session-note" className="text-label">{note}</p>}
      </div>
      {children}
    </>
  );
}
