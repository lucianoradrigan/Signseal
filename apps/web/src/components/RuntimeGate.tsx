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
        <p>{state.total > 1 ? t("practice.downloading", { done: `${MB(state.done)} MB`, total: `${MB(state.total)} MB` }) : t("practice.loading")}</p>
        <Progress value={state.total ? state.done / state.total : 0} label={t("practice.loading")} />
      </div>
    );
  }
  if (state.status === "error") {
    const msg = state.kind === "camera-denied" ? t("practice.cameraDenied") : state.kind === "camera-missing" ? t("practice.cameraMissing")
      : state.kind === "camera-busy" ? t("practice.cameraMissing") : t("common.error");
    return (
      <Notice role="alert" tone="rose" className="space-y-3">
        <p>{msg}</p>
        <Button variant="outline" onClick={retry}>{t("practice.retry")}</Button>
      </Notice>
    );
  }
  return null;
}
