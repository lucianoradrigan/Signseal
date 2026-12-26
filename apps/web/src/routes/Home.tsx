import { Link } from "@tanstack/react-router";
import { BookOpen, FlaskConical, Hand, MessageSquareText, Search, Type } from "lucide-react";
import { useMemo } from "react";
import { LanQr } from "@/components/LanQr";
import { NcBadge } from "@/components/NcBadge";
import { Seal } from "@/components/Seal";
import { buttonVariants } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { useCatalog } from "@/lib/catalog";
import { isPhoneLike } from "@/lib/device";
import { useSettings } from "@/store/settings";

/** Inicio: las dos direcciones (Texto → Seña y Seña → Texto), Labs, alcance y primera vez. */
export default function Home() {
  const { data } = useCatalog();
  const onboarded = useSettings((s) => s.onboarded);
  const phone = useMemo(isPhoneLike, []);
  return (
    <div className="space-y-8">
      <section className="flex flex-col-reverse items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-3xl space-y-3">
        <h1 className="text-4xl font-bold leading-tight text-balance text-brand-950 md:text-5xl">Learn American Sign Language, at your pace</h1>
        <p className="text-lg text-muted">Fingerspell, learn words with the signer, and practice in front of your camera with specific feedback — processed on this device only.</p>
        </div>
        <Seal pose="wave" className="sm:h-36 sm:w-36" />
      </section>
      <Notice tone="amber" data-testid="scope-notice">SignSeal is a learning tool, not an interpreter. It knows the fingerspelling alphabet and the words in its dictionary, and its references are not yet validated by a Deaf signer.</Notice>
      {!onboarded && (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-brand-700" data-testid="first-time">
          <p className="text-lg"><strong>New here?</strong> Set your dominant hand and check your camera (1 minute).</p>
          <Link to="/welcome" className={buttonVariants()}>Get started</Link>
        </Card>
      )}
      <div className="grid gap-5 md:grid-cols-3">
        <Card className="flex flex-col gap-3" data-testid="dir-spelling">
          <Type aria-hidden className="h-8 w-8 text-teal-700" />
          <h2 className="text-heading">Spelling</h2>
          <p className="flex-1 text-muted">Learn the alphabet with the signer, raise the speed, then spell whole words. Practice in front of your camera while the signer shows each letter.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/spelling" className={buttonVariants()}><BookOpen aria-hidden className="h-5 w-5" /> The alphabet</Link>
            <Link to="/practice/letters" className={buttonVariants({ variant: "outline" })}><Hand aria-hidden className="h-5 w-5" /> Practice</Link>
          </div>
        </Card>
        <Card className="flex flex-col gap-3" data-testid="dir-words">
          <Search aria-hidden className="h-8 w-8 text-teal-700" />
          <h2 className="text-heading">Words</h2>
          <p className="flex-1 text-muted">The dictionary: choose a word and watch the signer, with a close-up of the hands next to it.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/words" className={buttonVariants()}>Open the dictionary</Link>
            {data?.ncEnabled && !phone && <Link to="/practice/words" className={buttonVariants({ variant: "outline" })}>Practice words</Link>}
          </div>
        </Card>
        <Card className="flex flex-col gap-3 opacity-90" data-testid="dir-sentences">
          <MessageSquareText aria-hidden className="h-8 w-8 text-teal-700" />
          <h2 className="text-heading">Sentences <span className="text-base font-normal text-muted">coming soon</span></h2>
          <p className="flex-1 text-muted">ASL grammar, word order and facial expression. For now, a word-by-word preview.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/sentences" className={buttonVariants({ variant: "outline" })}>See what&apos;s planned</Link>
          </div>
        </Card>
      </div>
      <p><Link to="/progress" className="inline-flex min-h-12 items-center underline underline-offset-2">My progress</Link></p>
      {data?.ncEnabled && !phone && (
        <Card className="flex flex-wrap items-center gap-4">
          <FlaskConical aria-hidden className="h-7 w-7 text-teal-700" />
          <div className="flex-1"><h2 className="text-heading">Labs: free recognition <NcBadge /></h2>
            <p className="text-muted">Sign a word or fingerspell freely and see what SignSeal understood. Beta.</p></div>
          <Link to="/labs/turns" className={buttonVariants({ variant: "outline" })}>Open Labs</Link>
        </Card>
      )}
      <Card className="flex flex-wrap items-center gap-4">
        <div className="flex-1"><h2 className="text-heading">Test drive (≈ 15 min)</h2>
          <p className="text-muted">A guided tour of everything, with an optional log you can export to help improve SignSeal.</p></div>
        <Link to="/test-drive" className={buttonVariants({ variant: "outline" })}>Start the test drive</Link>
      </Card>
      <LanQr />
      <p className="text-sm text-muted"><Link to="/status" className="inline-flex min-h-12 items-center underline">Status &amp; diagnostics</Link></p>
    </div>
  );
}
