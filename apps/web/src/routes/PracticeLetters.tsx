import { useMachine } from "@xstate/react";
import { Link, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { LETTERS24 } from "@signseal/asl-core";
import { CameraStage } from "@/components/CameraStage";
import { Feedback } from "@/components/Feedback";
import { HandAlert } from "@/components/HandAlert";
import { RuntimeGate } from "@/components/RuntimeGate";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { letterIndex, randomLetter, watchHint } from "@/lib/letters";
import { useLettersEngine } from "@/lib/useLetters";
import { useRuntime } from "@/lib/useRuntime";
import { practiceMachine } from "@/machines/practice";
import { PracticeTabs } from "./PracticeTabs";

export default function PracticeLetters() {
  const { t } = useTranslation();
  const search = useSearch({ strict: false }) as { letter?: string };
  const initial = useMemo(() => { const i = search.letter ? letterIndex(search.letter) : -1; return i >= 0 ? i : randomLetter(); }, [search.letter]);
  const video = useRef<HTMLVideoElement>(null);
  const rt = useRuntime("letters", video, true);
  const { engine, frame } = useLettersEngine(rt);
  const [state, send] = useMachine(practiceMachine, { input: { target: initial, timeoutMs: 7000 } });
  const [handAlert, setHandAlert] = useState(false);
  const target = state.context.target;

  useEffect(() => {
    if (!engine) return;
    if (state.matches("attempting")) engine.attempt(target); else engine.attempt(-1);
    return engine.on((f) => { if (f.decision) send({ type: "DECISION", d: f.decision, seconds: engine.elapsed }); });
  }, [engine, state.value, target, send]);
  useEffect(() => {
    if (!engine || !(state.matches("success") || state.matches("feedback"))) return;
    const h = engine.handSeen;
    setHandAlert(h.other >= 30 && h.other > 4 * h.declared);
  }, [engine, state.value]);

  const res = state.context.result;
  const otherLetter = res?.parecida != null ? LETTERS24[res.parecida] : undefined;
  const hint = res && (res.resultado === "casi" || res.resultado === "se_parecio_a_otra") ? watchHint(LETTERS24[target], otherLetter) : null;
  const live = state.matches("attempting") ? state.context.live : null;

  return (
    <div className="space-y-6">
      <PracticeTabs />
      <h1 className="text-3xl font-semibold">{t("practice.letters")}</h1>
      <RuntimeGate state={rt.state} retry={rt.retry} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <CameraStage video={video} framing={frame?.framing ?? null} needs="hand" tele={rt.tele} />
        <section aria-labelledby="target-h" className="space-y-4">
          <h2 id="target-h" className="text-lg text-muted">{t("practice.target")}</h2>
          <p data-testid="target-letter" className="font-display text-8xl font-semibold leading-none text-teal-900" aria-live="polite">{LETTERS24[target]}</p>
          <p className="text-sm"><Link to="/learn/letters/$letter" params={{ letter: LETTERS24[target] }} className="underline underline-offset-2">{t("learn.title")}: {LETTERS24[target]}</Link></p>
          {state.matches("waiting") && (
            <Button size="lg" disabled={rt.state.status !== "ready"} onClick={() => send({ type: "START" })} data-testid="start">{t("practice.start")}</Button>
          )}
          {state.matches("attempting") && (
            <Notice>{live?.motivo ? t(`practice.motivo.${live.motivo}`) : t("practice.hold")}</Notice>
          )}
          {res && (state.matches("success") || state.matches("feedback")) && (
            <>
              <Feedback d={res} otherLabel={otherLetter} hint={hint ? t(`practice.hint.${hint}`) : null} />
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => send({ type: "NEXT", target: randomLetter(target) })} data-testid="next">{t("practice.next")}</Button>
                <Button variant="outline" onClick={() => send({ type: "RETRY" })}>{t("practice.retry")}</Button>
              </div>
            </>
          )}
          <HandAlert show={handAlert} />
          <p className="text-sm text-muted">{t("practice.privacyShort")}</p>
        </section>
      </div>
    </div>
  );
}
