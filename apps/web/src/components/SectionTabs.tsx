/** Pestañas de una sección (Spelling, Numbers): enlaces, con la página activa marcada. `split`: antes de cuál va la raya que separa mirar de practicar. */
import { Link, type LinkProps } from "@tanstack/react-router";
import { CHOSEN } from "@/components/ui/button";

export type Tab = readonly [to: NonNullable<LinkProps["to"]>, label: string];
export function SectionTabs({ name, tabs, split, testId }: { name: string; tabs: readonly Tab[]; split?: number; testId: string }) {
  return (
    <nav aria-label={name} className="flex flex-wrap items-center gap-2" data-testid={testId}>
      <span className="mr-1 text-heading text-brand-900 max-sm:sr-only">{name}</span>
      {tabs.map(([to, label], i) => (
        <span key={to} className="contents">
          {i === split && <span aria-hidden className="mx-1 h-6 w-px bg-line max-sm:hidden" />}
          <Link to={to} activeOptions={{ exact: true, includeSearch: false }} className="inline-flex min-h-12 items-center rounded-full border border-line px-4 font-medium max-sm:px-3.5 hover:bg-brand-100"
            inactiveProps={{ className: "bg-paper" }} activeProps={{ className: `border-transparent ${CHOSEN}`, "aria-current": "page" }}>{label}</Link>
        </span>
      ))}
    </nav>
  );
}
