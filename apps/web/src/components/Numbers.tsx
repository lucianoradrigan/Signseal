/** Lo común a las pantallas de Numbers (D-PN-19): pestañas, título, qué números hay en esta máquina y el aviso si no hay ninguno. */
import { Link } from "@tanstack/react-router";
import { type ReactNode, useMemo } from "react";
import { Seal } from "@/components/Seal";
import { SectionTabs } from "@/components/SectionTabs";
import { Card } from "@/components/ui/card";
import { useLifeprint } from "@/lib/lifeprint";
import { asRanges, figure, NUMBERS, type NumberSign, numberSigns } from "@/lib/numbers";
import { cn } from "@/lib/utils";

export const NUMBER_TABS = [["/numbers", "Learn"], ["/numbers/count", "Count"], ["/numbers/guess", "Guess"], ["/numbers/practice", "Practice"]] as const;
/** la raya separa mirar de practicar con la cámara, como en Spelling */
export const NumberTabs = () => <SectionTabs name="Numbers" tabs={NUMBER_TABS} split={3} testId="number-tabs" />;

/** `children` recibe los números con seña; si no hay ninguno, en su lugar se dice, sin avatar */
export function NumbersPage({ title, intro, children }: { title: string; intro: string; children: (signs: Map<number, NumberSign>) => ReactNode }) {
  const { data } = useLifeprint(), signs = useMemo(() => data && numberSigns(data), [data]);
  return (
    <div className="space-y-6">
      <NumberTabs />
      <div className="space-y-1"><h1 className="text-title">{title}</h1><p className="max-w-2xl text-muted">{intro}</p></div>
      {!signs ? <p aria-live="polite">Loading the numbers…</p> : signs.size ? children(signs) : (
        <Card className="flex flex-wrap items-center gap-5" data-testid="numbers-missing">
          <Seal pose="wait" className="h-20 w-20" />
          <div className="max-w-xl flex-1 basis-60 space-y-2">
            <h2 className="text-heading">The number signs are not in this version</h2>
            <p>None of the numbers (0 to 100, 1,000 and 1,000,000) can be shown here. Their signs come from reference videos that stay on the computer where they were prepared.</p>
            <p><Link to="/spelling" className="underline underline-offset-2">Learn the alphabet</Link> in the meantime.</p>
          </div>
        </Card>
      )}
    </div>
  );
}

/** la cifra en grande y su nombre debajo */
export const BigNumber = ({ value, word, className }: { value: number; word: string; className?: string }) => (
  <span className={cn("block", className)}><span className="block text-6xl font-bold leading-none tabular-nums text-brand-900 sm:text-7xl" data-testid="number-figure">{figure(value)}</span>{" "}
    <span className="mt-2 block text-xl font-medium text-muted" data-testid="number-word">{word}</span></span>
);

/** qué números faltan, si falta alguno */
export function Missing({ signs, of = NUMBERS.map((x) => x.value) }: { signs: ReadonlyMap<number, NumberSign>; of?: readonly number[] }) {
  const gone = of.filter((v) => !signs.has(v));
  return gone.length > 0 && <p className="text-sm" data-testid="numbers-gone"><strong>No sign yet:</strong> {asRanges(gone)}.</p>;
}
