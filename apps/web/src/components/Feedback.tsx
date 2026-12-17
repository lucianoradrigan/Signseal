import { CheckCircle2, CircleDashed, HelpCircle, RefreshCw, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Decision } from "@/machines/practice";
import { cn } from "@/lib/utils";

/** Mensaje de devolución (nunca un número de confianza). */
export function Feedback({ d, otherLabel, hint }: { d: Decision; otherLabel?: string; hint?: string | null }) {
  const { t } = useTranslation();
  const tone = { correcto: "bg-moss-100 text-moss-700", casi: "bg-teal-100 text-teal-950", se_parecio_a_otra: "bg-amber-100 text-[#5c2c05]",
    necesita_ajuste: "bg-amber-100 text-[#5c2c05]", sin_evidencia: "bg-[#ecebe8] text-ink" }[d.resultado];
  const Icon = { correcto: CheckCircle2, casi: Sparkles, se_parecio_a_otra: HelpCircle, necesita_ajuste: RefreshCw, sin_evidencia: CircleDashed }[d.resultado];
  const motivo = d.motivo ? t(`practice.motivo.${d.motivo}`, { defaultValue: "" }) : "";
  return (
    <div role="status" aria-live="assertive" data-testid="feedback" data-result={d.resultado} className={cn("flex items-start gap-3 rounded-2xl px-5 py-4", tone)}>
      <Icon aria-hidden className="mt-0.5 h-7 w-7 shrink-0" />
      <div className="space-y-1">
        <p className="text-xl font-semibold">{t(`practice.result.${d.resultado}`, { other: otherLabel ?? "" })}</p>
        {motivo && <p>{motivo}</p>}
        {hint && <p>{hint}</p>}
      </div>
    </div>
  );
}
