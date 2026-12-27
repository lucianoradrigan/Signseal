/** Inicio: qué se puede usar hoy, qué está en curso y qué viene (D-PN-15). Todo sale de `lib/roadmap.ts`. */
import { Link } from "@tanstack/react-router";
import { ChevronRight, CircleCheck, Hammer, type LucideIcon, Map } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { useNumbersHere } from "@/lib/numbersHere";
import { type Available, ROADMAP, type RoadmapItem, visible } from "@/lib/roadmap";
import { cn } from "@/lib/utils";

export function RoadmapColumns({ nc, phone }: { nc: boolean; phone: boolean }) {
  const here = useNumbersHere(), items = visible(ROADMAP, nc), of = (s: RoadmapItem["state"]) => items.filter((x) => x.state === s);
  return (
    <section aria-labelledby="roadmap" className="space-y-4" data-testid="roadmap">
      <h2 id="roadmap" className="text-title">What works today, and what comes next</h2>
      {/* lo disponible ocupa más: es lo único que se puede abrir */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <Column state="available" icon={CircleCheck} title="Available now" tone="bg-brand-900 text-paper" className="border-brand-700 md:max-lg:col-span-2">
          <ul className="-mx-3 grid gap-x-2 sm:grid-cols-2">
            {items.filter((x): x is Available => x.state === "available").map((x) => <li key={x.id}><Open x={x} off={phone && x.laptop ? "Needs a laptop." : x.videos && !here ? "Not in this version." : undefined} /></li>)}
          </ul>
        </Column>
        <Column state="in_progress" icon={Hammer} title="In progress" tone="bg-hl-100 text-hl-ink"><Pending items={of("in_progress")} /></Column>
        <Column state="planned" icon={Map} title="Planned" tone="bg-neutral-100 text-muted"><Pending items={of("planned")} /></Column>
      </div>
    </section>
  );
}

function Column({ state, icon: Icon, title, tone, className, children }: { state: string; icon: LucideIcon; title: string; tone: string; className?: string; children: ReactNode }) {
  return (
    <Card className={cn("space-y-3", className)} data-testid={`roadmap-${state}`}>
      <h3 className={cn("inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-heading", tone)}><Icon aria-hidden className="h-5 w-5" /> {title}</h3>
      {children}
    </Card>
  );
}

/** toda la fila se puede tocar. El nombre accesible es todo lo que se lee, nombre y frase (WCAG 2.5.3) */
function Open({ x, off }: { x: Available; /** por qué no se puede abrir aquí */ off?: string }) {
  if (off) return <div className="px-3 py-2"><p className="font-semibold">{x.name}</p><p className="text-sm text-muted">{x.text} <strong>{off}</strong></p></div>;
  return (
    <Link to={x.to} className="group flex h-full min-h-12 items-start gap-2 rounded-xl px-3 py-2 hover:bg-brand-100">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-brand-900 underline decoration-brand-200 underline-offset-4 group-hover:decoration-brand-700">{x.name}</span>
        <span className="block text-sm text-muted">{x.text}</span>
      </span>
      <ChevronRight aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" />
    </Link>
  );
}

const Pending = ({ items }: { items: RoadmapItem[] }) => (
  <ul className="space-y-3">
    {items.map((x) => <li key={x.id}><p className="font-semibold">{x.name}</p><p className="text-sm text-muted">{x.text}</p></li>)}
  </ul>
);
