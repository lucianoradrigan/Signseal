import { type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { FramingIssue, Telemetry } from "@signseal/vision";
import { useSettings, debugFromUrl } from "@/store/settings";
import { cn } from "@/lib/utils";

/** Vista de la cámara: vídeo (espejado solo en pantalla si "Mirror view"), silueta de encuadre e indicador en vivo. */
export function CameraStage({ video, framing, needs, children, tele, overlay }: {
  video: RefObject<HTMLVideoElement | null>; framing: FramingIssue | null; needs: "hand" | "full"; children?: ReactNode;
  tele?: Telemetry | null; overlay?: ReactNode;
}) {
  const { t } = useTranslation();
  const mirror = useSettings((s) => s.mirrorView);
  const debug = useSettings((s) => s.debug) || debugFromUrl();
  const ok = framing === "ok";
  return (
    <div className="relative self-start overflow-hidden rounded-2xl bg-brand-950">
      <video ref={video} className={cn("block aspect-video w-full object-cover", mirror && "-scale-x-100")} playsInline muted
        aria-label="Camera preview" />
      <Silhouette needs={needs} ok={ok} />
      {overlay}
      <div aria-live="polite" className={cn("absolute left-3 top-3 rounded-full px-3 py-1 text-label",
        ok ? "bg-success-bg text-success-ink" : "bg-detect-bg text-detect-ink", framing === null && "hidden")}>
        {framing ? t(`practice.framing.${framing}`) : ""}
      </div>
      {children}
      {debug && tele && <DebugPanel t={tele} />}
    </div>
  );
}

function Silhouette({ needs, ok }: { needs: "hand" | "full"; ok: boolean }) {
  const stroke = ok ? "rgba(227,241,216,.85)" : "rgba(253,240,213,.75)";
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

export function DebugPanel({ t: x }: { t: Telemetry }) {
  const { t } = useTranslation();
  const rows: [string, string][] = [
    [t("debug.fps"), x.fps.toFixed(1)], [t("debug.vision"), x.visionMs.toFixed(1)], [t("debug.model"), x.modelMs.toFixed(2)],
    [t("debug.decision"), x.decisionMs.toFixed(0)], [t("debug.isolated"), String(x.isolated)], [t("debug.threads"), String(x.threads)],
    [t("debug.backend"), x.backend], ["ladder", String(x.ladder)], ["dropped", String(x.dropped)],
    ...(x.faceRate !== undefined ? [["face rate", x.faceRate.toFixed(2)] as [string, string]] : []),
  ];
  return (
    <dl data-testid="debug-panel" className="absolute bottom-2 right-2 grid grid-cols-2 gap-x-3 rounded-lg bg-black/70 px-3 py-2 font-mono text-xs tabular-nums text-white">
      {rows.map(([k, v]) => (<div key={k} className="contents"><dt>{k}</dt><dd className="text-right">{v}</dd></div>))}
    </dl>
  );
}
