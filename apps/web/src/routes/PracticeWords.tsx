import { useMachine } from "@xstate/react";
import { Link, useSearch } from "@tanstack/react-router";
import { Pause } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BAR, CameraStage, fit, StageItem } from "@/components/CameraStage";
import { Feedback } from "@/components/Feedback";
import { HandAlert } from "@/components/HandAlert";
import { ReportProblem } from "@/components/ReportProblem";
import { logWord } from "@/lib/logBuilders";
import { PracticeLayout, SessionBar } from "@/components/PracticeLayout";
import { NcBadge } from "@/components/NcBadge";
import { RuntimeGate } from "@/components/RuntimeGate";
import { SignPlayer } from "@/components/SignPlayer";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge, Notice } from "@/components/ui/card";
import { useCatalog } from "@/lib/catalog";
import { isPhoneLike, isPortraitCamera, meteredConnection } from "@/lib/device";
import { useContrasts, useLimitations, useSigns, useTemplate } from "@/lib/signs";
import { useRuntime } from "@/lib/useRuntime";
import { useWordsEngine } from "@/lib/useWords";
import { MB } from "@/lib/utils";
import { practiceMachine } from "@/machines/practice";
import { useSettings } from "@/store/settings";
import { PracticeTabs } from "./PracticeTabs";

const PARAMS = { handshape: 1, minor_location: 1, movement: 1, sign_type: 1 } as const;
type Param = keyof typeof PARAMS;   // "ninguno" (sin parámetro único) → texto sin parámetro

/** Práctica de palabras (NC): descarga diferida (D2), solo portátil (D3), compuerta de cara (D1), orden de E6. */
export default function PracticeWords() { return <WordsPracticeView />; }

export interface WordsProps {
  /** secuencia de sign_id (test drive); al terminar la lista se vuelve al azar */
  targets?: string[];
  onResult?: (r: { resultado: string; motivo?: string }, signId: string, faceRate: number) => void;
}
export function WordsPracticeView(props: WordsProps) {
  const { t } = useTranslation();
  const { data: cat } = useCatalog();
  const phone = useMemo(() => isPhoneLike(), []);
  if (cat && !cat.ncEnabled) return <Notice>{t("nc.disabled")}</Notice>;
  if (phone) return <LaptopOnly />;
  if (!cat) return <PracticeTabs />;            // el objetivo inicial necesita las clases del manifiesto
  return <WordsInner {...props} />;
}

function LaptopOnly() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4" data-testid="laptop-only">
      <PracticeTabs />
      <Notice tone="amber">{t("practice.portrait")}</Notice>
      <Link to="/practice/letters" className={buttonVariants()}>{t("practice.tryLetters")}</Link>
    </div>
  );
}

function WordsInner({ targets, onResult }: WordsProps) {
  const { t } = useTranslation();
  const { data: cat } = useCatalog();
  const search = useSearch({ strict: false }) as { sign?: string };
  const signs = useSigns().data;
  const lim = useLimitations().data;
  const classes = (cat?.manifest.modelos.m2_palabras_v4.classes ?? []) as string[];
  const [accepted, setAccepted] = useState(false);
  const cached = cat?.modes.words.cached ?? false;
  const go = cached || accepted;
  const video = useRef<HTMLVideoElement>(null);
  const rt = useRuntime("words", video, go);
  const { engine, frame } = useWordsEngine(rt);
  const mirrored = useSettings((s) => s.dominantHand) === "left";
  const seq = useRef(0);
  const pick = (exclude?: number) => {
    if (targets && seq.current < targets.length - 1) { seq.current++; const k = classes.indexOf(targets[seq.current]); if (k >= 0) return k; }
    const pool = classes.map((c, i) => [c, i] as const).filter(([c]) => c.startsWith("ASLLEX:"));
    let k = pool[Math.floor(Math.random() * pool.length)]?.[1] ?? 0;
    if (k === exclude && pool.length > 1) k = pool[(pool.findIndex(([, i]) => i === k) + 1) % pool.length][1];
    return k;
  };
  const initial = useMemo(() => (targets?.length && classes.includes(targets[0]) ? classes.indexOf(targets[0])
    : search.sign && classes.includes(search.sign) ? classes.indexOf(search.sign) : pick()), [classes.length, search.sign]); // eslint-disable-line react-hooks/exhaustive-deps
  const [state, send] = useMachine(practiceMachine, { input: { target: initial, timeoutMs: 15000 } });
  const target = state.context.target;
  const [handAlert, setHandAlert] = useState(false);
  const [signed, setSigned] = useState(0);
  const [portrait, setPortrait] = useState(false);
  const [logId, setLogId] = useState<string | null>(null);

  useEffect(() => { if (rt.state.status === "ready") setPortrait(isPortraitCamera(rt.camera.current?.track)); }, [rt.state.status, rt.camera]);
  useEffect(() => {
    if (!engine) return;
    if (state.matches("attempting")) engine.begin(target); else engine.cancel();
    return engine.onResult((r) => {
      setHandAlert(r.handAlert); send({ type: "RESULT", d: r.decision });
      if (r.decision.resultado === "correcto") setSigned((n) => n + 1);
      onResult?.(r.decision, classes[target], r.faceRate);
      setLogId(null);
      if (rt.runtime.current) void logWord(engine, rt.runtime.current, classes, target, r, (id) => signs?.find((x) => x.sign_id === id)?.glosa ?? id).then(setLogId);
    });
  }, [engine, state.value, target, send]);

  const signId = classes[target];
  const sign = signs?.find((s) => s.sign_id === signId);
  const limitation = lim?.find((l) => l.sign_id === signId && l.ui_warning);
  const res = state.context.result;
  const otherId = res?.parecida != null ? classes[res.parecida] : null;
  const other = signs?.find((s) => s.sign_id === otherId);
  const contrasts = useContrasts(signId ?? null, !!cat?.ncEnabled && (res?.resultado === "casi" || res?.resultado === "se_parecio_a_otra"));
  const pair = contrasts.data?.pares.find((p) => p.confusable_sign_id === otherId) ?? (res?.resultado === "casi" ? contrasts.data?.pares[0] : undefined);
  const size = cat?.modes.words.size;
  const tpl = useTemplate(sign, cat?.index.package);
  const clips = useMemo(() => (tpl.data && sign ? [{ label: sign.glosa, kind: "sign" as const, frames: tpl.data, id: sign.sign_id }] : []), [tpl.data, sign]);
  const [slow, setSlow] = useState(0);

  if (portrait) return <LaptopOnly />;
  const waiting = state.matches("waiting"), attempting = state.matches("attempting"), done = !!res && (state.matches("success") || state.matches("feedback"));
  const name = sign?.glosa ?? signId;
  return (
    <PracticeLayout reveal={slow} title={<div className="flex flex-wrap items-center gap-3"><h1 className="text-title">{t("practice.words")}</h1><NcBadge /></div>}
      gate={<>
        {!go && size && (
          <Notice tone={meteredConnection() ? "amber" : "teal"} className="space-y-3 tabular-nums" data-testid="words-download">
            <p>{(meteredConnection() ? t("practice.wordsDownloadCellular", { mb: MB(size.br) }) : t("practice.wordsDownload", { mb: MB(size.br) }))}</p>
            <Button onClick={() => setAccepted(true)}>{t("practice.download")}</Button>
          </Notice>
        )}
        <RuntimeGate state={rt.state} retry={rt.retry} />
      </>}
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
          <SignPlayer clips={clips} mirrored={mirrored} slow={slow} compact practice handZoom />
          <Badge tone="amber">{t("practice.referenceNote")}</Badge>
        </div>
      )}>
      <h2 className="sr-only">{t("practice.targetWord")}: {name}</h2>
      {limitation && <Notice tone="amber">{t("practice.limitation", { reason: limitation.reason })}</Notice>}
      {attempting && <Notice>{frame?.active ? "…" : t("practice.targetWord")}</Notice>}
      {done && (
        <>
          <Feedback d={res} otherLabel={other?.glosa} hint={pair && cat?.ncEnabled ? (pair.param in PARAMS ? t("practice.contrast", { other: pair.gloss_confusable, param: t(`practice.param.${pair.param as Param}`) })
            : t("practice.contrastNear", { other: pair.gloss_confusable })) : null}
            otherLink={other && <Link to="/look-up" search={{ q: other.glosa }} className="inline-flex min-h-12 items-center underline underline-offset-2">{t("practice.seeOther", { other: other.glosa })}</Link>}>
            {(res.resultado === "casi" || res.resultado === "se_parecio_a_otra") && clips.length > 0 && (
              <Button variant="outline" onClick={() => setSlow((x) => x + 1)} data-testid="slow">{t("practice.slow")}</Button>
            )}
          </Feedback>
          <ReportProblem key={logId ?? "none"} attemptId={logId} />
        </>
      )}
      <HandAlert show={handAlert} />
      <p className="text-sm text-muted">{t("practice.privacyShort")}</p>
    </PracticeLayout>
  );
}
