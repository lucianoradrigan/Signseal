/** Numbers → Guess: el avatar hace un número y la persona elige entre cuatro. Diez preguntas y un resumen. No usa la cámara; los aciertos quedan en "My progress". */
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NumbersPage } from "@/components/Numbers";
import { Seal } from "@/components/Seal";
import { SignPlayer } from "@/components/SignPlayer";
import { Button, GROUP, segment } from "@/components/ui/button";
import { Card, Notice, Progress } from "@/components/ui/card";
import { reducedMotion } from "@/lib/device";
import { askable, figure, HOLD, LEVELS, type NumberSign, OPTIONS, type Question, round, useNumberClips } from "@/lib/numbers";
import { recordProgress } from "@/lib/progress";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";

export default function NumbersGuess() {
  return <NumbersPage title="Guess the number" intro="Watch the sign and choose the number. Your camera stays off.">{(signs) => <Guess signs={signs} />}</NumbersPage>;
}
/** el foco va a lo que acaba de aparecer: la pregunta, el botón de seguir o el resumen */
const useFocus = <E extends HTMLElement>(on: unknown) => { const e = useRef<E>(null); useEffect(() => { if (on !== undefined && on !== null) e.current?.focus({ preventScroll: true }); }, [on]); return e; };

function Guess({ signs }: { signs: Map<number, NumberSign> }) {
  const [level, setLevel] = useState<string>(LEVELS[0].id), [game, setGame] = useState<Question[]>(), [chosen, setChosen] = useState<number[]>([]), [i, setI] = useState(0);
  const pool = askable(signs, LEVELS.find((l) => l.id === level)!.max);
  const start = () => { setChosen([]); setI(0); setGame(round(pool)); };
  if (!game) return (
    <Card className="max-w-xl space-y-5" data-testid="guess-start">
      <div className="space-y-2"><p id="guess-level" className="text-heading">Which numbers?</p>
        <div role="radiogroup" aria-labelledby="guess-level" className={cn(GROUP, "grid gap-1 sm:grid-cols-3")}>
          {LEVELS.map((l) => <button key={l.id} type="button" role="radio" aria-checked={l.id === level} onClick={() => setLevel(l.id)} data-testid={`level-${l.id}`} className={segment(l.id === level)}>{l.name}</button>)}
        </div></div>
      {pool.length < OPTIONS ? <Notice tone="amber" data-testid="guess-few">There aren&apos;t enough numbers here to play. Choose more numbers.</Notice>
        : <Button size="lg" onClick={start} data-testid="guess-play">Start</Button>}
    </Card>
  );
  if (i >= game.length) return <Summary game={game} chosen={chosen} onAgain={start} onChange={() => setGame(undefined)} />;
  const q = game[i];
  return <Ask key={i} q={q} sign={signs.get(q.answer)!} i={i} total={game.length} chosen={chosen[i]} onNext={() => setI(i + 1)}
    onChoose={(v) => { setChosen([...chosen, v]); void recordProgress("number", String(q.answer), figure(q.answer), v === q.answer ? "correcto" : "incorrecto"); }} />;
}

function Ask({ q, sign, i, total, chosen, onChoose, onNext }: { q: Question; sign: NumberSign; i: number; total: number; chosen?: number; onChoose: (v: number) => void; onNext: () => void }) {
  const mirrored = useSettings((s) => s.dominantHand) === "left", clips = useNumberClips([sign], "a number"), done = chosen !== undefined, right = chosen === q.answer;
  const title = useFocus<HTMLHeadingElement>(i), next = useFocus<HTMLButtonElement>(chosen);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <Card className="space-y-4 self-start max-sm:p-4" data-testid="guess-question">
        <div className="space-y-2"><p className="text-sm tabular-nums text-muted" data-testid="guess-step">Question {i + 1} of {total}</p><Progress value={(i + (done ? 1 : 0)) / total} label="Questions answered" /></div>
        <h2 ref={title} tabIndex={-1} className="text-heading">Which number is this?</h2>
        <div><ul className="grid grid-cols-2 gap-2" aria-label="Answers">
          {q.options.map((v) => {
            const good = done && v === q.answer, bad = done && v === chosen && !right;
            return (
              <li key={v}><button type="button" aria-disabled={done || undefined} onClick={(e) => { if (!done && e.detail < 2) onChoose(v); /* el segundo clic de un doble clic en "Start" no responde */ }} data-option={v} data-result={good ? "right" : bad ? "wrong" : undefined}
                className={cn("flex min-h-16 w-full items-center justify-center gap-2 rounded-xl px-2 font-semibold tabular-nums ring-1", v > 9999 ? "text-xl" : "text-3xl",
                  good ? "bg-success-bg text-success-ink ring-2 ring-success-line" : bad ? "bg-retry-bg text-retry-ink ring-2 ring-retry-line" : done ? "bg-paper text-muted ring-line" : "bg-white text-teal-900 ring-line hover:bg-teal-100")}>
                {good && <Check aria-hidden className="h-6 w-6 shrink-0" />}{bad && <X aria-hidden className="h-6 w-6 shrink-0" />}{figure(v)}{good && <span className="sr-only">, the right answer</span>}{bad && <span className="sr-only">, your answer</span>}
              </button></li>
            );
          })}
        </ul>
        <div role="status" data-testid="guess-result">{done && <p className="pt-4 text-lg font-semibold">{right ? `Yes, ${figure(q.answer)}.` : `Not this time. It was ${figure(q.answer)}.`}</p>}</div></div>
        {done && <>
          {!right && <p>{sign.hint}</p>}
          <Button ref={next} className="w-full" onClick={onNext} data-testid="guess-next">{i + 1 < total ? "Next" : "See results"} <ArrowRight aria-hidden className="h-5 w-5" /></Button></>}
        {!done && reducedMotion() && <p className="text-sm text-muted">Press Play to see the sign.</p>}
      </Card>
      <section className="min-w-0" aria-label="Sign">
        {clips.isError ? <Notice role="alert" tone="rose">Couldn&apos;t load this sign: {String(clips.error)}</Notice>
          : clips.data ? <SignPlayer clips={clips.data} mirrored={mirrored} handZoom hold={HOLD} noVideo /> : <p aria-live="polite">Loading the sign…</p>}
      </section>
    </div>
  );
}

/** va donde estaba el avatar: la foca nunca aparece junto a él */
function Summary({ game, chosen, onAgain, onChange }: { game: Question[]; chosen: number[]; onAgain: () => void; onChange: () => void }) {
  const missed = game.map((q, i) => ({ v: q.answer, said: chosen[i] })).filter((x) => x.said !== x.v), n = game.length - missed.length, title = useFocus<HTMLHeadingElement>(game);
  return (
    <Card className="animate-panel max-w-2xl space-y-5" data-testid="guess-summary">
      <div className="flex items-center gap-4">
        <Seal pose={n > 0 ? "celebrate" : "wait"} className="h-20 w-20" />
        <h2 ref={title} tabIndex={-1} className="text-title tabular-nums" data-testid="guess-score">You got {n} of {game.length}</h2>
      </div>
      {missed.length > 0 && (
        <section className="space-y-2"><h3 className="text-heading">Watch these again</h3>
          <ul className="divide-y divide-line" data-testid="guess-missed">
            {missed.map(({ v, said }) => (
              <li key={v} className="flex min-h-14 flex-wrap items-center gap-x-4 py-1 tabular-nums">
                <span className="min-w-16 text-2xl font-semibold">{figure(v)}</span><span className="flex-1 text-muted">You chose {figure(said)}</span>
                <Link to="/numbers" search={{ n: v }} className="inline-flex min-h-12 items-center underline underline-offset-2">See {figure(v)}</Link>
              </li>
            ))}
          </ul></section>
      )}
      <div className="flex flex-wrap gap-3">
        <Button onClick={onAgain} data-testid="guess-again"><RotateCcw aria-hidden className="h-5 w-5" /> Play again</Button>
        <Button variant="outline" onClick={onChange} data-testid="guess-change">Change numbers</Button>
      </div>
      <p className="text-sm text-muted">Your answers are saved in <Link to="/progress" className="underline underline-offset-2">My progress</Link>, only on this device.</p>
    </Card>
  );
}
