import { Check, Crop, Hand, type LucideIcon, Pause, RotateCcw, Search, SquareDashed, Timer } from "lucide-react";
import { type ReactNode, type Ref, type RefObject, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { FramingIssue, Telemetry } from "@signseal/vision";
import type { HandSeen, StageKind, StageState } from "@/lib/stage";
import type { HandBox } from "@/lib/useHandBox";
import { useSettings, debugFromUrl } from "@/store/settings";
import { cn } from "@/lib/utils";
import { BoxEditor, BoxPanel } from "./HandBox";

interface PlainProps { video: RefObject<HTMLVideoElement | null>; framing?: FramingIssue | null; needs?: "hand" | "full"; children?: ReactNode; tele?: Telemetry | null; overlay?: ReactNode }
interface PracticeProps {
  /** qué está pasando; null: la cámara todavía no arranca */
  state: StageState | null;
  /** lo que hay que hacer, en grande */
  item?: string | null;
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
function PracticeStage({ video, state, item, box, seen, tele, stageRef, canAdjust = true }: Pick<PlainProps, "video" | "tele"> & PracticeProps) {
  const { t } = useTranslation();
  const debug = useSettings((s) => s.debug) || debugFromUrl();
  /** la barra va en el recuadro, junto a la mano; si está tan arriba que el letrero la taparía, o no hay recuadro, va en el letrero */
  const barInBox = !!box && box.rect.y >= 48;
  const adjusting = !!box?.adjusting, whole = useRef<HTMLDivElement>(null), opener = useRef<HTMLButtonElement>(null), was = useRef(false);
  useEffect(() => {
    if (adjusting) whole.current?.scrollIntoView({ block: "nearest" });              // la cámara y sus botones, a la vista a la vez
    else if (was.current) opener.current?.focus({ preventScroll: true });
    was.current = adjusting;
  }, [adjusting]);
  return (
    <div ref={whole} className="scroll-mb-4 scroll-mt-20 space-y-3 self-start">
      <div ref={stageRef} data-testid="camera-stage" data-state={adjusting ? "adjusting" : state?.kind} className="@container relative overflow-hidden rounded-2xl bg-brand-950">
        <Preview video={video} />
        {(state || adjusting) && <StateFrame kind={adjusting ? "ready" : state!.kind} box={box} bar={!adjusting && barInBox} />}
        {adjusting ? <BoxEditor box={box!} /> : (
          <>
            <div aria-live="polite" className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)]">{state && <StatePill state={state} box={!!box} bar={!barInBox} />}</div>
            {item && (
              <div className="absolute bottom-3 left-3 rounded-2xl bg-scrim px-1 text-white">
                <p data-testid="target-letter" key={item} aria-live="polite" className="animate-next w-[1.1em] text-center text-target">{item}</p>
              </div>
            )}
            {box && canAdjust && (
              <button ref={opener} type="button" onClick={box.open} data-testid="adjust-box"
                className="absolute bottom-3 right-3 inline-flex min-h-12 items-center gap-2 rounded-xl bg-scrim px-3.5 font-medium text-white ring-1 ring-inset ring-white/60 hover:bg-brand-950 focus-visible:shadow-[0_0_0_8px_var(--color-brand-950)] focus-visible:outline-white">
                <Crop aria-hidden className="h-5 w-5" /> <span className="@max-md:sr-only">{t("practice.box.open")}</span>
              </button>
            )}
          </>
        )}
      </div>
      {adjusting && <BoxPanel box={box!} seen={seen ?? null} />}
      {debug && tele && <DebugPanel t={tele} />}
    </div>
  );
}

const Preview = ({ video }: { video: RefObject<HTMLVideoElement | null> }) => {
  const mirror = useSettings((s) => s.mirrorView);
  return <video ref={video} className={cn("block aspect-video w-full object-cover", mirror && "-scale-x-100")} playsInline muted aria-label="Camera preview" />;
};

/** Color, ícono y tipo de borde de cada estado: ninguno se distingue solo por el color. `dash`: trazo y hueco, en px */
const LOOK: Record<StageKind, { icon: LucideIcon; color: string; dash?: string; thick?: boolean }> = {
  nohand: { icon: SquareDashed, color: "text-idle-video", dash: "16 12" },
  framed: { icon: Hand, color: "text-idle-video" },
  ready: { icon: Hand, color: "text-active-video" },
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
            <div key={k} className={cn("absolute transition-opacity duration-(--dur-base) ease-out", color, k === kind ? "opacity-100" : "opacity-0")} style={{ inset: out / 2 }}>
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
  const text = s.kind === "nohand" ? (s.outside ? "outside" : box ? "nohand" : null) : s.kind === "miss" && !s.next ? "missStay" : s.kind;
  return (
    <div data-testid="stage-state" className={cn("rounded-2xl bg-scrim px-4 py-2 text-state", color)}>
      <p className="flex items-center gap-[.4em]"><Icon aria-hidden className="h-[1.1em] w-[1.1em] shrink-0" strokeWidth={2.5} />{text ? t(`practice.stage.${text}`, { item: "item" in s ? s.item : "" }) : t("practice.framing.hand")}</p>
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
