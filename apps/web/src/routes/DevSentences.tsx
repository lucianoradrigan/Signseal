/**
 * /dev/sentences (Draft, solo en desarrollo y fuera del menú): el piloto de texto a ASL. Se escribe en inglés, se ve qué pasa con cada palabra y el avatar hace la
 * oración. "Compare" enseña la misma oración capturada entera de un video. Nadie que domine ASL lo ha revisado.
 */
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Check, CircleHelp, Combine, Hand, type LucideIcon, Minus, Replace, Shuffle, Slash, Smile } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { SignPlayer } from "@/components/SignPlayer";
import { Button, CHOSEN, GROUP, segment } from "@/components/ui/button";
import { Badge, Card, Notice } from "@/components/ui/card";
import { useDatos } from "@/lib/catalog";
import type { AlphaEntry } from "@/lib/clips";
import { type AslSentence, type EnglishWord, MAX_CHARS, MAX_SENTENCES, type Preset, RULES, type Status, translate } from "@/lib/englishToAsl";
import { usePlatformSigns } from "@/lib/lifeprint";
import { BLIND, type Brows, finder, loadFrames, loadTakes, PILOT, pilotSigners, type Take, takeClip, unitsOf } from "@/lib/pilot";
import { loadClipLib } from "@/lib/playerPoses";
import { browsOnly, buildSentence, capturedSentence } from "@/lib/sentence";
import { cn } from "@/lib/utils";
import { useSettings } from "@/store/settings";

const SIGNERS = pilotSigners();
/** cada estado con su nombre y su ícono: no se distinguen solo por el color */
const LOOK: Record<Status, { label: string; icon: LucideIcon; tone: string }> = {
  signed: { label: "Signed", icon: Check, tone: "text-success-ink" }, changed: { label: "Basic form", icon: Shuffle, tone: "text-brand-900" }, moved: { label: "Moved", icon: ArrowLeftRight, tone: "text-brand-900" },
  replaced: { label: "Another sign", icon: Replace, tone: "text-brand-900" }, inside: { label: "Part of another sign", icon: Combine, tone: "text-brand-900" }, face: { label: "In the face and head", icon: Smile, tone: "text-brand-900" },
  simplified: { label: "Simplified", icon: Minus, tone: "text-hl-ink" }, skipped: { label: "Not signed in ASL", icon: Slash, tone: "text-muted" }, spelled: { label: "Fingerspelled", icon: Hand, tone: "text-brand-900" },
  missing: { label: "No sign in SignSeal yet", icon: CircleHelp, tone: "text-bad-700" },
};
/** "signed" y "moved" juntos se leen "Moved": que se seña ya se sabe */
const lookOf = (w: EnglishWord) => (w.states[0] === "signed" && w.states[1] ? [LOOK[w.states[1]]] : w.states.map((x) => LOOK[x]));
const FACE: Record<Preset, string> = {
  nmm_yes_no_question: "Question: eyebrows up, head slightly forward", nmm_wh_question: "Question: eyebrows down, head tilted", nmm_negation: "Negative: the head shakes", nmm_conditional: "Condition: eyebrows up, head tilted", nmm_topic: "Topic: eyebrows up",
};

export default function DevSentences() {
  const plat = usePlatformSigns(), alpha = useDatos<AlphaEntry[]>("alfabeto.json").data;
  const takes = useQuery({ queryKey: ["sentence-takes"], queryFn: loadTakes, staleTime: Infinity }).data, lib = useQuery({ queryKey: ["clip-lib"], queryFn: loadClipLib, staleTime: Infinity }).data;
  const [draft, setDraft] = useState<string>(PILOT[0].text), [text, setText] = useState<string>(PILOT[0].text), [pick, setPick] = useState(0), [compare, setCompare] = useState(false), [clip, setClip] = useState(0);
  const mirrored = useSettings((s) => s.dominantHand) === "left";
  const { sentences, cut } = useMemo(() => (plat && takes ? translate(text, finder(plat, takes)) : { sentences: [], cut: false }), [text, plat, takes]);
  const s = sentences[Math.min(pick, sentences.length - 1)] as AslSentence | undefined;
  const plan = useQuery({ queryKey: ["sentence-plan", s?.text, s?.gloss.map((g) => g.label).join(" ")], enabled: !!s?.gloss.length && !!plat && !!takes && !!alpha && !!lib, staleTime: Infinity, retry: false,
    queryFn: async () => buildSentence(await unitsOf(s!, plat!, takes!, alpha!), lib!, s!.marks, s!.hold) });
  const id = PILOT.find((p) => p.text === s?.text)?.id, take = takes?.find((t) => t.id === id);
  const captured = useQuery({ queryKey: ["sentence-captured", id], enabled: compare && !!take && !!lib, staleTime: Infinity, retry: false,
    queryFn: async () => capturedSentence(await takeClip(take!, "Captured from the video"), take!.neutro ? await loadFrames(take!.neutro) : null, lib!) });
  const show = (t: string) => { setDraft(t); setText(t.trim()); setPick(0); setClip(0); };
  const now = plan.data?.unit[clip] ?? -1, face = s?.marks.find((m) => now >= m.from && now <= m.to);
  if (takes && !takes.length) return <Notice tone="amber" data-testid="no-takes">This test page needs the private clips of this computer (avatars/private/sentences).</Notice>;
  return (
    <div className="space-y-6" data-testid="dev-sentences">
      <div className="space-y-1">
        <h1 className="text-title">Text to ASL <Badge tone="amber" className="align-middle">Draft</Badge></h1>
        <p className="text-muted">Type everyday English and see what happens to each word. No fluent signer has reviewed this.</p>
      </div>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); show(draft); }}>
        <label htmlFor="sentence-text" className="sr-only">English text</label>
        <textarea id="sentence-text" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={MAX_CHARS} rows={2} data-testid="sentence-input"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); show(draft); } }}
          className="min-h-12 min-w-0 flex-1 basis-60 rounded-xl border border-field bg-white px-4 py-2 text-lg" />
        <Button type="submit" className="max-sm:w-full" data-testid="sentence-go">Show in ASL</Button>
        <p className="basis-full text-sm text-muted">Up to {MAX_SENTENCES} sentences and {MAX_CHARS} characters. {draft.length}/{MAX_CHARS}</p>
      </form>
      <ul className="flex flex-wrap gap-2" aria-label="Example sentences" data-testid="examples">
        {PILOT.map((p) => <li key={p.id}><button type="button" aria-pressed={text === p.text} onClick={() => show(p.text)} className={cn("min-h-12 rounded-xl border border-line px-4 py-2 text-left", text === p.text ? CHOSEN : "bg-white hover:bg-brand-100")}>{p.text}</button></li>)}
      </ul>
      {cut && <Notice tone="amber" data-testid="cut">Only the first {MAX_SENTENCES} sentences are shown.</Notice>}
      {(!plat || !takes) && <p role="status">Loading…</p>}
      {sentences.length > 1 && (
        <div role="group" aria-label="Sentence" className={GROUP}>{sentences.map((x, i) => <button key={i} type="button" aria-pressed={x === s} onClick={() => { setPick(i); setClip(0); }} className={segment(x === s)} data-testid={`pick-${i}`}>Sentence {i + 1}</button>)}</div>
      )}
      {s && <SentenceView s={s} now={now} onTry={show} />}
      {s && !s.gloss.length && <Notice tone="amber">There is nothing to sign in this sentence yet.</Notice>}
      {plan.isError && <Notice role="alert" tone="rose">Couldn't load this sentence: {String(plan.error)}</Notice>}
      {plan.data && s && (
        <section className="space-y-3" aria-label="Signer">
          <p className="min-h-8" data-testid="face-now">{face ? <Badge>{FACE[face.preset]}</Badge> : <span className="text-sm text-muted">Neutral face</span>}{!!s.marks.length && <span className="ml-2 text-sm text-muted">On Man the eyebrows are hard to see, so this text says what they do.</span>}</p>
          {/* `key`: el lienzo del reproductor toma su ancho al crearse */}
          <div className={cn("grid gap-6", compare && "lg:grid-cols-2")}>
            <div className="min-w-0 space-y-2">{compare && <h2 className="text-heading">Built from the dictionary</h2>}<SignPlayer key={compare ? "half" : "full"} clips={plan.data.sequence.clips} sequence={plan.data.sequence} mirrored={mirrored} onClip={setClip} noVideo signers={SIGNERS} /></div>
            {compare && captured.data && <div className="min-w-0 space-y-2" data-testid="captured"><h2 className="text-heading">Captured from the video</h2><SignPlayer clips={captured.data.clips} sequence={captured.data} mirrored={mirrored} noVideo signers={SIGNERS} /></div>}
          </div>
          {compare && captured.isError && <Notice role="alert" tone="rose">Couldn't load the captured sentence.</Notice>}
          {take && <Button variant="outline" aria-pressed={compare} onClick={() => setCompare((c) => !c)} data-testid="compare-sentence">{compare ? "Stop comparing" : "Compare with the video"}</Button>}
        </section>
      )}
      {s && <Answers key={s.text} s={s} take={take} compared={compare} />}
      <BlindTest />
    </div>
  );
}

function SentenceView({ s, now, onTry }: { s: AslSentence; now: number; onTry: (t: string) => void }) {
  return (
    <Card className="space-y-4" data-testid="sentence" data-pattern={s.pattern ?? "word-by-word"}>
      {s.guides.map((g) => (
        <Notice key={g.kind} tone="amber" data-testid={`guide-${g.kind}`}>
          <span>{g.text}{g.kind === "order" ? " Real ASL also uses its own word order, the face and space." : ""}</span>
          {g.try && <button type="button" onClick={() => onTry(g.try!)} className="mt-1 block min-h-11 text-left font-medium underline underline-offset-4" data-testid={`try-${g.kind}`}>Try writing: {g.try}</button>}
        </Notice>
      ))}
      <ol className="flex flex-wrap gap-2" aria-label="English" data-testid="english">
        {s.words.map((w, i) => {
          const on = w.gloss.includes(now);
          return (
            <li key={i} data-status={w.states.join("+")} data-word={w.text} aria-current={on || undefined} className={cn("rounded-xl border-2 px-3 py-2", on ? "border-hl-500 bg-hl-100" : "border-line bg-white")}>
              <span className={cn("block text-xl", on ? "font-bold underline underline-offset-4" : "font-medium")}>{w.states[0] === "skipped" ? <del>{w.text}</del> : w.text}</span>
              {lookOf(w).map(({ label, icon: Icon, tone }) => <span key={label} className={cn("flex items-center gap-1 text-sm", tone)}><Icon aria-hidden className="h-4 w-4 shrink-0" />{label}</span>)}
            </li>
          );
        })}
      </ol>
      <div>
        <h2 className="text-label text-muted">{s.pattern ? "Signs, in order (draft)" : "Signs, mostly in English order"}</h2>
        <ol className="flex flex-wrap gap-x-4 gap-y-1 text-lg" data-testid="gloss">{s.gloss.map((g, i) => <li key={i} aria-current={i === now || undefined} className={cn(i === now ? "font-bold underline underline-offset-4" : "")}>{g.label}</li>)}</ol>
      </div>
      {s.words.some((w) => w.tip) && (
        <section aria-label="What happens to each word" className="space-y-1">
          <h2 className="text-label text-muted">What happens to each word</h2>
          <ul className="divide-y divide-line" data-testid="why">{s.words.map((w, i) => (w.tip ? <WordGuide key={`${s.text}${i}`} w={w} /> : null))}</ul>
        </section>
      )}
    </Card>
  );
}
/** una palabra que no se seña tal cual: qué pasó, y en "Why?", por qué y de dónde sale */
function WordGuide({ w }: { w: EnglishWord }) {
  const [open, setOpen] = useState(false), id = useId(), rules = [...new Set(w.rules)];
  return (
    <li className="py-2" data-guide={w.text}>
      <div className="flex flex-wrap items-center gap-x-3">
        <p className="min-w-0 flex-1 basis-60"><strong>{w.text}</strong> · {w.tip}</p>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="min-h-11 px-2 font-medium text-brand-900 underline underline-offset-4">Why?<span className="sr-only"> About “{w.text}”</span></button>
      </div>
      <div id={id} hidden={!open} className="space-y-1 text-sm">
        {rules.map((r) => <p key={r}>{RULES[r].more} {!RULES[r].ok && <strong>To be confirmed by a fluent signer. </strong>}<a href={RULES[r].src} target="_blank" rel="noreferrer" className="underline underline-offset-4">Source<span className="sr-only"> for this rule (opens a new tab)</span></a> <span className="text-muted">({r})</span></p>)}
      </div>
    </li>
  );
}

const ANSWER = [["yes", "Yes"], ["partly", "Partly"], ["no", "No"]] as const;
function Answers({ s, take, compared }: { s: AslSentence; take?: Take; compared: boolean }) {
  const avatar = useSettings((x) => x.avatarView), [ok, setOk] = useState(""), [wrong, setWrong] = useState(""), [state, setState] = useState<"" | "saving" | "error" | { file: string }>("");
  useEffect(() => setState(""), [ok, wrong]);
  const save = async () => {
    setState("saving");
    try {
      const r = await fetch("/dev-sentences/answers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: s.text, gloss: s.gloss.map((g) => g.label).join(" "), avatar, compared: compared && !!take, understood: ok, wrong }) });
      if (!r.ok) throw new Error(String(r.status)); setState((await r.json()) as { file: string });
    } catch { setState("error"); }
  };
  return (
    <Card className="space-y-3" data-testid="answers">
      <fieldset className="space-y-2"><legend className="text-heading">Can you understand it?</legend>
        <div className="flex flex-wrap gap-4">{ANSWER.map(([v, l]) => <label key={v} className="flex min-h-11 items-center gap-2"><input type="radio" name="understood" value={v} checked={ok === v} onChange={() => setOk(v)} className="h-5 w-5 accent-brand-700" />{l}</label>)}</div>
      </fieldset>
      <label className="block space-y-1"><span className="font-medium">What looks wrong?</span>
        <textarea value={wrong} onChange={(e) => setWrong(e.target.value)} maxLength={2000} rows={3} className="w-full rounded-xl border border-field bg-white px-3 py-2" data-testid="wrong" /></label>
      <Button onClick={() => void save()} disabled={!ok || state === "saving"} data-testid="save-answers">Save my answers</Button>
      <p role="status" className="text-sm" data-testid="saved">{state === "error" ? "Couldn't save. Your text is still here: try again." : typeof state === "object" ? `Saved on this computer: ${state.file}` : ""}</p>
    </Card>
  );
}

const BROWS: Record<Brows, string> = { up: "Eyebrows up", down: "Eyebrows down", still: "No change" };
/** diez clips sin texto: ¿se notan las cejas? Las respuestas se enseñan solo al final */
function BlindTest() {
  const [on, setOn] = useState(false), [said, setSaid] = useState<Brows[]>([]), [failed, setFailed] = useState(false), n = said.length, item = BLIND[n] as (typeof BLIND)[number] | undefined;
  const plat = usePlatformSigns(), alpha = useDatos<AlphaEntry[]>("alfabeto.json").data, mirrored = useSettings((s) => s.dominantHand) === "left", avatar = useSettings((x) => x.avatarView);
  const takes = useQuery({ queryKey: ["sentence-takes"], queryFn: loadTakes, staleTime: Infinity }).data, lib = useQuery({ queryKey: ["clip-lib"], queryFn: loadClipLib, staleTime: Infinity }).data;
  const seq = useQuery({ queryKey: ["blind", n], enabled: on && !!item && !!plat && !!takes && !!alpha && !!lib, staleTime: Infinity, retry: false,
    queryFn: async () => { const s = translate(item!.text, finder(plat!, takes!)).sentences[0]; const q = browsOnly(buildSentence(await unitsOf(s, plat!, takes!, alpha!), lib!, []), item!.brows); return { ...q, clips: q.clips.map((c) => ({ ...c, label: "Clip" })) }; } });
  const say = async (b: Brows) => {
    setSaid((x) => [...x, b]);
    const r = await fetch("/dev-sentences/answers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: `blind ${n + 1}: ${item!.text}`, gloss: item!.brows, avatar, understood: b === item!.brows ? "yes" : "no", wrong: b }) }).catch(() => null);
    if (!r?.ok) setFailed(true);
  };
  return (
    <Card className="space-y-3" data-testid="blind">
      <h2 className="text-heading">Can you see the eyebrows?</h2>
      <p className="text-muted">Ten short clips with no text. Say what the eyebrows do. You see the results at the end.</p>
      {!on && <Button variant="outline" onClick={() => { setOn(true); setSaid([]); setFailed(false); }} data-testid="blind-start">Start the test</Button>}
      {on && item && (
        <div className="space-y-3">
          <p role="status">Clip {n + 1} of {BLIND.length}</p>
          {seq.isError && <Notice role="alert" tone="rose">Couldn't load this clip.</Notice>}
          {seq.data && <SignPlayer key={n} clips={seq.data.clips} sequence={seq.data} mirrored={mirrored} noVideo signers={SIGNERS} />}
          <div className="flex flex-wrap gap-2">{(Object.keys(BROWS) as Brows[]).map((b) => <Button key={b} variant="outline" disabled={!seq.data} onClick={() => void say(b)} data-testid={`blind-${b}`}>{BROWS[b]}</Button>)}</div>
        </div>
      )}
      {on && !item && (
        <div className="space-y-2" data-testid="blind-result">
          <p role="status" className="font-medium">{said.filter((b, i) => b === BLIND[i].brows).length} of {BLIND.length} right</p>
          <ol className="list-decimal pl-6">{BLIND.map((x, i) => <li key={i}>{BROWS[x.brows]}{said[i] !== x.brows && ` (you said: ${BROWS[said[i]]})`}</li>)}</ol>
          <Button variant="outline" onClick={() => { setSaid([]); setFailed(false); }}>Start again</Button>
        </div>
      )}
      {failed && <Notice role="alert" tone="rose">Couldn't save some of your answers on this computer.</Notice>}
    </Card>
  );
}
