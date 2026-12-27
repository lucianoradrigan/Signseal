import { Check, Crop, Hand, Hourglass, type LucideIcon, Pause, RotateCcw, Search, SquareDashed, Timer } from "lucide-react";
import { type ReactNode, type Ref, type RefObject, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { FramingIssue, Telemetry } from "@signseal/vision";
import type { HandSeen, StageKind, StageState } from "@/lib/stage";
import type { HandBox } from "@/lib/useHandBox";
import { useSettings, debugFromUrl } from "@/store/settings";
import { cn } from "@/lib/utils";
import { BoxEditor, BoxPanel } from "./HandBox";
import { Button } from "./ui/button";

interface PlainProps { video: RefObject<HTMLVideoElement | null>; framing?: FramingIssue | null; needs?: "hand" | "full"; children?: ReactNode; tele?: Telemetry | null; overlay?: ReactNode }
interface PracticeProps {
  /** qué está pasando; null: la cámara todavía no arranca */
  state: StageState | null;
  /** lo que hay que hacer, en grande: una letra o una palabra */
  item?: string | null;
  /** distingue dos iguales seguidas (la O de BOOK), para que se note el cambio */
  itemKey?: string | number;
  itemTestId?: string;
  /** cuenta previa, en el lugar donde aparecerá la letra */
  count?: number | null;
  /** pulso del metrónomo y su cuenta previa, encima de la letra o de la palabra */
  pulse?: { beat: number; count: number | null } | null;
  /** cronómetro encima de la letra: corre desde que aparece; `stop`, el tiempo final */
  clock?: { id: number; stop: number | null } | null;
  /** cambia varias veces por segundo: un lector de pantalla no lo va leyendo */
  quiet?: boolean;
  /** lo que va en la barra de debajo (`SessionBar`); a su derecha se añade "Adjust box" */
  bar?: ReactNode;
  /** el recuadro ajustable de la mano; sin él, el borde del estado rodea la cámara entera */
  box?: HandBox | null; canAdjust?: boolean;
  /** dónde está la mano, para comprobar el recuadro mientras se ajusta */
  seen?: HandSeen | null;
  /** el elemento que recibe `setHold` */
  stageRef?: Ref<HTMLDivElement>;
}
/** Vista de la cámara: vídeo (espejado solo en pantalla si "Mirror view"). Con `state` es una práctica; sin él, silueta de encuadre e indicador en vivo. */
export function CameraStage({ state, ...p }: PlainProps & Partial<PracticeProps>) {
  return state === undefined ? <FramingStage {...p} /> : <PracticeStage {...p} state={state} />;
}

function FramingStage({ video, framing = null, needs = "hand", children, tele, overlay }: PlainProps) {
  const { t } = useTranslation();
  const debug = useSettings((s) => s.debug) || debugFromUrl();
  const ok = framing === "ok";
  return (
    <div className="relative self-start overflow-hidden rounded-2xl bg-brand-950">
      <Preview video={video} />
      <Silhouette needs={needs} ok={ok} />
      {overlay}
      <div aria-live="polite" className={cn("absolute left-3 top-3 rounded-full px-3 py-1 text-label",
        ok ? "bg-neutral-100 text-ink" : "bg-detect-bg text-detect-ink", framing === null && "hidden")}>
        {framing ? t(`practice.framing.${framing}`) : ""}
      </div>
      {children}
      {debug && tele && <DebugPanel t={tele} className="absolute bottom-2 right-2" />}
    </div>
  );
}

/** §5.4: el recuadro de la mano con el estado, qué está pasando y la letra que hay que hacer, todo dentro de la imagen. */
function PracticeStage({ video, state, item, itemKey, itemTestId, count, pulse, clock, quiet, box, seen, tele, stageRef, bar, canAdjust = true }: Pick<PlainProps, "video" | "tele"> & PracticeProps) {
  const { t } = useTranslation();
  const debug = useSettings((s) => s.debug) || debugFromUrl();
  /** la barra va en el recuadro, junto a la mano; si está tan arriba que el letrero la taparía, o no hay recuadro, va en el letrero */
  const barInBox = !!box && box.rect.y >= 48;
  const portrait = usePortrait(video);
  /** la letra va del lado contrario a la mano: con la izquierda en espejo, o la derecha sin él, el recuadro está a la izquierda (P-ML-08) */
  const right = useSettings((s) => (s.dominantHand === "left") === s.mirrorView) && !!box;
  const adjusting = !!box?.adjusting, asking = !!box?.ask && canAdjust && !adjusting, whole = useRef<HTMLDivElement>(null), opener = useRef<HTMLButtonElement>(null), was = useRef(false);
  useEffect(() => {
    if (adjusting) whole.current?.scrollIntoView({ block: "nearest" });              // la cámara y sus botones, a la vista a la vez
    else if (was.current) opener.current?.focus({ preventScroll: true });
    was.current = adjusting;
  }, [adjusting]);
  // la pregunta desaparece con el botón que tenía el foco: pasa al que queda
  const askId = useId(), fits = useRef(false);
  useEffect(() => { if (!asking && fits.current) { fits.current = false; opener.current?.focus({ preventScroll: true }); } }, [asking]);
  return (
    <div className="space-y-3">
      <div ref={whole} className="scroll-mb-4 scroll-mt-20 space-y-3">
        <div ref={stageRef} data-testid="camera-stage" data-state={adjusting ? "adjusting" : state?.kind} data-seen={seen ?? undefined} style={fit(portrait ? 3 / 4 : 16 / 9)} className="@container relative overflow-hidden rounded-2xl bg-brand-950">
          <Preview video={video} portrait={portrait} />
          {(state || adjusting) && <StateFrame kind={adjusting ? "ready" : state!.kind} box={box} bar={!adjusting && barInBox} />}
          {adjusting ? <BoxEditor box={box!} /> : (
            <>
              <div aria-live={quiet ? "off" : "polite"} className={cn("absolute", box ? "left-2 top-2 max-w-[calc(100%-1rem)] @md:left-3 @md:top-3 @md:max-w-[calc(100%-1.5rem)]" : FRAMED.top)}>{state && <StatePill state={state} box={!!box} bar={!barInBox} />}</div>
              {count ? <StageItem text={String(count)} testId="countdown" className="text-active-video" framed={!box} right={right} /> : item && <StageItem text={item} id={itemKey} testId={itemTestId} quiet={quiet} beside={!!box} framed={!box} right={right} above={pulse ? <Pulse {...pulse} /> : clock && <Clock key={clock.id} stop={clock.stop} />} />}
            </>
          )}
        </div>
        {adjusting && <BoxPanel box={box!} seen={seen ?? null} />}
      </div>
      {(bar || (box && canAdjust)) && (
        <div data-testid="session-bar" className={BAR}>
          {bar}
          {/* aquí y no sobre la cámara: en las pantallas chicas tapaba la esquina del recuadro */}
          {box && canAdjust && !adjusting && (
            <Button ref={opener} variant="ghost" className="px-3.5" onClick={box.open} data-testid="adjust-box"><Crop aria-hidden className="h-5 w-5" /> <span className="@max-md:sr-only">{t("practice.box.open")}</span></Button>
          )}
        </div>
      )}
      {/* fuera de la barra: así ella mide lo mismo antes y después de contestar */}
      {asking && (
        <div role="group" aria-labelledby={askId} className={BAR} data-testid="box-ask">
          <p id={askId} className="grow basis-48 px-1 font-semibold @max-md:basis-full">{t("practice.box.ask")}</p>
          <Button variant="outline" className="px-3.5" onClick={box!.open} data-testid="box-ask-adjust"><Crop aria-hidden className="h-5 w-5" /> {t("practice.box.open")}</Button>
          <Button variant="outline" className="px-3.5" onClick={() => { fits.current = true; box!.confirm(); }} data-testid="box-fits"><Check aria-hidden className="h-5 w-5" /> {t("practice.box.fits")}</Button>
        </div>
      )}
      {debug && tele && <DebugPanel t={tele} />}
    </div>
  );
}

/** la barra de debajo de la cámara */
export const BAR = "@container flex min-h-16 flex-wrap items-center gap-2 rounded-2xl border border-line bg-card p-2";
/** Alto máximo de la cámara, para que la barra quede a la vista; una vertical, menos, por las pestañas del celular. Se limita con el ancho: así la imagen no se recorta más. */
export const fit = (ratio: number) => ({ maxWidth: `calc(max(${ratio < 1 ? 52 : 58}dvh, 15rem) * ${ratio})`, marginInline: "auto" });
/** sin recuadro, el borde del estado rodea la cámara: el letrero y la palabra quedan por dentro de él */
const FRAMED = { top: "left-4 top-4 max-w-[calc(100%-2rem)] @md:left-6 @md:top-6 @md:max-w-[calc(100%-3rem)]", bottom: "bottom-4 left-4 max-w-[calc(100%-2rem)] @md:bottom-6 @md:left-6 @md:max-w-[calc(100%-3rem)]" };
/** tamaño del punto del pulso */
const BEAT = "clamp(2.5rem, 11cqw, 5rem)";
/** Letra o palabra que hay que hacer, abajo a la izquierda de la cámara, o a la derecha con `right`. También mide según la cámara: en una vertical, la letra llegaría al recuadro. */
export function StageItem({ text, id = text, testId = "target-letter", beside = false, framed = false, right = false, quiet, above, className }: { text: string; /** al cambiar, la letra entra de nuevo */ id?: string | number; testId?: string; className?: string; /** hay un recuadro al lado: una palabra larga se achica para no llegar a él */ beside?: boolean; /** el borde del estado rodea la cámara entera: la letra va por dentro de él */ framed?: boolean; right?: boolean; quiet?: boolean; /** el pulso: no cambia de sitio aunque debajo haya una palabra, más baja que una letra */ above?: ReactNode }) {
  const word = text.length > 1;
  return (
    <div className={cn("absolute flex flex-col justify-between gap-1.5 text-white @md:gap-2", right ? "items-end" : "items-start", framed ? FRAMED.bottom : cn("bottom-2 max-w-[calc(100%-1rem)] @md:bottom-3", right ? "right-2 @md:right-3" : "left-2 @md:left-3"))} style={above ? { minHeight: `calc(var(--text-target-cam) + ${BEAT} + .5rem)` } : undefined}>
      {above}
      <div className="max-w-full rounded-2xl bg-scrim px-1">
        <p data-testid={testId} key={id} data-item={id} aria-live={quiet ? "off" : "polite"} style={word && beside ? { fontSize: `min(var(--text-word-cam), ${(54 / text.length).toFixed(1)}cqw)` } : undefined} className={cn("animate-next", word ? "break-words px-3 py-1.5 text-word-cam" : "w-[1.1em] text-center text-target-cam", className)}>{text}</p>
      </div>
    </div>
  );
}
/** Crece en cada pulso y pasa de lleno a vacío: con "reducir movimiento", ese cambio de color es lo que marca el ritmo (H7). */
function Pulse({ beat, count }: { beat: number; count: number | null }) {
  return (
    <span aria-hidden key={beat} data-testid="beat" data-beat={beat} style={{ width: BEAT }} className={cn("beat flex aspect-square items-center justify-center rounded-full border-4 border-active-video text-[clamp(1.5rem,7cqw,3.25rem)]/none font-bold tabular-nums",
      beat % 2 === 0 ? "bg-active-video text-active-ink" : "bg-scrim text-active-video")}>{count}</span>
  );
}

/** Segundos que lleva la letra. Escribe en el DOM sin renderizar React, y un lector de pantalla no lo va leyendo. */
function Clock({ stop }: { stop: number | null }) {
  const el = useRef<HTMLSpanElement>(null), t0 = useRef(performance.now());
  useEffect(() => {
    const show = (s: number, d: number) => { if (el.current) el.current.textContent = `${s.toFixed(d)} s`; };
    if (stop !== null) { show(stop, 2); return; }
    const tick = () => show((performance.now() - t0.current) / 1000, 1), id = setInterval(tick, 100);
    tick(); return () => clearInterval(id);
  }, [stop]);
  return <span aria-hidden ref={el} data-testid="clock" className={cn("rounded-2xl bg-scrim px-3 py-1 text-state tabular-nums", stop === null ? "text-active-video" : "text-success-video")} />;
}

/** ¿La cámara entrega una imagen vertical? Se sabe al llegar el primer cuadro y cambia si el celular gira. */
function usePortrait(video: RefObject<HTMLVideoElement | null>) {
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const read = () => { if (v.videoWidth) setPortrait(v.videoHeight > v.videoWidth); };
    read(); v.addEventListener("loadedmetadata", read); v.addEventListener("resize", read);
    return () => { v.removeEventListener("loadedmetadata", read); v.removeEventListener("resize", read); };
  }, [video]);
  return portrait;
}
const Preview = ({ video, portrait = false }: { video: RefObject<HTMLVideoElement | null>; portrait?: boolean }) => {
  const mirror = useSettings((s) => s.mirrorView);
  return <video ref={video} className={cn("block w-full object-cover", portrait ? "aspect-3/4" : "aspect-video", mirror && "-scale-x-100")} playsInline muted aria-label="Camera preview" />;
};

/** Color, ícono y tipo de borde de cada estado: ninguno se distingue solo por el color. `dash`: trazo y hueco, en px */
const LOOK: Record<StageKind, { icon: LucideIcon; color: string; dash?: string; thick?: boolean }> = {
  nohand: { icon: SquareDashed, color: "text-idle-video", dash: "16 12" },
  framed: { icon: Hand, color: "text-idle-video" },
  ready: { icon: Hand, color: "text-active-video" },
  count: { icon: Hourglass, color: "text-active-video" },
  looking: { icon: Search, color: "text-detect-video" },
  holding: { icon: Timer, color: "text-detect-video" },
  success: { icon: Check, color: "text-success-video", thick: true },
  miss: { icon: RotateCcw, color: "text-retry-video", dash: "30 11 4 11" },
  paused: { icon: Pause, color: "text-paused-video", dash: "0.1 13" },
};
const KINDS = Object.keys(LOOK) as StageKind[];
const HAS_BAR = (k: StageKind) => k === "ready" || k === "holding";
const Bar = ({ className }: { className?: string }) => (
  <span aria-hidden data-testid="hold-bar" className={cn("block overflow-hidden rounded-full bg-scrim", className)}><span className="block h-full origin-left bg-current [transform:scaleX(var(--hold,0))]" /></span>
);

/** Borde doble, claro sobre oscuro, para que se lea sobre cualquier fondo; su orilla de fuera es el límite del recuadro. Una capa por estado: solo se cruza la opacidad. */
function StateFrame({ kind, box, bar }: { kind: StageKind; box?: HandBox | null; bar: boolean }) {
  const r = box?.rect;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className={cn("absolute inset-0 bg-brand-950/45 transition-opacity duration-(--dur-base) ease-out", kind === "paused" ? "opacity-100" : "opacity-0")} />
      <div data-testid="state-frame" className={cn("absolute", !r && "inset-0")} style={r && { left: r.x, top: r.y, width: r.w, height: r.h }}>
        {KINDS.map((k) => {
          const { color, dash, thick } = LOOK[k], w = thick ? 8 : 5, out = w + 5;
          return (
            <div key={k} className={cn("absolute transition-opacity duration-(--dur-base) ease-out", color, k === kind ? "opacity-100" : "opacity-0", k === kind && k === "success" && "success-pulse", !r && "[--pulse:.985]")} style={{ inset: out / 2 }}>
              <svg className="absolute inset-0 h-full w-full overflow-visible" fill="none">
                <rect width="100%" height="100%" rx="12" className="stroke-brand-950" strokeWidth={out} />
                <rect width="100%" height="100%" rx="12" stroke="currentColor" strokeWidth={w} strokeDasharray={dash} strokeLinecap={k === "paused" ? "round" : undefined} />
              </svg>
              {bar && HAS_BAR(k) && <Bar className="absolute inset-x-4 top-4 h-3" />}
              {k === "success" && <span className="absolute right-3 top-3 flex h-14 w-14 items-center justify-center rounded-full bg-scrim"><Check className="h-10 w-10" strokeWidth={3.5} /></span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StatePill({ state: s, box, bar }: { state: StageState; box: boolean; bar: boolean }) {
  const { t } = useTranslation();
  const { icon: Icon, color } = LOOK[s.kind];
  const word = s.kind === "miss" ? s.word : undefined;
  const text = s.kind === "nohand" ? (s.framing ? null : s.outside ? "outside" : box ? "nohand" : null) : s.kind === "miss" ? `${word ? "missWord" : "miss"}${s.next ? "" : "Stay"}` : s.kind === "ready" && s.again ? "again"
    : s.kind === "looking" ? (s.release ? (s.release === "number" ? "releaseNumber" : "release") : s.lower ? "lower" : s.signing ? "signing" : s.kind) : s.kind;
  const label = text ? t(`practice.stage.${text}`, { item: "item" in s ? s.item : "", n: word?.[0], total: word?.[1] }) : t(`practice.framing.${(s.kind === "nohand" && s.framing) || "hand"}`);
  // en una cámara angosta se ve una sola de las dos frases: en dos líneas, el letrero pisa el recuadro. Un lector de pantalla las lee las dos
  const parts = label.split(/(?<=[.:]) /), extra = s.kind === "miss" ? 1 : 0;
  return (
    <div data-testid="stage-state" className={cn("rounded-2xl bg-scrim px-3 py-1 text-state @md:px-4 @md:py-2", color)}>
      <p className="flex items-center gap-[.4em]"><Icon aria-hidden className="h-[1.1em] w-[1.1em] shrink-0" strokeWidth={2.5} />{parts.length < 2 ? label : <span>{parts.map((x, i) => <span key={i} className={i === extra ? "@max-md:sr-only" : "@max-md:inline-block @max-md:first-letter:uppercase"}>{i > 0 && " "}{x}</span>)}</span>}</p>
      {bar && HAS_BAR(s.kind) && <Bar className="mb-1 mt-2 h-3" />}
    </div>
  );
}

function Silhouette({ needs, ok }: { needs: "hand" | "full"; ok: boolean }) {
  const stroke = ok ? "rgba(255,255,255,.85)" : "rgba(253,240,213,.75)";
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid meet">
      {needs === "full" ? (
        <g fill="none" stroke={stroke} strokeWidth="0.8" strokeDasharray="2 2">
          <ellipse cx="80" cy="26" rx="10" ry="13" />
          <path d="M52 90 C54 62 64 50 80 48 C96 50 106 62 108 90" />
          <rect x="44" y="40" width="16" height="22" rx="4" />
          <rect x="100" y="40" width="16" height="22" rx="4" />
        </g>
      ) : (
        <g fill="none" stroke={stroke} strokeWidth="0.8" strokeDasharray="2 2"><rect x="58" y="14" width="44" height="58" rx="8" /></g>
      )}
    </svg>
  );
}

function DebugPanel({ t: x, className }: { t: Telemetry; className?: string }) {
  const { t } = useTranslation();
  const rows: [string, string][] = [
    [t("debug.fps"), x.fps.toFixed(1)], [t("debug.vision"), x.visionMs.toFixed(1)], [t("debug.model"), x.modelMs.toFixed(2)],
    [t("debug.decision"), x.decisionMs.toFixed(0)], [t("debug.isolated"), String(x.isolated)], [t("debug.threads"), String(x.threads)],
    [t("debug.backend"), x.backend], ["ladder", String(x.ladder)], ["dropped", String(x.dropped)],
    ...(x.faceRate !== undefined ? [["face rate", x.faceRate.toFixed(2)] as [string, string]] : []),
  ];
  return (
    <dl data-testid="debug-panel" className={cn("grid w-fit grid-cols-2 gap-x-3 rounded-lg bg-black/70 px-3 py-2 font-mono text-xs tabular-nums text-white", className)}>
      {rows.map(([k, v]) => (<div key={k} className="contents"><dt>{k}</dt><dd className="text-right">{v}</dd></div>))}
    </dl>
  );
}
