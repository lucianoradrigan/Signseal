import { Link } from "@tanstack/react-router";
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
      <span className="mr-1 font-display text-lg font-semibold text-teal-900">Spelling</span>
      {SPELLING_TABS.map(([to, label], i) => (
        <span key={to} className="contents">
          {i === 2 && <span aria-hidden className="mx-1 h-6 w-px bg-black/15" />}
          <Link to={to} activeOptions={{ exact: true }} className="inline-flex min-h-12 items-center rounded-full border border-teal-900/20 px-4 font-medium hover:bg-teal-100"
            activeProps={{ className: "bg-teal-900 text-paper hover:bg-teal-900", "aria-current": "page" }}>{label}</Link>
        </span>
      ))}
    </nav>
  );
}
