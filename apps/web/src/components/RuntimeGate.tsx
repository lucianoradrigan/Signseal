import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { RuntimeState } from "@/lib/useRuntime";
import { Button } from "./ui/button";
import { Notice, Progress } from "./ui/card";
import { MB } from "@/lib/utils";

/** Estados de carga y error del runtime (descarga verificada, cámara). */
export function RuntimeGate({ state, retry }: { state: RuntimeState; retry: () => void }) {
  const { t } = useTranslation();
  if (state.status === "loading") {
    return (
      <div className="space-y-2" aria-live="polite">
        <p className="tabular-nums">{state.total > 1 ? t("practice.downloading", { done: `${MB(state.done)} MB`, total: `${MB(state.total)} MB` }) : t("practice.loading")}</p>
        {state.total > 1 && <p className="text-sm text-muted">Downloaded once, then kept on this device for offline use.</p>}
        <Progress value={state.total ? state.done / state.total : 0} label={t("practice.loading")} />
      </div>
    );
  }
  if (state.status === "error") {
    const msg = state.kind === "camera-denied" ? t("practice.cameraDenied") : state.kind === "camera-missing" ? t("practice.cameraMissing")
      : state.kind === "camera-lost" ? t("practice.cameraLost")
      : state.kind === "camera-busy" ? "The camera is in use by another app or tab. Close it there and try again."
        : state.kind === "integrity" ? "A downloaded model file didn't match its checksum, so it was not used. Clear the downloaded models in Settings and try again."
          : !navigator.onLine ? "You seem to be offline and the models aren't downloaded yet. Connect once to download them."
            : "The on-device models couldn't load. Check that this browser supports WebAssembly (see Status) and try again.";
    return (
      <Notice role="alert" tone="rose" className="space-y-3">
        <p>{msg}</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={retry}>{t("practice.retry")}</Button>
          <Link to="/status" className="inline-flex min-h-12 items-center underline underline-offset-2">Check browser support</Link>
        </div>
        <details className="text-sm text-muted"><summary>Technical details</summary><code className="break-all">{state.message}</code></details>
      </Notice>
    );
  }
  return null;
}
