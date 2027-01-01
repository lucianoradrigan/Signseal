/** Pestañas de una sección (Spelling, Numbers): enlaces, con la página activa marcada. `split`: antes de cuál va la raya que separa mirar de practicar. */
import { Link, type LinkProps, useLocation } from "@tanstack/react-router";
import { CHOSEN } from "@/components/ui/button";

/** `also`: otra página que es parte de la misma pestaña */
export type Tab = readonly [to: NonNullable<LinkProps["to"]>, label: string, also?: string];
const ON = `border-transparent ${CHOSEN}`;
export function SectionTabs({ name, tabs, split, testId }: { name: string; tabs: readonly Tab[]; split?: number; testId: string }) {
  const here = useLocation({ select: (l) => l.pathname });
  return (
    <nav aria-label={name} className="flex flex-wrap items-center gap-2" data-testid={testId}>
      <span className="mr-1 text-heading text-brand-900 max-sm:sr-only">{name}</span>
      {tabs.map(([to, label, also], i) => (
        <span key={to} className="contents">
          {i === split && <span aria-hidden className="mx-1 h-6 w-px bg-line max-sm:hidden" />}
          <Link to={to} activeOptions={{ exact: true, includeSearch: false }} className="inline-flex min-h-12 items-center rounded-full border border-line px-4 font-medium max-sm:px-3.5 hover:bg-brand-100"
            inactiveProps={also === here ? { className: ON, "aria-current": "page" } : { className: "bg-paper" }} activeProps={{ className: ON, "aria-current": "page" }}>{label}</Link>
        </span>
      ))}
    </nav>
  );
}
