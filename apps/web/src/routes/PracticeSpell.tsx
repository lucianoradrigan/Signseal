import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { type HeldLetter, LETTERS24 } from "@signseal/asl-core";
import { CameraStage } from "@/components/CameraStage";
import { LetterAvatar } from "@/components/LetterAvatar";
import { PracticeLayout, SessionBar } from "@/components/PracticeLayout";
import { RuntimeGate } from "@/components/RuntimeGate";
import { Button, CHOSEN } from "@/components/ui/button";
import { letterIndex, SPELL_WORDS } from "@/lib/letters";
import { logHeld } from "@/lib/logBuilders";
import { letterStage } from "@/lib/stage";
import { useHandBox } from "@/lib/useHandBox";
import { useLettersEngine } from "@/lib/useLetters";
import { useRuntime } from "@/lib/useRuntime";
import { cn } from "@/lib/utils";

type Rhythm = "beginner" | "fast";
const FAST_FRAMES = 13 + 4;        // manifest: ritmos_deletreo.rapido (sostén máx. 13 + transición 4)

/** Deletreo sostenido (held_letter_sequence, incremental). Principiante: sin límite por letra; rápido: metrónomo. */
export default function PracticeSpell() { return <SpellView avatar />; }

const okWord = (w: string) => /^[A-IK-Y]{2,10}$/.test(w);
/** `words`: lista de palabras ofrecidas; siempre se puede escribir una propia (solo letras estáticas: sin J ni Z). */
export function SpellView({ words = SPELL_WORDS, onDone, avatar = false }: { words?: string[]; onDone?: (word: string, results: HeldLetter[]) => void; avatar?: boolean }) {
  const { t } = useTranslation();
  const [custom, setCustom] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const rt = useRuntime("letters", video, true);
  const { engine, seen } = useLettersEngine(rt);
  const [word, setWord] = useState(words[0]);
  const [rhythm, setRhythm] = useState<Rhythm>("beginner");
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<HeldLetter[]>([]);
  const [beat, setBeat] = useState(0);
  // al terminar de ajustar, la palabra empieza de nuevo
  const box = useHandBox(true, video, rt, engine, { pause: () => { setRunning(false); return running; }, resume: () => setRunning(true) });

  useEffect(() => {
    if (!engine || !running) return;
    engine.spell([...word].map(letterIndex), rhythm === "fast" ? FAST_FRAMES : null);
    setResults([]);
    const off = engine.on((f) => {
      if (!f.held?.length) return;
      const all = engine.heldResults;
      setResults([...all]);
      if (rt.runtime.current) for (const h of f.held) void logHeld(engine, rt.runtime.current, word, all.indexOf(h), h);
    });
    return () => { off(); engine.attempt(-1); };
  }, [engine, running, word, rhythm]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (results.length >= word.length && running) { setRunning(false); onDone?.(word, results); } }, [results, word]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!running || rhythm !== "fast") return;
    const id = setInterval(() => setBeat((b) => b + 1), (FAST_FRAMES / 30) * 1000);
    return () => clearInterval(id);
  }, [running, rhythm]);

  const cur = results.length;
  const next = running && cur < word.length, long = word.length > 6;       // una palabra larga cabe en una fila de la barra
  return (
    <PracticeLayout title={<h1 className="text-title">{t("practice.spell")}</h1>} gate={<RuntimeGate state={rt.state} retry={rt.retry} />}
      stage={
        <CameraStage video={video} state={letterStage(next ? "attempt" : "idle", seen, word[cur])} item={running ? word[cur] : word} box={box} seen={seen} tele={rt.tele} bar={
          <SessionBar progress={
            <ol className={cn("flex flex-wrap", long ? "gap-1" : "gap-1.5")} aria-label={t("practice.spellWord")} data-testid="spell-letters">
              {[...word].map((c, i) => {
                const r = results[i], now = running && i === cur;
                return (
                  <li key={i} aria-current={now ? "step" : undefined}
                    className={cn("flex h-12 items-center justify-center rounded-lg font-semibold", long ? "w-7 text-xl" : "w-8 text-2xl @md:w-10",
                      r?.resultado === "aceptada" ? "bg-success-bg text-success-ink" : r ? "bg-retry-bg text-retry-ink" : now ? "animate-next bg-brand-900 text-paper" : "bg-brand-100 text-brand-950")}
                  >
                    {c}
                    <span className="sr-only">{r ? (r.resultado === "aceptada" ? t("practice.spellAccepted") : t(`practice.result.${r.resultado}`)) : ""}</span>
                  </li>
                );
              })}
            </ol>}>
            {next && rhythm === "fast" && <span key={beat} aria-hidden className="metronome-beat mx-2 inline-block h-4 w-4 rounded-full bg-amber-600" />}
            {!running ? (
              <Button size="lg" disabled={rt.state.status !== "ready" || box?.adjusting} onClick={() => setRunning(true)} data-testid="start">{t("practice.start")}</Button>
            ) : (
              <Button variant="outline" onClick={() => setRunning(false)}>{t("practice.stop")}</Button>
            )}
          </SessionBar>} />
      }
      reference={avatar && (
        <div data-testid="avatar-help"><LetterAvatar text={next ? word[cur] : word} rate={rhythm === "fast" ? 2 : 1} zoom /></div>
      )}>
      {!running && results.length >= word.length && results.length > 0 && <p role="status" className="text-heading">{t("practice.spellFinished")}</p>}
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        <label className="flex flex-col gap-1 text-sm font-medium">{t("practice.spellWord")}
          <select className="min-h-12 rounded-xl border border-field bg-white px-3 text-base" value={word} disabled={running}
            onChange={(e) => setWord(e.target.value)}>
            {[...new Set([...words, ...(okWord(word) && !words.includes(word) ? [word] : [])])].map((w) => <option key={w}>{w}</option>)}
          </select>
        </label>
        <form className="flex flex-col gap-1 text-sm font-medium" onSubmit={(e) => { e.preventDefault(); const w = custom.toUpperCase(); if (okWord(w)) { setWord(w); setCustom(""); } }}>
          <label htmlFor="spell-custom">Or type your own word</label>
          <div className="flex gap-2">
            <input id="spell-custom" value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^a-zA-Z]/g, "").slice(0, 10))} disabled={running}
              className="min-h-12 w-36 rounded-xl border border-field bg-white px-3 text-base uppercase" data-testid="spell-custom" aria-describedby="spell-custom-help" />
            <Button type="submit" variant="outline" disabled={running || !okWord(custom.toUpperCase())} data-testid="spell-use">Use</Button>
          </div>
          <span id="spell-custom-help" className="text-sm font-normal text-muted">2–10 letters, no J or Z (they need movement).</span>
        </form>
        <fieldset className="flex flex-col gap-1 text-sm font-medium">
          <legend>{t("practice.spellRhythm")}</legend>
          <div className="flex gap-2">
            {(["beginner", "fast"] as Rhythm[]).map((r) => (
              <label key={r} className={cn("flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-3 py-1", rhythm === r ? `border-transparent ${CHOSEN}` : "border-field")}>
                <input type="radio" name="rhythm" value={r} checked={rhythm === r} disabled={running} onChange={() => setRhythm(r)} />
                {t(`practice.${r}`)}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <p className="text-sm text-muted">{t("practice.privacyShort")}</p>
    </PracticeLayout>
  );
}
