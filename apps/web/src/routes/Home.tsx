import { Link } from "@tanstack/react-router";
import { BookOpen, FlaskConical, Hand, Search, Type } from "lucide-react";
import { useMemo } from "react";
import { LanQr } from "@/components/LanQr";
import { NcBadge } from "@/components/NcBadge";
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
      <section className="max-w-3xl space-y-3">
        <h1 className="text-4xl font-semibold leading-tight text-teal-950 md:text-5xl">Learn American Sign Language, at your pace</h1>
        <p className="text-lg text-muted">Look up how to sign English words, then practice in front of your camera and get specific feedback — processed on this device only.</p>
      </section>
      <Notice tone="amber" data-testid="scope-notice">SignSeal is a learning tool, not an interpreter. It knows the fingerspelling alphabet and 205 signs, and its references are not yet validated by a Deaf signer.</Notice>
      {!onboarded && (
        <Card className="flex flex-wrap items-center justify-between gap-4 ring-teal-700" data-testid="first-time">
          <p className="text-lg"><strong>New here?</strong> Set your dominant hand and check your camera (1 minute).</p>
          <Link to="/welcome" className={buttonVariants()}>Get started</Link>
        </Card>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="flex flex-col gap-3" data-testid="dir-look-up">
          <Type aria-hidden className="h-8 w-8 text-teal-700" />
          <h2 className="text-2xl font-semibold">Learn &amp; look up <span className="text-base font-normal text-muted">Text → Sign</span></h2>
          <p className="flex-1 text-muted">Type an English word or sentence and watch how to sign it, at normal speed or step by step. Unknown words are fingerspelled.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/look-up" className={buttonVariants()}><Search aria-hidden className="h-5 w-5" /> Look up</Link>
            <Link to="/learn/letters" className={buttonVariants({ variant: "outline" })}><BookOpen aria-hidden className="h-5 w-5" /> The alphabet</Link>
          </div>
        </Card>
        <Card className="flex flex-col gap-3" data-testid="dir-practice">
          <Hand aria-hidden className="h-8 w-8 text-teal-700" />
          <h2 className="text-2xl font-semibold">Practice <span className="text-base font-normal text-muted">Sign → Text</span></h2>
          <p className="flex-1 text-muted">Sign in front of your camera: letters, speed, held spelling{data?.ncEnabled ? " and words" : ""}. SignSeal tells you what it saw and what to adjust.</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/practice/letters" className={buttonVariants()}>Letters</Link>
            {data?.ncEnabled && (phone
              ? <span className="self-center text-sm text-muted">Words: available on laptop for now</span>
              : <Link to="/practice/words" className={buttonVariants({ variant: "outline" })}>Words</Link>)}
            <Link to="/progress" className={buttonVariants({ variant: "ghost" })}>My progress</Link>
          </div>
        </Card>
      </div>
      {data?.ncEnabled && !phone && (
        <Card className="flex flex-wrap items-center gap-4">
          <FlaskConical aria-hidden className="h-7 w-7 text-teal-700" />
          <div className="flex-1"><h2 className="text-xl font-semibold">Labs: free recognition <NcBadge /></h2>
            <p className="text-muted">Sign a word or fingerspell freely and see what SignSeal understood. Beta.</p></div>
          <Link to="/labs/turns" className={buttonVariants({ variant: "outline" })}>Open Labs</Link>
        </Card>
      )}
      <Card className="flex flex-wrap items-center gap-4">
        <div className="flex-1"><h2 className="text-xl font-semibold">Test drive (≈ 15 min)</h2>
          <p className="text-muted">A guided tour of everything, with an optional log you can export to help improve SignSeal.</p></div>
        <Link to="/test-drive" className={buttonVariants({ variant: "outline" })}>Start the test drive</Link>
      </Card>
      <LanQr />
      <p className="text-sm text-muted"><Link to="/status" className="inline-flex min-h-12 items-center underline">Status &amp; diagnostics</Link></p>
    </div>
  );
}
