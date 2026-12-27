/**
 * Numbers → Count: el avatar cuenta un tramo en orden. El único reloj es el del reproductor: sostiene cada seña al terminarla (`hold`), pasa a la siguiente, y el
 * número grande sale de él (`onClip`). Cambiar de ritmo no vuelve al principio; cambiar de tramo, sí.
 */
import { useMemo, useState } from "react";
import { BigNumber, Missing, NumbersPage } from "@/components/Numbers";
import { SignPlayer } from "@/components/SignPlayer";
import { GROUP, segment } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { reducedMotion } from "@/lib/device";
import { COUNTS, figure, type NumberSign, PACES, useNumberClips } from "@/lib/numbers";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";

export default function NumbersCount() {
  return <NumbersPage title="Count" intro="The signer counts in order and holds each number, so you can copy it.">{(signs) => <Count signs={signs} />}</NumbersPage>;
}

function Count({ signs }: { signs: Map<number, NumberSign> }) {
  const [id, setId] = useState(COUNTS[0].id), [paceId, setPace] = useState<string>("medium"), [at, setAt] = useState(0), [pick, setPick] = useState<{ i: number; n: number }>();
  const range = COUNTS.find((c) => c.id === id)!, pace = PACES.find((p) => p.id === paceId)!;
  const items = useMemo(() => range.values.flatMap((v) => signs.get(v) ?? []), [range, signs]);
  const mirrored = useSettings((s) => s.dominantHand) === "left", clips = useNumberClips(items), now = items[at] ?? items[0];
  return (
    // en un celular, la lista va debajo de quien cuenta: si no, al empezar solo se ven los controles
    <div className="grid gap-x-6 gap-y-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-y-4">
      <Card className="space-y-4 self-start max-sm:p-4">
        <label className="block space-y-1 font-medium"><span className="block text-label">Count</span>
          <select value={id} onChange={(e) => { setId(e.target.value); setAt(0); setPick(undefined); }} className="min-h-12 w-full rounded-xl border border-field bg-white px-3 text-base" data-testid="count-range">
            {COUNTS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
        <div className="space-y-1"><p className="text-label" id="count-pace">Pace</p>
          <div role="radiogroup" aria-labelledby="count-pace" className={cn(GROUP, "grid grid-cols-3 gap-1")} data-testid="count-pace">
            {PACES.map((p) => <button key={p.id} type="button" role="radio" aria-checked={p === pace} onClick={() => setPace(p.id)} data-testid={`pace-${p.id}`} className={segment(p === pace)}>{p.name}</button>)}
          </div></div>
      </Card>
      <section className="min-w-0 space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1" aria-label="Counting">
        {!now ? <Notice tone="amber" data-testid="count-empty">None of these numbers has a sign yet. Choose another range.</Notice> : <>
          {/* el reproductor ya anuncia cada número: aquí no, para no decirlo dos veces */}
          <h2 data-testid="count-now"><BigNumber value={now.value} word={now.word} /></h2>
          {clips.isError ? <Notice role="alert" tone="rose">Couldn&apos;t load these numbers: {String(clips.error)}</Notice>
            : clips.data ? <SignPlayer key={id} clips={clips.data} mirrored={mirrored} handZoom hold={pace.rest} rate={pace.speed} onClip={setAt} seekClip={pick} /> : <p aria-live="polite">Loading the signs…</p>}
        </>}
      </section>
      <Card className="space-y-4 self-start max-sm:p-4">
        <ol className="grid grid-cols-5 gap-2 sm:max-lg:grid-cols-10" aria-label="Numbers in this count" data-testid="count-list">
          {items.map((x, i) => (
            <li key={x.value}><button type="button" onClick={() => setPick({ i, n: Date.now() })} aria-current={i === at ? "step" : undefined} data-number={x.value}
              className={cn("flex min-h-11 w-full items-center justify-center rounded-xl text-lg font-semibold tabular-nums", i === at ? "bg-teal-900 text-paper" : "bg-teal-100 text-teal-950 hover:bg-brand-200")}>{figure(x.value)}</button></li>
          ))}
        </ol>
        {items.length > 0 && <p className="text-sm text-muted">Tap a number to stop on it.{reducedMotion() && " Press Play to start counting."}</p>}
        <Missing signs={signs} of={range.values} />
      </Card>
    </div>
  );
}
