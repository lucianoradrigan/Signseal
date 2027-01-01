/** "My progress": cuánto tarda la persona en cada letra, por práctica. Lo habitual es la mediana de sus últimos 5 aciertos. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LETTERS24 } from "@signseal/asl-core";
import { CHECKED_NUMBERS } from "@signseal/vision";
import { bestMark, standing, type Timing } from "@/lib/improvement";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";
import { GROUP, segment } from "./ui/button";
import { Card } from "./ui/card";

const MODES = [["letters", "Letters: accuracy"], ["speed", "Letters: speed"], ["spell", "Practice words"], ["numbers", "Practice numbers"]] as const;

export function LetterTimes({ history }: { history: Timing[] }) {
  const { t } = useTranslation(), hand = useSettings((s) => s.dominantHand), speedBest = useSettings((s) => s.speedBest);
  const [mode, setMode] = useState<(typeof MODES)[number][0]>("letters"), digits = mode === "speed" ? 2 : 1;
  const s = (ms: number) => `${(ms / 1000).toFixed(digits)} s`;
  const rows = (mode === "numbers" ? CHECKED_NUMBERS : LETTERS24).map((letter: string) => {
    const x = standing(history, { letter, mode, hand });
    return { letter, ...x, best_ms: bestMark(x.best_ms, mode === "speed" ? speedBest[letter] : undefined) };
  }).filter((x) => x.attempts > 0 || x.best_ms !== null);
  return (
    <Card className="space-y-3" data-testid="letter-times">
      <h2 className="text-heading">Letter and number times</h2>
      <div role="radiogroup" aria-label="Practice" className={cn(GROUP, "gap-1 max-sm:grid max-sm:grid-cols-2 sm:w-fit")}>
        {MODES.map(([m, label]) => <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={cn(segment(mode === m), "px-3")} data-testid={`times-${m}`}>{label}</button>)}
      </div>
      {rows.length === 0 ? <p className="text-muted">No times yet for your {hand} hand. They appear here after a session.</p> : (
        <div key={mode} className="animate-next space-y-3">
          <table className="w-full text-left tabular-nums" data-testid="times-table">
            <thead className="text-label"><tr><th className="py-1 pr-3">{mode === "numbers" ? "Number" : "Letter"}</th><th className="pr-3">Usual</th><th className="pr-3">Best</th><th>Right</th></tr></thead>
            <tbody>{rows.map((x) => (
              <tr key={x.letter} className="border-t border-line">
                <th className="py-2 pr-3 text-xl font-semibold">{x.letter}</th>
                <td className="pr-3">{x.usual_ms === null ? <span className="text-label text-muted">{t("practice.time.baseline")}</span> : s(x.usual_ms)}</td>
                <td className="whitespace-nowrap pr-3">{x.best_ms === null ? "—" : s(x.best_ms)}</td>
                <td className="whitespace-nowrap">{x.rate === null ? "—" : <>{Math.round(x.rate * 100)}% <span className="text-label text-muted">{x.hits}/{x.attempts}</span></>}</td>
              </tr>))}</tbody>
          </table>
          <p className="text-sm text-muted">For your {hand} hand. Usual is the middle of your last 5 right signs, and it needs at least 3. A missed {mode === "numbers" ? "number" : "letter"} has no time: it only lowers the percentage.{mode === "spell" && " A word's first letter and words with the metronome have no time either."}</p>
        </div>
      )}
    </Card>
  );
}
