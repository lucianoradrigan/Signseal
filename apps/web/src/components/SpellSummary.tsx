/** Resumen de una sesión de palabras: cómo salió cada una y qué letras conviene practicar. Va donde estaba el avatar. */
import { useTranslation } from "react-i18next";
import { LETTERS24 } from "@signseal/asl-core";
import type { SpellView } from "@/lib/speller";
import { Seal } from "./Seal";
import { MissedLetters } from "./SessionSummary";
import { SpellLetters } from "./SpellLetters";
import { Card } from "./ui/card";

export const complete = (words: SpellView["words"]) => words.filter((w) => w.letters.every((x) => x.ok));

export function SpellSummary({ words }: { words: SpellView["words"] }) {
  const { t } = useTranslation(), good = complete(words), all = words.flatMap((w) => w.letters);
  // una fila por letra, con el motivo de la última vez
  const missed = [...new Map(all.filter((x) => !x.ok).map((x) => [x.letter, x])).values()].map(({ letter, d }) => {
    const mine = all.filter((x) => x.letter === letter);
    return { letter, d: { ...d, other: d.parecida != null ? LETTERS24[d.parecida] : undefined }, note: mine.length > 1 ? t("practice.spelling.missedOf", { n: mine.filter((x) => !x.ok).length, total: mine.length }) : undefined };
  });
  return (
    <Card className="animate-panel space-y-5" data-testid="session-summary">
      <div className="flex items-center gap-4">
        <Seal pose={all.some((x) => x.ok) ? "celebrate" : "wait"} className="h-20 w-20" />
        <div>
          <h2 role="status" className="text-title tabular-nums" data-testid="session-score">{t("practice.spelling.score", { n: good.length, total: words.length })}</h2>
          <p className="tabular-nums text-muted">{t("practice.spelling.letters", { n: all.filter((x) => x.ok).length, total: all.length })}</p>
        </div>
      </div>
      <section className="space-y-2">
        <h3 className="text-heading">{t("practice.spelling.words")}</h3>
        <ul className="flex flex-wrap gap-x-6 gap-y-3" data-testid="session-words">{words.map((w, i) => <li key={i}><SpellLetters word={w.word} states={w.letters.map((x) => (x.ok ? "ok" : "missed"))} /></li>)}</ul>
      </section>
      {missed.length > 0 && <section className="space-y-2"><h3 className="text-heading">{t("practice.spelling.again")}</h3><MissedLetters rows={missed} /></section>}
    </Card>
  );
}
