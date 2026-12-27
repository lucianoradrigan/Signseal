/** Práctica seña a seña, con los botones "Next" y "Try again": la usa la prueba guiada. La de Word practice avanza sola (`WordSession.tsx`). */
import { useMachine } from "@xstate/react";
import { Pause } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BAR, CameraStage, fit, StageItem } from "@/components/CameraStage";
import { HandAlert } from "@/components/HandAlert";
import { PracticeLayout, SessionBar } from "@/components/PracticeLayout";
import { ReportProblem } from "@/components/ReportProblem";
import { RuntimeGate } from "@/components/RuntimeGate";
import { SignPlayer } from "@/components/SignPlayer";
import { Button } from "@/components/ui/button";
import { Badge, Notice } from "@/components/ui/card";
import { WordFeedback } from "@/components/WordFeedback";
import { LaptopOnly, useWordDownload, WordGate, WordTitle } from "@/components/WordGate";
import type { Catalog } from "@/lib/catalog";
import { isPortraitCamera } from "@/lib/device";
import { logWord } from "@/lib/logBuilders";
import { type Sign, useLimitations, useTemplate } from "@/lib/signs";
import { useRuntime } from "@/lib/useRuntime";
import { useStill, useWordsEngine } from "@/lib/useWords";
import { wordTuning } from "@/lib/wordTuning";
import { practiceMachine } from "@/machines/practice";
import { useSettings } from "@/store/settings";

export interface WordsProps {
  /** secuencia de sign_id; al terminar la lista se vuelve al azar */
  targets: string[];
  onResult?: (r: { resultado: string; motivo?: string }, signId: string, faceRate: number) => void;
}
export const WordPracticeView = (p: WordsProps) => <WordGate>{(cat, signs) => <Inner {...p} cat={cat} signs={signs} />}</WordGate>;

function Inner({ targets, onResult, cat, signs }: WordsProps & { cat: Catalog; signs: Sign[] }) {
  const { t } = useTranslation();
  const lim = useLimitations().data;
  const classes = cat.manifest.modelos.m2_palabras_v4.classes as string[];
  const { go, notice } = useWordDownload(cat), [portrait, setPortrait] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const rt = useRuntime("words", video, go && !portrait);
  const { engine, frame, room } = useWordsEngine(rt), [tuning] = useState(wordTuning);
  const mirrored = useSettings((s) => s.dominantHand) === "left";
  const seq = useRef(0);
  const pick = (exclude?: number) => {
    if (seq.current < targets.length - 1) { seq.current++; const k = classes.indexOf(targets[seq.current]); if (k >= 0) return k; }
    const pool = classes.map((c, i) => [c, i] as const).filter(([c]) => c.startsWith("ASLLEX:"));
    let k = pool[Math.floor(Math.random() * pool.length)]?.[1] ?? 0;
    if (k === exclude && pool.length > 1) k = pool[(pool.findIndex(([, i]) => i === k) + 1) % pool.length][1];
    return k;
  };
  const initial = useMemo(() => (classes.includes(targets[0]) ? classes.indexOf(targets[0]) : pick()), [classes.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [state, send] = useMachine(practiceMachine, { input: { target: initial, timeoutMs: 15000 } });
  const target = state.context.target;
  const [handAlert, setHandAlert] = useState(false);
  const [signed, setSigned] = useState(0);
  const [logId, setLogId] = useState<string | null>(null);

  useEffect(() => { if (rt.state.status === "ready") setPortrait(isPortraitCamera(rt.camera.current?.track)); }, [rt.state.status, rt.camera]);
  useEffect(() => {
    if (!engine) return;
    if (state.matches("attempting")) engine.begin(target); else engine.cancel();
    return engine.onResult((r) => {
      setHandAlert(r.handAlert); send({ type: "RESULT", d: { ...r.decision, cause: tuning.advice ? r.cause : null } });
      if (r.decision.resultado === "correcto") setSigned((n) => n + 1);
      onResult?.(r.decision, classes[target], r.faceRate);
      setLogId(null);
      if (rt.runtime.current) void logWord(engine, rt.runtime.current, classes, target, r, (id) => signs.find((x) => x.sign_id === id)?.glosa ?? id).then(setLogId);
    });
  }, [engine, state.value, target, send]);

  const signId = classes[target], byId = (id: string | null) => signs.find((s) => s.sign_id === id), sign = byId(signId);
  const limitation = lim?.find((l) => l.sign_id === signId && l.ui_warning);
  const res = state.context.result;
  const tpl = useTemplate(sign, cat.index.package);
  const clips = useMemo(() => (tpl.data && sign ? [{ label: sign.glosa, kind: "sign" as const, frames: tpl.data, id: sign.sign_id }] : []), [tpl.data, sign]);
  const [slow, setSlow] = useState(0), still = useStill(state.matches("attempting"), !!frame?.active);

  if (portrait) return <LaptopOnly />;
  const waiting = state.matches("waiting"), attempting = state.matches("attempting"), done = !!res && (state.matches("success") || state.matches("feedback"));
  const name = sign?.glosa ?? signId;
  return (
    <PracticeLayout tabs={false} reveal={slow} title={<WordTitle />} gate={<>{notice}<RuntimeGate state={rt.state} retry={rt.retry} /></>}
      stage={
        <div className="space-y-3">
          <div className="@container" style={fit(16 / 9)}>
            <CameraStage video={video} framing={go ? frame?.framing ?? null : null} needs="full" tele={rt.tele} overlay={name && <StageItem text={name} testId="target-word" />} />
          </div>
          {go && (
            <div data-testid="session-bar" className={BAR}>
              <SessionBar progress={t("practice.bar.signed", { count: signed })}>
                {waiting && <Button size="lg" disabled={rt.state.status !== "ready"} onClick={() => send({ type: "START" })} data-testid="start">{t(state.context.attempts ? "practice.bar.resume" : "practice.start")}</Button>}
                {attempting && <Button variant="outline" onClick={() => send({ type: "STOP" })} data-testid="pause"><Pause aria-hidden className="h-5 w-5" /> {t("practice.bar.pause")}</Button>}
                {done && <>
                  <Button onClick={() => send({ type: "NEXT", target: pick(target) })} data-testid="next">{t("practice.next")}</Button>
                  <Button variant="outline" onClick={() => send({ type: "RETRY" })}>{t("practice.retry")}</Button>
                </>}
              </SessionBar>
            </div>
          )}
        </div>
      }
      reference={clips.length > 0 && (
        <div className="space-y-2" data-testid="reference">
          <SignPlayer clips={clips} mirrored={mirrored} slow={slow} compact practice handZoom quiet={still && tuning.quiet} />
          <Badge tone="amber">{t("practice.referenceNote")}</Badge>
        </div>
      )}>
      <h2 className="sr-only">{t("practice.targetWord")}: {name}</h2>
      {limitation && <Notice tone="amber">{t("practice.limitation", { reason: limitation.reason })}</Notice>}
      {room && !attempting && <Notice tone="amber" data-testid="room-advice">{t(`practice.room.${room}`)}</Notice>}
      {attempting && <Notice>{frame?.active ? "…" : t("practice.targetWord")}</Notice>}
      {done && (
        <>
          <WordFeedback d={res} signId={signId} other={byId(res.parecida != null ? classes[res.parecida] : null)}>
            {(res.resultado === "casi" || res.resultado === "se_parecio_a_otra") && clips.length > 0 && (
              <Button variant="outline" onClick={() => setSlow((x) => x + 1)} data-testid="slow">{t("practice.slow")}</Button>
            )}
          </WordFeedback>
          <ReportProblem key={logId ?? "none"} attemptId={logId} />
        </>
      )}
      <HandAlert show={handAlert} />
      <p className="text-sm text-muted">{t("practice.privacyShort")}</p>
    </PracticeLayout>
  );
}
