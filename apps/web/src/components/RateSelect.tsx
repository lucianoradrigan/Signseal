import { SPELL_RATES } from "@/lib/clips";
import { cn } from "@/lib/utils";
import { GROUP, segment } from "./ui/button";

/** velocidad de deletreo del avatar (letras por segundo) */
export function RateSelect({ rate, onChange }: { rate: number; onChange: (r: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Spelling speed" className={cn(GROUP, "gap-1")} data-testid="spell-rate">
      {SPELL_RATES.map(({ r, label }) => (
        <button key={r} type="button" role="radio" aria-checked={rate === r} onClick={() => onChange(r)} data-testid={`rate-${r}`}
          className={cn(segment(rate === r), "px-3")}>
          {label} <span className="tabular-nums text-muted">{r}/s</span>
        </button>
      ))}
    </div>
  );
}
