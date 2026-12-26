import { useMachine } from "@xstate/react";
import { Link } from "@tanstack/react-router";
import { Pause } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { LETTERS24 } from "@signseal/asl-core";
import { CameraStage } from "@/components/CameraStage";
import { Feedback } from "@/components/Feedback";
import { HandAlert } from "@/components/HandAlert";
import { PracticeLayout, SessionBar } from "@/components/PracticeLayout";
import { ReportProblem } from "@/components/ReportProblem";
import { logLetter } from "@/lib/logBuilders";
import { RuntimeGate } from "@/components/RuntimeGate";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { HandViewer } from "@/components/HandViewer";
import { useDatos } from "@/lib/catalog";
import { useSettings } from "@/store/settings";
import { randomLetter, watchHint, watchPairFor } from "@/lib/letters";
import { letterStage } from "@/lib/stage";
import { useHandBox } from "@/lib/useHandBox";
import { useLettersEngine } from "@/lib/useLetters";
import { useRuntime } from "@/lib/useRuntime";
import { practiceMachine } from "@/machines/practice";

export interface LetterPracticeProps {
  initial: number;
  /** siguiente objetivo (por defecto, al azar) */
  pick?: (current: number) => number;
  /** se llama con cada resultado final (test drive) */
  onResult?: (r: { resultado: string; parecida?: number | null }, target: number, handAlert: boolean) => void;
  /** recuadro de la mano; sin él cuenta en cualquier parte de la cámara */
  handBox?: boolean;
}
/** Práctica letra a letra, con el botón "Next": la usa la prueba guiada. La de Practice letters avanza sola (`routes/PracticeLetters.tsx`). */
export function LetterPracticeView({ initial, pick = randomLetter, onResult, handBox = true }: LetterPracticeProps) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const rt = useRuntime("letters", video, true);
  const { engine, seen } = useLettersEngine(rt);
  const [state, send] = useMachine(practiceMachine, { input: { target: initial, timeoutMs: 7000 } });
  const [handAlert, setHandAlert] = useState(false);
  const target = state.context.target;
  const [signed, setSigned] = useState(0), [last, setLast] = useState<{ letter: string; s: number } | null>(null);      // de esta visita; no se guardan
  const box = useHandBox(handBox, video, rt, engine, {
    waiting: state.matches("waiting") && !state.context.attempts,
    pause: () => { const running = state.matches("attempting"); if (running) send({ type: "STOP" }); return running; },
    resume: () => send({ type: "START" }),
  });

  useEffect(() => {
    if (!engine) return;
    if (state.matches("attempting")) engine.attempt(target); else engine.attempt(-1);
    return engine.on((f) => { if (f.decision) send({ type: "DECISION", d: f.decision, seconds: engine.elapsed }); });
  }, [engine, state.value, target, send]);
  const [logId, setLogId] = useState<string | null>(null);
  useEffect(() => {
    if (!engine || !(state.matches("success") || state.matches("feedback"))) { setLogId(null); return; }
    const h = engine.handSeen;
    const alert = h.other >= 30 && h.other > 4 * h.declared;
    setHandAlert(alert);
    const r = state.context.result;
    if (r && rt.runtime.current) void logLetter(engine, rt.runtime.current, "letters", target, r, engine.elapsed, alert).then(setLogId);
    if (r) onResult?.(r, target, alert);
    if (state.matches("success")) { setSigned((n) => n + 1); if (state.context.seconds !== null) setLast({ letter: LETTERS24[target], s: state.context.seconds }); }
  }, [engine, state.value]); // eslint-disable-line react-hooks/exhaustive-deps

  const res = state.context.result;
  const otherLetter = res?.parecida != null ? LETTERS24[res.parecida] : undefined;
  const hint = res && (res.resultado === "casi" || res.resultado === "se_parecio_a_otra") ? watchHint(LETTERS24[target], otherLetter) : null;
  const live = state.matches("attempting") ? state.context.live : null;
  const alpha = useDatos<{ letra: string; mano: number[][] }[]>("alfabeto.json").data;
  const ref = alpha?.find((a) => a.letra === LETTERS24[target]);
  const left = useSettings((s) => s.dominantHand) === "left";
  const pre = watchPairFor(LETTERS24[target]);

  const waiting = state.matches("waiting"), attempting = state.matches("attempting"), done = !!res && (state.matches("success") || state.matches("feedback"));
  return (
    <PracticeLayout title={<h1 className="text-title">{t("practice.letters")}</h1>} gate={<RuntimeGate state={rt.state} retry={rt.retry} />}
      stage={
        <CameraStage video={video} state={letterStage(attempting ? "attempt" : state.matches("success") ? "success" : state.matches("feedback") ? "miss" : "idle", seen, LETTERS24[target])}
          item={LETTERS24[target]} box={box} seen={seen} tele={rt.tele} bar={
            <SessionBar progress={t("practice.bar.signed", { count: signed })} last={last && t("practice.bar.last", { item: last.letter, s: last.s.toFixed(1) })}>
              {waiting && <Button size="lg" disabled={rt.state.status !== "ready" || box?.adjusting} onClick={() => send({ type: "START" })} data-testid="start">{t(state.context.attempts ? "practice.bar.resume" : "practice.start")}</Button>}
              {attempting && <Button variant="outline" onClick={() => send({ type: "STOP" })} data-testid="pause"><Pause aria-hidden className="h-5 w-5" /> {t("practice.bar.pause")}</Button>}
              {done && <>
                <Button disabled={box?.adjusting} onClick={() => send({ type: "NEXT", target: pick(target) })} data-testid="next">{t("practice.next")}</Button>
                <Button variant="outline" disabled={box?.adjusting} onClick={() => send({ type: "RETRY" })}>{t("practice.retry")}</Button>
              </>}
            </SessionBar>} />
      }
      reference={ref && <div className="w-40" data-testid="reference"><HandViewer points={ref.mano} mode="3d" mirrored={left} label={`${t("practice.reference")}: ${LETTERS24[target]}`} /></div>}>
      <h2 className="sr-only">{t("practice.target")}: {LETTERS24[target]}</h2>
      {attempting && <Notice>{live?.motivo ? t(`practice.live.${live.motivo}`, { defaultValue: t("practice.hold") }) : t("practice.hold")}</Notice>}
      {done && (
        <>
          <Feedback d={res} otherLabel={otherLetter} hint={hint ? t(`practice.hint.${hint}`) : null}
            otherLink={otherLetter && <Link to="/learn/letters/$letter" params={{ letter: otherLetter }} className="inline-flex min-h-12 items-center underline underline-offset-2">{t("practice.seeOther", { other: otherLetter })}</Link>} />
          <ReportProblem key={logId ?? "none"} attemptId={logId} />
        </>
      )}
      {pre && !res && <Notice tone="amber" data-testid="watch-pair">{t("practice.watch", { hint: t(`practice.hint.${pre}`) })}</Notice>}
      <HandAlert show={handAlert} />
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <Link to="/learn/letters/$letter" params={{ letter: LETTERS24[target] }} className="text-ink underline underline-offset-2">{t("practice.session.see", { item: `the letter ${LETTERS24[target]}` })}</Link>
        <span>{t("practice.privacyShort")}</span>
      </p>
    </PracticeLayout>
  );
}
