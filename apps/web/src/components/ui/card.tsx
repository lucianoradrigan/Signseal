import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** `teal`, `amber`, `rose` y `moss` son los nombres de I1; `coral` es "inténtalo otra vez" o "ojo con esto". `rose` queda para errores */
const TONE = { teal: "bg-active-bg text-active-ink", amber: "bg-hl-100 text-hl-ink", coral: "bg-retry-bg text-retry-ink", rose: "bg-bad-100 text-bad-700", moss: "bg-success-bg text-success-ink" };
export type Tone = keyof typeof TONE;

export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("rounded-2xl border border-line bg-card p-5 shadow-card", className)} {...p} />
);
/** radio de 1rem: en una línea es una píldora completa; si el texto ocupa varias, un óvalo lo rozaría */
export const Badge = ({ className, tone = "teal", ...p }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) => (
  <span className={cn("inline-flex items-center rounded-2xl px-3 py-1 text-label", TONE[tone], className)} {...p} />
);
export function Progress({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}
      className="h-3 w-full overflow-hidden rounded-full bg-brand-100">
      <div className="h-full origin-left bg-brand-700 transition-[transform] duration-(--dur-base) ease-out" style={{ transform: `scaleX(${v})` }} />
    </div>
  );
}
export function Notice({ tone = "teal", role = "status", className, ...p }: HTMLAttributes<HTMLDivElement> & { tone?: Tone }) {
  return <div role={role} className={cn("rounded-2xl px-4 py-3", TONE[tone], className)} {...p} />;
}
export function Switch({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id: string }) {
  return (
    <button id={id} role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn("relative inline-flex h-8 min-h-8 w-14 shrink-0 items-center rounded-full", checked ? "bg-brand-700" : "bg-field")}>
      <span className={cn("inline-block h-6 w-6 rounded-full bg-white transition-[transform] duration-(--dur-fast) ease-out", checked ? "[transform:translateX(1.75rem)]" : "[transform:translateX(.25rem)]")} />
    </button>
  );
}
