/** Numbers → Learn: los números por grupos; el elegido, con el avatar, la mano de cerca y qué mirar. `?n=` abre uno. */
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Camera, Eye } from "lucide-react";
import { useState } from "react";
import { CHECKED_NUMBERS } from "@signseal/vision";
import { BigNumber, Missing, NumbersPage } from "@/components/Numbers";
import { SignPlayer } from "@/components/SignPlayer";
import { buttonVariants, GROUP, segment } from "@/components/ui/button";
import { Badge, Card, Notice } from "@/components/ui/card";
import { isValidated } from "@/lib/fidelity";
import { LP_PREFIX, lpSource } from "@/lib/lifeprint";
import { figure, groupOf, GROUPS, HOLD, NUMBERS, type NumberSign, useNumberClips } from "@/lib/numbers";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";

export default function Numbers() {
  return <NumbersPage title="Numbers" intro="Choose a number and watch how it is signed. Notice which way the palm faces.">{(signs) => <Learn signs={signs} />}</NumbersPage>;
}

function Learn({ signs }: { signs: Map<number, NumberSign> }) {
  const { n } = useSearch({ strict: false }) as { n?: number }, nav = useNavigate();
  const asked = NUMBERS.find((x) => x.value === n), item = asked ?? NUMBERS.find((x) => x.value === 1)!, sign = signs.get(item.value);
  // el grupo sigue al número de la dirección, y se puede mirar otro sin cambiar de número
  const [look, setLook] = useState<{ at: number; id: string }>(), group = GROUPS.find((g) => look?.at === item.value && g.id === look.id) ?? groupOf(item.value);
  const mirrored = useSettings((s) => s.dominantHand) === "left", clips = useNumberClips(sign ? [sign] : []);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <Card className="space-y-4 self-start max-sm:p-4">
        <div role="radiogroup" aria-label="Group" className={cn(GROUP, "grid grid-cols-3 gap-1")} data-testid="number-groups">
          {GROUPS.map((g) => <button key={g.id} type="button" role="radio" aria-checked={g === group} onClick={() => setLook({ at: item.value, id: g.id })} data-testid={`group-${g.id}`} className={cn(segment(g === group), "tabular-nums")}>{g.name}</button>)}
        </div>
        <ul className={cn("-m-1 grid gap-2 overflow-y-auto p-1 max-lg:max-h-64", group.id === "big" ? "grid-cols-2" : "grid-cols-5 min-[380px]:max-lg:grid-cols-6 sm:max-lg:grid-cols-10")} aria-label={`Numbers, ${group.name}`} data-testid="number-list">
          {group.values.map((v) => {
            const on = v === item.value, here = signs.has(v);
            return (
              <li key={v}>
                <button type="button" onClick={() => void nav({ to: "/numbers", search: { n: v }, replace: true, resetScroll: false })} aria-current={on || undefined} aria-label={here ? undefined : `${figure(v)}, no sign yet`} data-number={v}
                  className={cn("flex min-h-12 w-full items-center justify-center rounded-xl text-xl font-semibold tabular-nums ring-1", on ? "bg-teal-900 text-paper ring-teal-900" : here ? "bg-white text-teal-900 ring-line hover:bg-teal-100" : "bg-paper font-normal text-muted ring-line")}>{figure(v)}</button>
              </li>
            );
          })}
        </ul>
        <Missing signs={signs} />
      </Card>
      <section className="min-w-0 space-y-4" aria-label="Sign">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 sm:gap-x-8">
          <h2 aria-live="polite" data-testid="number-title"><BigNumber value={item.value} word={item.word} /></h2>
          {sign && <p className="hl flex min-w-0 flex-1 basis-48 gap-3 rounded-lg px-4 py-3 text-lg" data-testid="number-hint"><Eye aria-hidden className="mt-1 h-5 w-5 shrink-0" /><span>{item.hint}</span></p>}
        </div>
        {n !== undefined && !asked && <Notice tone="amber" data-testid="number-unknown">There is no lesson for that number. You can learn 0 to 100, 1,000 and 1,000,000.</Notice>}
        {!sign ? <Notice tone="amber" data-testid="number-no-sign">There is no sign for {figure(item.value)} in this version yet. Choose another number.</Notice>
          : clips.isError ? <Notice role="alert" tone="rose">Couldn&apos;t load this number: {String(clips.error)}</Notice>
          : clips.data ? <SignPlayer key={item.value} clips={clips.data} mirrored={mirrored} handZoom hold={HOLD} /> : <p aria-live="polite">Loading the sign…</p>}
        {CHECKED_NUMBERS.includes(String(item.value) as (typeof CHECKED_NUMBERS)[number]) && <p><Link to="/numbers/practice" search={{ n: item.value }} className={buttonVariants({ variant: "outline" })} data-testid="number-practice"><Camera aria-hidden className="h-5 w-5" /> Practice with your camera</Link></p>}
        {sign && <div className="max-w-2xl space-y-2">
          {!isValidated(LP_PREFIX + item.word, sign.entry.i8) && <Badge tone="amber">Reference not yet validated by a Deaf signer</Badge>}
          <p className="text-sm text-muted" data-testid="number-source">Motion extracted from {lpSource(sign.entry)}, used here as a local reference only.</p>
        </div>}
      </section>
    </div>
  );
}
