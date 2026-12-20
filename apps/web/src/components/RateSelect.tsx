import { SPELL_RATES } from "@/lib/clips";
import { cn } from "@/lib/utils";

/** velocidad de deletreo del avatar (letras por segundo) */
export function RateSelect({ rate, onChange }: { rate: number; onChange: (r: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Spelling speed" className="flex flex-wrap items-center gap-1 rounded-xl bg-white p-1 ring-1 ring-line" data-testid="spell-rate">
      {SPELL_RATES.map(({ r, label }) => (
        <button key={r} type="button" role="radio" aria-checked={rate === r} onClick={() => onChange(r)} data-testid={`rate-${r}`}
          className={cn("min-h-11 rounded-lg px-3 text-sm font-medium", rate === r ? "bg-brand-900 text-white" : "text-brand-900 hover:bg-brand-100")}>
          {label} <span className={cn("text-xs", rate === r ? "text-white/80" : "text-muted")}>{r}/s</span>
        </button>
      ))}
    </div>
  );
}
