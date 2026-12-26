/** Spelling → Alphabet: el avatar deletrea el abecedario a la velocidad elegida; cada letra se puede ver por separado. */
import { Link } from "@tanstack/react-router";
import { Camera } from "lucide-react";
import { useState } from "react";
import { LetterAvatar } from "@/components/LetterAvatar";
import { RateSelect } from "@/components/RateSelect";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ALPHABET, MOTION_LETTERS } from "@/lib/letters";
import { cn } from "@/lib/utils";
import { PracticeTabs } from "./PracticeTabs";

const ABC = ALPHABET.join("");

export default function SpellingAlphabet() {
  const [rate, setRate] = useState(1);
  const [pick, setPick] = useState<{ i: number; n: number } | undefined>();
  return (
    <div className="space-y-6">
      <PracticeTabs />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
        <h1 className="text-title">The alphabet</h1>
        <p className="max-w-2xl text-muted">Watch the signer fingerspell A to Z. Start slow, then raise the speed. Tap a letter to stop on it.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3"><span className="text-sm font-medium">Speed</span><RateSelect rate={rate} onChange={setRate} /></div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <LetterAvatar text={ABC} rate={rate} compact={false} seekClip={pick} />
        <aside className="space-y-4">
          <Card className="space-y-3">
            <h2 className="text-heading">Letters</h2>
            <ul className="grid grid-cols-6 gap-2" aria-label="Letters">
              {ALPHABET.map((l, i) => (
                <li key={l}>
                  <button type="button" onClick={() => setPick({ i, n: Date.now() })} aria-pressed={pick?.i === i} data-testid={`letter-${l}`}
                    className={cn("flex aspect-square w-full flex-col items-center justify-center rounded-xl text-2xl font-semibold ring-1 ring-line",
                      pick?.i === i ? "bg-teal-900 text-paper" : "bg-white text-teal-900 hover:bg-teal-100")}>
                    {l}{MOTION_LETTERS.has(l) && <span aria-hidden className="text-sm font-normal opacity-70">↻</span>}
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted">↻ J and Z move: the signer traces them in the air (J with the little finger, Z with the index).</p>
          </Card>
          <Card className="space-y-2">
            <h2 className="text-heading">Your turn</h2>
            <p className="text-sm text-muted">Sign each letter in front of your camera. The signer shows you the letter while SignSeal checks your hand.</p>
            <Link to="/practice/letters" className={buttonVariants()}><Camera aria-hidden className="h-5 w-5" /> Practice letters</Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
