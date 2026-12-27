import { Link } from "@tanstack/react-router";
import { BookOpen, CircleQuestionMark, Hand, Hash, Search, Type } from "lucide-react";
import { useMemo } from "react";
import { LanQr } from "@/components/LanQr";
import { RoadmapColumns } from "@/components/RoadmapColumns";
import { Seal } from "@/components/Seal";
import { buttonVariants } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { useCatalog } from "@/lib/catalog";
import { isPhoneLike } from "@/lib/device";
import { useNumbersHere } from "@/lib/numbersHere";
import { LIMITS, visible } from "@/lib/roadmap";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";

/** sobre el morado, el foco morado no se ve */
const ON_BRAND = "focus-visible:outline-paper";

/** Inicio: portada, primera vez, las secciones, el estado del proyecto (`lib/roadmap.ts`) y el alcance. */
export default function Home() {
  const { data } = useCatalog();
  const onboarded = useSettings((s) => s.onboarded);
  const phone = useMemo(isPhoneLike, []), nc = !!data?.ncEnabled, numbers = useNumbersHere();
  return (
    <div className="space-y-8">
      <section className="flex flex-col-reverse items-start gap-6 rounded-2xl bg-brand-900 p-6 text-paper sm:flex-row sm:items-center sm:justify-between sm:p-10 lg:p-12">
        <div className="max-w-3xl space-y-5">
          <h1 className="text-4xl font-bold leading-tight text-balance md:text-5xl">Learn American Sign Language, at your pace</h1>
          <p className="max-w-2xl text-lg text-brand-100">Watch the signer, copy the sign, and get feedback from your camera. Your practice video never leaves this device.</p>
          <div className="flex flex-wrap gap-3">
            <Link to="/practice/letters" className={cn(buttonVariants({ size: "lg" }), ON_BRAND, "bg-paper text-brand-900 hover:bg-brand-100")}><Hand aria-hidden className="h-5 w-5" /> Practice with your camera</Link>
            <Link to="/spelling" className={cn(buttonVariants({ size: "lg" }), ON_BRAND, "border-2 border-brand-200 bg-transparent hover:bg-brand-950")}><BookOpen aria-hidden className="h-5 w-5" /> Learn the alphabet</Link>
          </div>
        </div>
        <Seal pose="wave" className="sm:h-40 sm:w-40 lg:h-52 lg:w-52" />
      </section>
      {!onboarded && (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-brand-700" data-testid="first-time">
          <p className="text-lg"><strong>New here?</strong> Set your dominant hand and check your camera (1 minute).</p>
          <Link to="/welcome" className={buttonVariants()}>Get started</Link>
        </Card>
      )}
      <div className="grid gap-5 md:grid-cols-3">
        <Card className="flex flex-col gap-3" data-testid="dir-spelling">
          <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><Type className="h-6 w-6" /></span>
          <h2 className="text-heading">Spelling</h2>
          <p className="flex-1 text-muted">Learn the alphabet with the signer, raise the speed, then spell whole words. Practice in front of your camera while the signer shows each letter.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/spelling" className={buttonVariants()}><BookOpen aria-hidden className="h-5 w-5" /> The alphabet</Link>
            <Link to="/practice/letters" className={buttonVariants({ variant: "outline" })}><Hand aria-hidden className="h-5 w-5" /> Practice</Link>
          </div>
        </Card>
        <Card className="flex flex-col gap-3" data-testid="dir-numbers">
          <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><Hash className="h-6 w-6" /></span>
          <h2 className="text-heading">Numbers</h2>
          <p className="flex-1 text-muted">{numbers ? "Learn to count: see each number from 0 to 100, count along with the signer, then guess which number it is." : "Learn to count from 0 to 100. The number signs are not in this version."}</p>
          {numbers && <div className="flex flex-wrap gap-2">
            <Link to="/numbers" className={buttonVariants()}><BookOpen aria-hidden className="h-5 w-5" /> Learn to count</Link>
            <Link to="/numbers/guess" className={buttonVariants({ variant: "outline" })}><CircleQuestionMark aria-hidden className="h-5 w-5" /> Guess</Link>
          </div>}
        </Card>
        <Card className="flex flex-col gap-3" data-testid="dir-words">
          <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><Search className="h-6 w-6" /></span>
          <h2 className="text-heading">Words</h2>
          <p className="flex-1 text-muted">The dictionary: start with the question words, browse by category or search, and watch the signer with a close-up of the hands.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/words" className={buttonVariants()}><BookOpen aria-hidden className="h-5 w-5" /> Dictionary</Link>
            {nc && !phone && <Link to="/practice/words" className={buttonVariants({ variant: "outline" })}><Hand aria-hidden className="h-5 w-5" /> Practice</Link>}
          </div>
        </Card>
      </div>
      <RoadmapColumns nc={nc} phone={phone} />
      <Notice tone="amber" className="space-y-2" data-testid="scope-notice">
        <p>SignSeal is a learning tool, not an interpreter. It knows the fingerspelling alphabet and the words in its dictionary.</p>
        <ul className="list-disc space-y-1 pl-5">{visible(LIMITS, nc).map((x) => <li key={x.id}>{x.text}</li>)}</ul>
      </Notice>
      <LanQr />
      <p className="text-sm text-muted"><Link to="/status" className="inline-flex min-h-12 items-center underline">Status &amp; diagnostics</Link></p>
    </div>
  );
}
