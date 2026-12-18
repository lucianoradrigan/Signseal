import { useMachine } from "@xstate/react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { LETTERS24 } from "@signseal/asl-core";
import { CameraStage } from "@/components/CameraStage";
import { RuntimeGate } from "@/components/RuntimeGate";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { randomLetter } from "@/lib/letters";
import { logLetter } from "@/lib/logBuilders";
import { useLettersEngine } from "@/lib/useLetters";
import { useRuntime } from "@/lib/useRuntime";
import { practiceMachine } from "@/machines/practice";
import { useSettings } from "@/store/settings";
import { PracticeTabs } from "./PracticeTabs";

const ROUND = 5;
/** Modo velocidad: speed_drill_time (fin de la primera ventana "correcto" / 30 fps). Mejor marca solo en este dispositivo. */
export default function PracticeSpeed() {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const rt = useRuntime("letters", video, true);
  const { engine, frame } = useLettersEngine(rt);
  const [state, send] = useMachine(practiceMachine, { input: { target: randomLetter(), timeoutMs: 15000 } });
  const [times, setTimes] = useState<{ letter: string; s: number | null; best: boolean }[]>([]);
  const record = useSettings((s) => s.recordSpeed);
  const bests = useSettings((s) => s.speedBest);
  const target = state.context.target;
  const done = times.length >= ROUND;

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
    if (done || !(state.matches("success") || state.matches("feedback"))) return;
    const id = setTimeout(() => send({ type: "NEXT", target: randomLetter(target) }), 900);
    return () => clearTimeout(id);
  }, [state.value, done, target, send]);

  return (
    <div className="space-y-6">
      <PracticeTabs />
      <h1 className="text-3xl font-semibold">{t("practice.speed")}</h1>
      <RuntimeGate state={rt.state} retry={rt.retry} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <CameraStage video={video} framing={frame?.framing ?? null} needs="hand" tele={rt.tele} />
        <section className="space-y-4">
          {!done && <p data-testid="target-letter" key={target} aria-live="polite" className="animate-next font-display text-8xl font-semibold text-teal-900">{LETTERS24[target]}</p>}
          {state.matches("waiting") && (
            <Button size="lg" disabled={rt.state.status !== "ready"} onClick={() => { setTimes([]); send({ type: "START" }); }}>{t("practice.speedGo")}</Button>
          )}
          {state.matches("attempting") && !done && <p className="text-muted">{t("practice.hold")}</p>}
          {bests[LETTERS24[target]] !== undefined && !done && (
            <p className="text-sm">{t("practice.speedBest")}: {bests[LETTERS24[target]].toFixed(2)} {t("common.seconds")}</p>
          )}
          <Card>
            <ol className="space-y-2" aria-label={t("practice.speedTime")}>
              {times.map((x, i) => (
                <li key={i} className="flex items-center justify-between gap-3">
                  <span className="font-display text-2xl">{x.letter}</span>
                  <span>{x.s === null ? t("practice.result.sin_evidencia") : t("practice.speedDone", { s: x.s.toFixed(2) })}</span>
                  {x.best && <Badge tone="moss">{t("practice.speedNew")}</Badge>}
                </li>
              ))}
            </ol>
          </Card>
          {done && <Button onClick={() => { setTimes([]); send({ type: "NEXT", target: randomLetter(target) }); }}>{t("practice.retry")}</Button>}
        </section>
      </div>
    </div>
  );
}
