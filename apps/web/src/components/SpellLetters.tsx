/** Una palabra letra por letra, en una sola fila: la que toca, las que salieron y las que no. Color, ícono y texto: nunca solo color. */
import { Check, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { LetterState } from "@/lib/speller";
import { cn } from "@/lib/utils";

export function SpellLetters({ word, states, current = -1, testId }: { word: string; /** vacío: ninguna resuelta */ states: LetterState[]; current?: number; testId?: string }) {
  const { t } = useTranslation(), n = word.length;
  return (
    <ol className={cn("flex", n > 8 ? "gap-0.5" : n > 5 ? "gap-1" : "gap-1.5")} aria-label={word} data-testid={testId}>
      {[...word].map((c, i) => {
        const s = states[i] ?? "open", now = i === current, Icon = s === "ok" ? Check : RotateCcw;
        return (
          <li key={i} data-state={s} aria-current={now ? "step" : undefined}
            className={cn("flex h-12 flex-col items-center justify-center rounded-lg font-semibold", n > 8 ? "w-5 text-lg/6" : n > 7 ? "w-6 text-lg/6" : n > 5 ? "w-7 text-xl/6" : "w-8 text-2xl/7 @md:w-10",
              s === "ok" ? "bg-success-bg text-success-ink" : s === "missed" ? "bg-retry-bg text-retry-ink" : now ? "bg-brand-900 text-paper" : "bg-brand-100 text-brand-950", now && "ring-2 ring-brand-900")}>
            {c}
            <span className="flex h-3.5 items-center">{s !== "open" && <Icon aria-hidden className="h-3.5 w-3.5" strokeWidth={3} />}</span>
            {s !== "open" && <span className="sr-only">{t(`practice.spelling.${s === "ok" ? "right" : "missed"}`)}</span>}
          </li>
        );
      })}
    </ol>
  );
}
