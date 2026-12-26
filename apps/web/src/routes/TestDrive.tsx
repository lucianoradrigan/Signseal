/**
 * /test-drive (I2.7): recorrido guiado de ~15 min que activa el registro de intentos con consentimiento en pantalla y
 * termina con la exportación del .signseal-log.zip. Cada paso etiqueta sus intentos (session = "test-drive:<paso>").
 */
import { Link } from "@tanstack/react-router";
import { Download, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { LETTERS24 } from "@signseal/asl-core";
import { CameraCheck } from "@/components/CameraCheck";
import { LetterPracticeView } from "@/components/LetterPracticeView";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { downloadLog, getMeta, setLogSession, setMeta } from "@/lib/attemptLog";
import { useCatalog } from "@/lib/catalog";
import { SpeedRoundView } from "@/components/SpeedRoundView";
import { SpellSession } from "@/components/SpellSession";
import { WordPracticeView } from "@/components/WordPracticeView";
import { isPhoneLike } from "@/lib/device";
import { EmbedContext } from "@/lib/embed";
import { useSigns } from "@/lib/signs";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";
import Turns from "./labs/Turns";
import { LookUpView } from "./LookUp";

type Step = "consent" | "camera" | "letters" | "speed" | "spell" | "text" | "words" | "otherhand" | "labs" | "survey" | "done";
const STEPS: { key: Step; title: string; optional?: boolean; minutes: number }[] = [
  { key: "consent", title: "Before you start", minutes: 1 },
  { key: "camera", title: "Camera and framing", minutes: 1 },
  { key: "letters", title: "8 letters", minutes: 3 },
  { key: "speed", title: "Letter speed (30 s)", minutes: 1 },
  { key: "spell", title: "Practice words: 2 words", minutes: 2 },
  { key: "text", title: "Text → Sign", minutes: 2 },
  { key: "words", title: "5 words (laptop)", minutes: 3 },
  { key: "otherhand", title: "Other hand (optional)", optional: true, minutes: 1 },
  { key: "labs", title: "Free recognition (optional)", optional: true, minutes: 1 },
  { key: "survey", title: "5 questions", minutes: 1 },
  { key: "done", title: "Export", minutes: 0 },
];
const LETTERS = ["A", "I", "Y", "M", "N", "B", "L", "W"];      // incluye los watch_pairs I/Y y M/N
const WRONG = "W";                                              // aquí se pide hacer otra letra a propósito
const OTHER_HAND = ["B", "C", "L"];
const WORD_GLOSSES = ["mother", "drink", "dog", "eat", "happy", "thank you", "father", "water", "go", "like"];
const COVER_AT = 3;                                             // 4.º intento de palabras: tapar la cara un momento
const SURVEY = [
  { id: "q1_setup", q: "Getting the camera and framing right was easy.", kind: "scale" },
  { id: "q2_agree", q: "When the app said a sign was right or wrong, I agreed with it.", kind: "scale" },
  { id: "q3_messages", q: "The messages told me clearly what to fix.", kind: "scale" },
  { id: "q4_reference", q: "The reference figure helped me learn how to sign.", kind: "scale" },
  { id: "q5_moment", q: "What was the most confusing or annoying moment?", kind: "text" },
] as const;

type TD = Record<string, unknown> & { steps: Record<string, unknown>; skipped: string[] };

export default function TestDrive() {
  const [i, setI] = useState(0);
  const [td, setTd] = useState<TD>({ steps: {}, skipped: [] });
  const loaded = useRef(false);
  const step = STEPS[i];
  const phone = useMemo(isPhoneLike, []);
  const { data: cat } = useCatalog();
  const nc = !!cat?.ncEnabled;

  useEffect(() => { void getMeta<TD>("test_drive").then((x) => { if (x && !x.finished_at) setTd(x); loaded.current = true; }).catch(() => { loaded.current = true; }); }, []);
  const save = (f: (x: TD) => TD) => setTd((x) => { const y = f(x); if (useSettings.getState().logAttempts) void setMeta("test_drive", y).catch(() => {}); return y; });
  const record = (k: string, v: unknown) => save((x) => ({ ...x, steps: { ...x.steps, [k]: v } }));
  useEffect(() => { setLogSession(`test-drive:${step.key}`); return () => setLogSession(null); }, [step.key]);
  useEffect(() => { document.getElementById("td-h")?.focus(); }, [i]);

  const unavailable = (k: Step) => (k === "words" || k === "labs") && (phone || !nc);
  const go = (d: number) => { let j = i + d; while (j > 0 && j < STEPS.length - 1 && unavailable(STEPS[j].key)) j += d; setI(Math.max(0, Math.min(STEPS.length - 1, j))); };
  const skip = () => { save((x) => ({ ...x, skipped: [...new Set([...x.skipped, step.key])] })); go(1); };

  return (
    <EmbedContext.Provider value>
      <div className="space-y-6">
        <div className="space-y-2">
          <p className="text-sm text-muted">Test drive · about 15 minutes</p>
          <ol className="flex flex-wrap gap-1" aria-label="Steps">
            {STEPS.map((s, k) => (
              <li key={s.key} aria-current={k === i ? "step" : undefined} title={s.title}
                className={cn("h-2 min-w-0 max-w-8 flex-1 rounded-full", k < i ? "bg-teal-700" : k === i ? "bg-amber-600" : unavailable(s.key) ? "bg-black/5" : "bg-black/15")} />
            ))}
          </ol>
          <h1 id="td-h" tabIndex={-1} className="text-title" data-testid="td-step" data-step={step.key}>
            {i + 1}. {step.title}</h1>
        </div>

        {step.key === "consent" && <Consent onGo={() => { save((x) => ({ ...x, started_at: new Date().toISOString(), phone, nc })); go(1); }} />}
        {step.key === "camera" && (
          <section className="space-y-3">
            <p>Check that the outline fits you and that the quality badges turn green. Good light in front of you helps.</p>
            <CameraCheck task={phone ? "hand" : "holistic"} />
          </section>
        )}
        {step.key === "letters" && <LettersStep onRecord={(v) => record("letters", v)} />}
        {step.key === "speed" && (
          <section className="space-y-3">
            <Notice>Sign as many letters as you can in 30 seconds. Press Start practice to begin.</Notice>
            <SpeedRoundView seconds={30} onDone={(t) => record("speed", { letters: t.length, signed: t.filter((x) => x.s !== null).length })} />
          </section>
        )}
        {step.key === "spell" && <SpellStep onRecord={(v) => record("spell", v)} />}
        {step.key === "text" && <TextStep value={td.steps.text as TextAns | undefined} onRecord={(v) => record("text", v)} />}
        {step.key === "words" && <WordsStep onRecord={(v) => record("words", v)} />}
        {step.key === "otherhand" && <OtherHandStep onRecord={(v) => record("otherhand", v)} />}
        {step.key === "labs" && (
          <section className="space-y-3">
            <Notice>Open 3 turns. In each one sign a word you know, or fingerspell a short word, then end the turn.</Notice>
            <Turns onTurn={(tipo) => save((x) => ({ ...x, steps: { ...x.steps, labs: [...((x.steps.labs as string[]) ?? []), tipo] } }))} />
          </section>
        )}
        {step.key === "survey" && <Survey value={(td.steps.survey as Record<string, string | number>) ?? {}} onChange={(v) => record("survey", v)} />}
        {step.key === "done" && <Done onFinish={() => save((x) => ({ ...x, finished_at: new Date().toISOString() }))} />}

        {step.key !== "consent" && step.key !== "done" && (
          <div className="flex flex-wrap gap-3 border-t border-line pt-4">
            <Button variant="ghost" onClick={() => go(-1)}>Back</Button>
            <Button onClick={() => go(1)} data-testid="td-next">Continue</Button>
            {["letters", "speed", "spell", "words", "otherhand", "labs", "camera"].includes(step.key) && (
              <Button variant="outline" onClick={skip} data-testid="td-skip">{step.optional ? "Skip (optional)" : "Skip this step"}</Button>
            )}
          </div>
        )}
      </div>
    </EmbedContext.Provider>
  );
}

function Consent({ onGo }: { onGo: () => void }) {
  const s = useSettings();
  const [lm, setLm] = useState(s.logLandmarks);
  const [ok, setOk] = useState(false);
  return (
    <section className="max-w-3xl space-y-4" data-testid="td-consent">
      <p>You will try every part of SignSeal: letters, speed, spelling, Text → Sign, words and (optionally) free recognition. At the end you answer 5 questions and can export a file to help improve the app.</p>
      <Card className="space-y-3">
        <div className="flex gap-3"><ShieldCheck aria-hidden className="h-7 w-7 shrink-0 text-moss-700" />
          <div className="space-y-2">
            <p className="font-semibold">What gets saved</p>
            <p>During the test drive, SignSeal saves an <strong>attempt log on this device</strong>: for each attempt the target, the result, the model's top 5 guesses, timings, your device and browser, and your answers. No video and no images. Nothing is uploaded. At the end you decide whether to export the file and share it.</p>
          </div></div>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5" checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="td-consent-log" />
          <span>I agree to save the attempt log on this device during the test drive (you can delete it in Settings).</span></label>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5" checked={lm} onChange={(e) => setLm(e.target.checked)} data-testid="td-consent-landmarks" />
          <span>Optional: also save the tracking points of my hands, body <strong>and face</strong> for each attempt (no video). They help replay what the camera saw.</span></label>
      </Card>
      <Button disabled={!ok} onClick={() => { s.setLogAttempts(true); s.setLogLandmarks(lm); onGo(); }} data-testid="td-start">Start the test drive</Button>
    </section>
  );
}

function LettersStep({ onRecord }: { onRecord: (v: unknown) => void }) {
  const [res, setRes] = useState<{ target: string; result: string; other: string | null }[]>([]);
  const [idx, setIdx] = useState(0);                 // avanza con "Next" (reintentar no cambia de letra)
  const finished = idx === LETTERS.length - 1 && res.some((r) => r.target === LETTERS[idx]);
  const k = finished ? LETTERS.length : idx;
  const next = LETTERS[idx];
  return (
    <section className="space-y-3">
      <Notice tone={next === WRONG && k < LETTERS.length ? "amber" : "teal"} data-testid="td-letters-note">
        {k >= LETTERS.length ? "All 8 letters done. You can continue."
          : next === WRONG ? `Letter ${k + 1} of 8: for ${WRONG}, sign a DIFFERENT letter on purpose (for example V or 6). We want to see how the app reacts.`
            : `Letter ${k + 1} of 8. Press Start, sign the letter and hold it still. Then press Next.`}
      </Notice>
      <LetterPracticeView initial={LETTERS24.indexOf(LETTERS[0])} pick={() => { const n = Math.min(idx + 1, LETTERS.length - 1); setIdx(n); return LETTERS24.indexOf(LETTERS[n]); }}
        onResult={(r, t) => setRes((x) => { const y = [...x, { target: LETTERS24[t], result: r.resultado, other: r.parecida != null ? LETTERS24[r.parecida] : null }]; onRecord(y); return y; })} />
    </section>
  );
}

function SpellStep({ onRecord }: { onRecord: (v: unknown) => void }) {
  const [done, setDone] = useState<{ word: string; accepted: number; typed: boolean }[]>([]);
  return (
    <section className="space-y-3">
      <Notice>Spell 2 words, holding each letter until it turns green: first one from the list, then <strong>one you type yourself</strong> in "Or type your own word".</Notice>
      <SpellSession words={["CAT", "BOOK", "HOME", "MILK"]} onDone={(w, r) => setDone((x) => { const y = [...x, { word: w, accepted: r.filter((h) => h.ok).length, typed: !["CAT", "BOOK", "HOME", "MILK"].includes(w) }]; onRecord(y); return y; })} />
      {done.length > 0 && <p className="text-sm tabular-nums text-muted" data-testid="td-spell-count">{done.length} of 2 words done{done.some((d) => d.typed) ? "" : " (remember to type one word yourself)"}.</p>}
    </section>
  );
}

type TextAns = { sentence: string; chips: number; spelled: number; rating?: number; comment?: string };
function TextStep({ value, onRecord }: { value?: TextAns; onRecord: (v: TextAns) => void }) {
  const [a, setA] = useState<TextAns | undefined>(value);
  const set = (p: Partial<TextAns>) => setA((x) => { const y = { sentence: "", chips: 0, spelled: 0, ...x, ...p }; onRecord(y); return y; });
  return (
    <section className="space-y-4">
      <Notice>Type a short English sentence you might say (for example "Thank you, my friend"). Watch it signed, try Step by step, then rate it.</Notice>
      <LookUpView embedded onShown={(q, chips) => set({ sentence: q, chips: chips.length, spelled: chips.filter((c) => c.kind === "spell").length })} />
      {a?.sentence && (
        <Card className="space-y-3" data-testid="td-rating">
          <fieldset>
            <legend className="font-semibold">Would a signer understand what the figure signed? (1 = not at all, 5 = completely)</legend>
            <div className="mt-2 flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className="flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-xl ring-1 ring-field has-[:checked]:bg-teal-900 has-[:checked]:text-paper">
                  <input type="radio" name="td-rate" className="sr-only" checked={a.rating === n} onChange={() => set({ rating: n })} data-testid={`td-rate-${n}`} />{n}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm">Comment (optional)
            <textarea rows={2} maxLength={1000} className="mt-1 w-full rounded-lg border border-field p-2" value={a.comment ?? ""} onChange={(e) => set({ comment: e.target.value })} /></label>
        </Card>
      )}
    </section>
  );
}

function WordsStep({ onRecord }: { onRecord: (v: unknown) => void }) {
  const { data: cat } = useCatalog();
  const signs = useSigns().data;
  const classes = (cat?.manifest.modelos.m2_palabras_v4.classes ?? []) as string[];
  const targets = useMemo(() => WORD_GLOSSES.map((g) => signs?.find((s) => s.glosa === g)?.sign_id).filter((id): id is string => !!id && classes.includes(id)).slice(0, 5),
    [signs, classes.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [res, setRes] = useState<{ sign: string; result: string; reason: string | null; face: number; covered: boolean }[]>([]);
  const k = res.length;
  if (!targets.length) return <p>Loading…</p>;
  return (
    <section className="space-y-3">
      <Notice tone={k === COVER_AT ? "amber" : "teal"} data-testid="td-words-note">
        {k >= 5 ? "All 5 words done. You can continue."
          : k === COVER_AT ? `Word ${k + 1} of 5: while you sign, briefly cover your face with your other hand. We want to check the app notices.`
            : `Word ${k + 1} of 5. Watch the reference, press Start, sign once and lower your hands. Then press Next.`}
      </Notice>
      <WordPracticeView targets={targets} onResult={(r, id, face) => setRes((x) => { const y = [...x, { sign: id, result: r.resultado, reason: r.motivo || null, face, covered: x.length === COVER_AT }]; onRecord(y); return y; })} />
    </section>
  );
}

function OtherHandStep({ onRecord }: { onRecord: (v: unknown) => void }) {
  const hand = useSettings((s) => s.dominantHand);
  const [, setRes] = useState<{ target: string; result: string; handAlert: boolean }[]>([]);
  const [idx, setIdx] = useState(0);
  return (
    <section className="space-y-3">
      <Notice>Sign 3 letters with your <strong>{hand === "right" ? "left" : "right"}</strong> hand (the one you don't usually use). Don't change your settings: we want to check whether SignSeal notices the other hand.</Notice>
      <LetterPracticeView handBox={false} initial={LETTERS24.indexOf(OTHER_HAND[0])} pick={() => { const n = Math.min(idx + 1, 2); setIdx(n); return LETTERS24.indexOf(OTHER_HAND[n]); }}
        onResult={(r, t, alert) => setRes((x) => { const y = [...x, { target: LETTERS24[t], result: r.resultado, handAlert: alert }]; onRecord(y); return y; })} />
    </section>
  );
}

function Survey({ value, onChange }: { value: Record<string, string | number>; onChange: (v: Record<string, string | number>) => void }) {
  const [v, setV] = useState(value);
  const set = (k: string, x: string | number) => { const y = { ...v, [k]: x }; setV(y); onChange(y); };
  return (
    <section className="max-w-3xl space-y-5" data-testid="td-survey">
      <p className="text-muted">1 = strongly disagree, 5 = strongly agree.</p>
      {SURVEY.map((q, n) => q.kind === "scale" ? (
        <fieldset key={q.id}>
          <legend className="font-semibold">{n + 1}. {q.q}</legend>
          <div className="mt-2 flex gap-2">
            {[1, 2, 3, 4, 5].map((x) => (
              <label key={x} className="flex min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-xl ring-1 ring-field has-[:checked]:bg-teal-900 has-[:checked]:text-paper">
                <input type="radio" name={q.id} className="sr-only" checked={v[q.id] === x} onChange={() => set(q.id, x)} data-testid={`${q.id}-${x}`} />{x}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <label key={q.id} className="block font-semibold">{n + 1}. {q.q}
          <textarea rows={3} maxLength={2000} className="mt-2 w-full rounded-lg border border-field p-2 font-normal" value={(v[q.id] as string) ?? ""}
            onChange={(e) => set(q.id, e.target.value)} data-testid={q.id} /></label>
      ))}
    </section>
  );
}

function Done({ onFinish }: { onFinish: () => void }) {
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => { onFinish(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="max-w-3xl space-y-4" data-testid="td-done">
      <p className="text-xl">Thank you! That's the whole test drive.</p>
      <Card className="space-y-2">
        <p className="font-semibold">What the file contains</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>One record per attempt: mode, target, result, the model's top 5 guesses, thresholds, timings (camera tracking, model, decision), face visibility rate and fps.</li>
          <li>Your device and browser, the app and model versions, your "Report a problem" notes and your answers to this test drive.</li>
          <li>Only if you ticked it: the tracking points of hands, body and face for each attempt. <strong>Never video or images.</strong></li>
        </ul>
        <p className="text-sm text-muted">The file is saved to your computer. Nothing is sent anywhere. Share it only if you want to.</p>
      </Card>
      <div className="flex flex-wrap gap-3">
        <Button size="lg" disabled={busy} onClick={async () => { setBusy(true); try { await downloadLog(); setSaved(true); } finally { setBusy(false); } }} data-testid="td-export">
          <Download aria-hidden className="h-5 w-5" /> Export .signseal-log.zip</Button>
        <Link to="/settings" className="inline-flex min-h-12 items-center underline underline-offset-2">Delete the log or stop logging in Settings</Link>
      </div>
      {saved && <p role="status">Saved. Look for a file ending in <code>.signseal-log.zip</code> in your downloads.</p>}
    </section>
  );
}
