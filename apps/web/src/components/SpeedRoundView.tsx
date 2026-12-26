import { useMachine } from "@xstate/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { LETTERS24 } from "@signseal/asl-core";
import { CameraStage } from "@/components/CameraStage";
import { PracticeLayout, SessionBar } from "@/components/PracticeLayout";
import { RuntimeGate } from "@/components/RuntimeGate";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";
import { randomLetter } from "@/lib/letters";
import { logLetter } from "@/lib/logBuilders";
import { letterStage } from "@/lib/stage";
import { useHandBox } from "@/lib/useHandBox";
import { useLettersEngine } from "@/lib/useLetters";
import { useRuntime } from "@/lib/useRuntime";
import { cn } from "@/lib/utils";
import { practiceMachine } from "@/machines/practice";
import { useSettings } from "@/store/settings";

/**
 * Ronda por tiempo de la prueba guiada: todas las letras que salgan en `seconds`. `onDone` recibe los tiempos. La de Letter speed, de 5 letras y manos
 * libres, es `components/LetterSession.tsx`. No guarda en `signseal-timings`: es otro ejercicio, sin avatar y contra el reloj.
 */
export function SpeedRoundView({ seconds, onDone }: { seconds: number; onDone?: (times: { letter: string; s: number | null }[]) => void }) {
  const { t } = useTranslation();
  const [timeUp, setTimeUp] = useState(false);
  const [round, setRound] = useState(0);              // rondas empezadas: cada una tiene su propio reloj
  const video = useRef<HTMLVideoElement>(null);
  const rt = useRuntime("letters", video, true);
  const { engine, seen } = useLettersEngine(rt);
  const [state, send] = useMachine(practiceMachine, { input: { target: randomLetter(), timeoutMs: 15000 } });
  const [times, setTimes] = useState<{ letter: string; s: number | null; best: boolean }[]>([]);
  const record = useSettings((s) => s.recordSpeed);
  const bests = useSettings((s) => s.speedBest);
  const target = state.context.target, attempting = state.matches("attempting");
  const done = timeUp && !attempting;
  useEffect(() => { if (done) onDone?.(times); }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = useHandBox(true, video, rt, engine, {
    waiting: !round,
    // el reloj de la ronda no se detiene: al ajustar el recuadro se empieza otra
    pause: () => { if (!done) { setRound(0); setTimeUp(false); setTimes([]); send({ type: "STOP" }); } return false; },
    resume: () => {},
  }), adjusting = !!box?.adjusting;
  const startRound = () => {
    setTimes([]); setTimeUp(false); setRound((n) => n + 1); send({ type: "START" });
  };
  useEffect(() => {
    if (!round) return;
    const id = setTimeout(() => setTimeUp(true), seconds * 1000);
    return () => clearTimeout(id);
  }, [seconds, round]);

  useEffect(() => {
    if (!engine) return;
    if (state.matches("attempting")) engine.attempt(target); else engine.attempt(-1);
    return engine.on((f) => { if (f.decision) send({ type: "DECISION", d: f.decision, seconds: engine.elapsed }); });
  }, [engine, state.value, target, send]);

  useEffect(() => {
    if (!(state.matches("success") || state.matches("feedback"))) return;
    const letter = LETTERS24[target];
    const s = state.matches("success") ? state.context.seconds : null;
    const best = s !== null && record(letter, s);
    setTimes((x) => [...x, { letter, s, best }]);
    const r = state.context.result;
    if (engine && r && rt.runtime.current) void logLetter(engine, rt.runtime.current, "speed", target, r, s, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.value]);
  useEffect(() => {
    if (done || adjusting || !(state.matches("success") || state.matches("feedback"))) return;
    const id = setTimeout(() => send({ type: "NEXT", target: randomLetter(target) }), 900);
    return () => clearTimeout(id);
  }, [state.value, done, adjusting, target, send]);

  const last = times.at(-1), best = bests[LETTERS24[target]];
  return (
    <PracticeLayout title={<h1 className="text-title">{t("practice.speed")}</h1>} gate={<RuntimeGate state={rt.state} retry={rt.retry} />}
      stage={
        <CameraStage video={video} state={letterStage(done ? "idle" : attempting ? "attempt" : state.matches("success") ? "success" : state.matches("feedback") ? "miss" : "idle", seen, LETTERS24[target], true)}
          item={done ? null : LETTERS24[target]} box={box} seen={seen} tele={rt.tele} bar={
            <SessionBar progress={times.length > 0 && t("practice.bar.signed", { count: times.filter((x) => x.s !== null).length })}
              last={last && (last.s === null ? t("practice.bar.lastMissed", { item: last.letter }) : t("practice.bar.last", { item: last.letter, s: last.s.toFixed(2) }))}>
              {state.matches("waiting") && <Button size="lg" disabled={rt.state.status !== "ready" || adjusting} onClick={startRound} data-testid="start">{t("practice.start")}</Button>}
            </SessionBar>} />
      }>
      {attempting && <p className="text-muted">{t("practice.hold")}</p>}
      {attempting && !timeUp && <p className="text-sm tabular-nums text-muted" aria-live="off">Round of {seconds} s: sign as many letters as you can.</p>}
      {done && <p role="status" className="text-heading tabular-nums" data-testid="speed-done">Time! {times.filter((x) => x.s !== null).length} letters signed.</p>}
      {times.length > 0 && (
        <ol className="flex flex-wrap gap-2" aria-label={t("practice.speedTime")} data-testid="speed-times">
          {times.map((x, i) => (
            <li key={i} className="flex min-h-12 items-center gap-2 rounded-xl border border-line bg-card px-3 py-1">
              <span className="w-[1.1em] text-center text-2xl font-semibold">{x.letter}</span>
              <span className={cn("tabular-nums", x.s === null && "text-muted")}>{x.s === null ? t("practice.bar.missed") : `${x.s.toFixed(2)} ${t("common.seconds")}`}</span>
              {x.best && <Badge tone="moss">{t("practice.speedNew")}</Badge>}
            </li>
          ))}
        </ol>
      )}
      {best !== undefined && !done && <p className="text-sm tabular-nums">{t("practice.speedBest")} ({LETTERS24[target]}): {best.toFixed(2)} {t("common.seconds")}</p>}
      <p className="text-sm text-muted">{t("practice.privacyShort")}</p>
    </PracticeLayout>
  );
}
