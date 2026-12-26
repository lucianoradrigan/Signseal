import { SPELL_RATES } from "@/lib/clips";
import { cn } from "@/lib/utils";
import { GROUP, segment } from "./ui/button";

/** velocidad de deletreo del avatar (letras por segundo) */
export function RateSelect({ rate, onChange }: { rate: number; onChange: (r: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Spelling speed" className={cn(GROUP, "gap-1 max-sm:w-full max-sm:flex-nowrap")} data-testid="spell-rate">
      {SPELL_RATES.map(({ r, label }) => (
        <button key={r} type="button" role="radio" aria-checked={rate === r} onClick={() => onChange(r)} data-testid={`rate-${r}`}
          className={cn(segment(rate === r), "px-3 max-sm:min-w-0 max-sm:flex-1 max-sm:px-0")}>
          {label} <span className="whitespace-nowrap tabular-nums text-muted max-sm:block">{r}/s</span>
        </button>
      ))}
    </div>
  );
}
