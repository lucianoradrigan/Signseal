import { CheckCircle2, CircleDashed, HelpCircle, RefreshCw, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Decision } from "@/machines/practice";
import { cn } from "@/lib/utils";

/**
 * Mensaje de devolución (I2.3, tabla de resultados). Nunca un número de confianza. En sin_evidencia el motivo concreto
 * sustituye al mensaje general, y con `cause` (la imagen no dejó juzgar la seña) no se habla de la seña; en se_parecio_a_otra la otra seña/letra es un enlace (`otherLink`).
 */
export function Feedback({ d, otherLabel, otherLink, hint, children }: { d: Decision; otherLabel?: string; otherLink?: ReactNode; hint?: string | null; children?: ReactNode }) {
  const { t } = useTranslation();
  const tone = { correcto: "bg-success-bg text-success-ink", casi: "bg-active-bg text-active-ink", se_parecio_a_otra: "bg-retry-bg text-retry-ink",
    necesita_ajuste: "bg-retry-bg text-retry-ink", sin_evidencia: "bg-neutral-100 text-ink" }[d.cause ? "sin_evidencia" : d.resultado];
  const Icon = { correcto: CheckCircle2, casi: Sparkles, se_parecio_a_otra: HelpCircle, necesita_ajuste: RefreshCw, sin_evidencia: CircleDashed }[d.cause ? "sin_evidencia" : d.resultado];
  const motivo = d.resultado === "sin_evidencia" && d.motivo ? t(`practice.motivo.${d.motivo}`, { defaultValue: "" }) : "";
  const title = d.cause ? t(`practice.cause.${d.cause}`) : motivo || t(`practice.result.${d.resultado}`, { other: otherLabel ?? "another sign" });
  return (
    <div role="status" aria-live="assertive" data-testid="feedback" data-result={d.resultado} data-cause={d.cause ?? undefined} className={cn("flex items-start gap-3 rounded-2xl px-5 py-4", tone)}>
      <Icon aria-hidden className="mt-0.5 h-7 w-7 shrink-0" />
      <div className="space-y-2">
        <p className="text-heading">{title}</p>
        {d.cause ? <p>{t("practice.cause.note")}</p> : hint && <p>{hint}</p>}
        {!d.cause && d.resultado === "se_parecio_a_otra" && otherLink}
        {children}
      </div>
    </div>
  );
}
