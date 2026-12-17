import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";
export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("rounded-2xl bg-card p-5 shadow-sm ring-1 ring-black/5", className)} {...p} />
);
export const Badge = ({ className, tone = "teal", ...p }: HTMLAttributes<HTMLSpanElement> & { tone?: "teal" | "amber" | "rose" | "moss" }) => (
  <span className={cn("inline-flex items-center rounded-full px-3 py-1 text-sm font-medium",
    { teal: "bg-teal-100 text-teal-950", amber: "bg-amber-100 text-[#7a3a06]", rose: "bg-rose-100 text-rose-700", moss: "bg-moss-100 text-moss-700" }[tone], className)} {...p} />
);
export function Progress({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}
      className="h-3 w-full overflow-hidden rounded-full bg-teal-100">
      <div className="h-full bg-teal-700 transition-[width]" style={{ width: `${v * 100}%` }} />
    </div>
  );
}
export function Notice({ tone = "teal", role = "status", className, ...p }: HTMLAttributes<HTMLDivElement> & { tone?: "teal" | "amber" | "rose" }) {
  return <div role={role} className={cn("rounded-xl px-4 py-3",
    { teal: "bg-teal-100 text-teal-950", amber: "bg-amber-100 text-[#5c2c05]", rose: "bg-rose-100 text-rose-700" }[tone], className)} {...p} />;
}
export function Switch({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id: string }) {
  return (
    <button id={id} role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn("relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors min-h-8",
        checked ? "bg-teal-700" : "bg-[#9aa5a4]")}>
      <span className={cn("inline-block h-6 w-6 rounded-full bg-white shadow transition-transform", checked ? "translate-x-7" : "translate-x-1")} />
    </button>
  );
}
