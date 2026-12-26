import { Link } from "@tanstack/react-router";
import { CHOSEN } from "@/components/ui/button";
import { useEmbedded } from "@/lib/embed";

/** pestañas de la sección Spelling: mirar (alfabeto, palabras) y practicar con la cámara (letras, velocidad, palabras) */
export const SPELLING_TABS = [
  ["/spelling", "Alphabet"], ["/spelling/words", "Words"],
  ["/practice/letters", "Practice letters"], ["/practice/speed", "Letter speed"], ["/practice/spell", "Practice words"],
] as const;

export function PracticeTabs() {
  const embedded = useEmbedded();
  if (embedded) return null;
  return (
    <nav aria-label="Spelling" className="flex flex-wrap items-center gap-2" data-testid="spelling-tabs">
      <span className="mr-1 text-heading text-brand-900 max-sm:sr-only">Spelling</span>
      {SPELLING_TABS.map(([to, label], i) => (
        <span key={to} className="contents">
          {i === 2 && <span aria-hidden className="mx-1 h-6 w-px bg-line max-sm:hidden" />}
          <Link to={to} activeOptions={{ exact: true, includeSearch: false }} className="inline-flex min-h-12 items-center rounded-full border border-line px-4 font-medium max-sm:px-3.5 hover:bg-brand-100"
            inactiveProps={{ className: "bg-paper" }} activeProps={{ className: `border-transparent ${CHOSEN}`, "aria-current": "page" }}>{label}</Link>
        </span>
      ))}
    </nav>
  );
}
