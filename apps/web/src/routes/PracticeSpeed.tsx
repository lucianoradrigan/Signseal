import { useMachine } from "@xstate/react";
import { Pause } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { LETTERS24 } from "@signseal/asl-core";
import { CameraStage } from "@/components/CameraStage";
import { LetterAvatar } from "@/components/LetterAvatar";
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

const ROUND = 5;
/** Modo velocidad: speed_drill_time (fin de la primera ventana "correcto" / 30 fps). Mejor marca solo en este dispositivo. */
export default function PracticeSpeed() { return <SpeedView avatar />; }

/** `seconds`: ronda por tiempo (test drive: 30 s) en vez de 5 letras; `onDone` recibe los tiempos. */
export function SpeedView({ seconds, onDone, avatar = false }: { seconds?: number; onDone?: (times: { letter: string; s: number | null }[]) => void; avatar?: boolean }) {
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
  const target = state.context.target;
  const done = seconds ? timeUp && !state.matches("attempting") : times.length >= ROUND;
  useEffect(() => { if (done) onDone?.(times); }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = useHandBox(true, video, rt, engine, {
    pause: () => {
      const running = state.matches("attempting");
      if (seconds && !done) { setRound(0); setTimes([]); send({ type: "STOP" }); return false; }     // el reloj de la ronda no se detiene: se empieza otra
      if (running) send({ type: "STOP" });
      return running;
    },
    resume: () => send({ type: "START" }),
  }), adjusting = !!box?.adjusting;
  const startRound = () => {
    setTimes([]); setTimeUp(false); setRound((n) => n + 1); send({ type: "START" });
  };
  useEffect(() => {
    if (!seconds || !round) return;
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

  const attempting = state.matches("attempting"), last = times.at(-1), best = bests[LETTERS24[target]];
  /** si se pausó con la letra ya cerrada, sigue otra */
  const resume = () => send({ type: "START", target: last?.letter === LETTERS24[target] ? randomLetter(target) : target });
  return (
    <PracticeLayout title={<h1 className="text-title">{t("practice.speed")}</h1>} gate={<RuntimeGate state={rt.state} retry={rt.retry} />}
      stage={
        <CameraStage video={video} state={letterStage(done ? "idle" : attempting ? "attempt" : state.matches("success") ? "success" : state.matches("feedback") ? "miss" : "idle", seen, LETTERS24[target], true)}
          item={done ? null : LETTERS24[target]} box={box} seen={seen} tele={rt.tele} bar={
            <SessionBar progress={seconds ? times.length > 0 && t("practice.bar.signed", { count: times.filter((x) => x.s !== null).length }) : t("practice.bar.of", { n: times.length, total: ROUND })}
              last={last && (last.s === null ? t("practice.bar.lastMissed", { item: last.letter }) : t("practice.bar.last", { item: last.letter, s: last.s.toFixed(2) }))}>
              {state.matches("waiting") && (
                <Button size="lg" disabled={rt.state.status !== "ready" || adjusting} onClick={() => (times.length && !seconds ? resume() : startRound())} data-testid="start">{t(times.length && !seconds ? "practice.bar.resume" : "practice.speedGo")}</Button>
              )}
              {/* el reloj de la ronda de 30 s no se detiene */}
              {!done && !seconds && !state.matches("waiting") && <Button variant="outline" onClick={() => send({ type: "STOP" })} data-testid="pause"><Pause aria-hidden className="h-5 w-5" /> {t("practice.bar.pause")}</Button>}
              {done && !seconds && <Button disabled={adjusting} onClick={() => { setTimes([]); send({ type: "NEXT", target: randomLetter(target) }); }}>{t("practice.retry")}</Button>}
            </SessionBar>} />
      }
      reference={avatar && <div data-testid="avatar-help"><LetterAvatar text={LETTERS24[target]} rate={1} zoom /></div>}>
      {attempting && !done && <p className="text-muted">{t("practice.hold")}</p>}
      {seconds && attempting && !timeUp && <p className="text-sm tabular-nums text-muted" aria-live="off">Round of {seconds} s: sign as many letters as you can.</p>}
      {done && seconds && <p role="status" className="text-heading tabular-nums" data-testid="speed-done">Time! {times.filter((x) => x.s !== null).length} letters signed.</p>}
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
