/** Spelling → Words: el avatar deletrea una palabra a la velocidad elegida (de lento a nativo). */
import { Link } from "@tanstack/react-router";
import { Camera } from "lucide-react";
import { useState } from "react";
import { LetterAvatar } from "@/components/LetterAvatar";
import { RateSelect } from "@/components/RateSelect";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SPELL_WORDS } from "@/lib/letters";
import { cn } from "@/lib/utils";
import { PracticeTabs } from "./PracticeTabs";

const clean = (w: string) => w.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 16);

export default function SpellingWords() {
  const [word, setWord] = useState(SPELL_WORDS[0]);
  const [text, setText] = useState("");
  const [rate, setRate] = useState(2);
  const [pick, setPick] = useState<{ i: number; n: number } | undefined>();
  return (
    <div className="space-y-6">
      <PracticeTabs />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
        <h1 className="text-title">Spelling words</h1>
        <p className="max-w-2xl text-muted">Pick or type a word and watch it fingerspelled. Native signers spell 4 or more letters per second: work up to it.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3"><span className="text-sm font-medium">Speed</span><RateSelect rate={rate} onChange={setRate} /></div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <LetterAvatar text={word} rate={rate} compact={false} seekClip={pick} />
        <aside className="space-y-4">
          <Card className="space-y-3">
            <h2 className="text-heading">{word}</h2>
            <ol className="flex flex-wrap gap-2" aria-label="Letters of the word">
              {[...word].map((c, i) => (
                <li key={i}><button type="button" onClick={() => setPick({ i, n: Date.now() })} className="flex h-14 w-12 items-center justify-center rounded-xl bg-teal-100 font-display text-2xl text-teal-950 hover:bg-brand-200">{c}</button></li>
              ))}
            </ol>
            <p className="text-sm text-muted">Tap a letter to stop on it. Double letters (like the L in HELLO) slide a little outward, as in real fingerspelling. J and Z trace their shape in the air.</p>
          </Card>
          <Card className="space-y-4">
            <div className="flex flex-col gap-1 text-sm font-medium">Choose a word
              <div className="flex flex-wrap gap-2" role="group" aria-label="Words">
                {SPELL_WORDS.map((w) => (
                  <button key={w} type="button" onClick={() => setWord(w)} aria-pressed={word === w}
                    className={cn("min-h-11 rounded-lg px-2.5 text-label font-semibold", word === w ? "bg-teal-900 text-paper" : "bg-teal-100 text-teal-950 hover:bg-brand-200")}>{w}</button>
                ))}
              </div>
            </div>
            <form className="flex flex-col gap-1 text-sm font-medium" onSubmit={(e) => { e.preventDefault(); const w = clean(text); if (w.length >= 1) { setWord(w); setText(""); } }}>
              <label htmlFor="spell-word">Or type a word (name, place…)</label>
              <div className="flex gap-2">
                <input id="spell-word" value={text} onChange={(e) => setText(e.target.value.replace(/[^a-zA-Z]/g, "").slice(0, 16))} data-testid="spell-word"
                  className="min-h-12 w-full min-w-0 rounded-xl border border-field bg-white px-3 text-base uppercase" autoComplete="off" />
                <Button type="submit" variant="outline" className="shrink-0" disabled={!clean(text)}>Spell it</Button>
              </div>
            </form>
          </Card>
          <Card className="space-y-2">
            <h2 className="text-heading">Your turn</h2>
            <p className="text-sm text-muted">Spell words in front of your camera, at your own pace or with a metronome. The signer shows each letter as you go.</p>
            <Link to="/practice/spell" className={buttonVariants()}><Camera aria-hidden className="h-5 w-5" /> Practice spelling words</Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
