/**
 * Word practice manos libres: 5 señas completas, sin tocar nada entre una y otra. No hay recuadro de la mano: aquí importan la cara, los hombros y las dos
 * manos. El resultado lo da el motor al cerrarse la seña; `lib/wordFeed.ts` lo une a la sesión. La vista seña a seña de la prueba guiada es `WordPracticeView.tsx`.
 */
import { useQueries } from "@tanstack/react-query";
import { Pause } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CameraStage } from "@/components/CameraStage";
import { CandidateNotice } from "@/components/CandidateNotice";
import { HandAlert } from "@/components/HandAlert";
import { HowItWorks } from "@/components/HowItWorks";
import { PracticeLayout, SessionBar } from "@/components/PracticeLayout";
import { ReportProblem } from "@/components/ReportProblem";
import { RuntimeGate } from "@/components/RuntimeGate";
import { tally } from "@/components/SessionSummary";
import { SignPlayer } from "@/components/SignPlayer";
import { Button } from "@/components/ui/button";
import { Badge, Notice } from "@/components/ui/card";
import { WordFeedback } from "@/components/WordFeedback";
import { LaptopOnly, useWordDownload, WordTitle } from "@/components/WordGate";
import { WordSummary } from "@/components/WordSummary";
import type { Catalog } from "@/lib/catalog";
import { isPortraitCamera } from "@/lib/device";
import { sessionItems } from "@/lib/letters";
import { logWord } from "@/lib/logBuilders";
import { type Sign, templateQuery, useLimitations } from "@/lib/signs";
import { setHold, wordStage } from "@/lib/stage";
import { useRuntime } from "@/lib/useRuntime";
import { isRunning, useSession } from "@/lib/useSession";
import { useWordsEngine } from "@/lib/useWords";
import { cn } from "@/lib/utils";
import { wordTuning } from "@/lib/wordTuning";
import { WordFeed } from "@/lib/wordFeed";
import { currentItem, type SessionOptions } from "@/machines/session";
import { useSettings } from "@/store/settings";

const WORDS = 5, GAP_MS = 2000;
/** el motor cierra cada seña a los 8 s; este límite solo cuenta si la cámara deja de mandar cuadros */
const OPTIONS: Partial<SessionOptions> = { limitMs: 15_000, successMs: GAP_MS, missMs: GAP_MS };

/** `first`: el sign_id que eligió la persona; abre cada sesión */
export function WordSession({ cat, signs, first }: { cat: Catalog; signs: Sign[]; first?: string }) {
  const { t } = useTranslation(), lim = useLimitations().data, [tuning] = useState(wordTuning);
  const classes = cat.manifest.modelos.m2_palabras_v4.classes as string[], byId = useMemo(() => new Map(signs.map((s) => [s.sign_id, s])), [signs]);
  /** señas que el modelo conoce y el avatar puede mostrar */
  const pool = useMemo(() => classes.filter((c) => c.startsWith("ASLLEX:") && byId.get(c)?.plantilla), [classes, byId]);
  const chosen = first && classes.includes(first) ? first : undefined;
  const [list, setList] = useState(() => sessionItems(pool, WORDS, chosen));
  const { go, notice } = useWordDownload(cat), [portrait, setPortrait] = useState(false);
  const video = useRef<HTMLVideoElement>(null), stage = useRef<HTMLDivElement>(null), blocked = useRef(false);
  const rt = useRuntime("words", video, go && !portrait, true);
  const { engine, seen, room } = useWordsEngine(rt), testing = useRef(false);
  testing.current = !!rt.candidate && !rt.candidate.error;
  useEffect(() => { if (rt.state.status === "ready") setPortrait(isPortraitCamera(rt.camera.current?.track)); }, [rt.state.status, rt.camera]);
  const { state, send, actor, phase, act } = useSession({ ready: rt.state.status === "ready" && !!engine && !rt.muted, blocked, items: () => ({ items: list }), options: OPTIONS });
  const ctx = state.context, { results } = ctx, trying = phase === "attempting", summary = phase === "summary", running = isRunning(phase), before = phase === "idle" || phase === "armed";

  const listen = useRef<(item: string, id: number) => void>(() => {});
  listen.current = (item, id) => engine?.begin(classes.indexOf(item), id);
  const feed = useMemo(() => new WordFeed(actor, () => act("hand"), (item, id) => listen.current(item, id)), [actor, act]);
  const [live, setLive] = useState({ lower: false, signing: false }), [handAlert, setHandAlert] = useState(false);
  /** el registro de cada intento, si está activado */
  const [logs, setLogs] = useState<Record<number, string | null>>({});
  useEffect(() => {
    if (!engine) return;
    let bar = 0;
    const offs = [engine.onFrame((f) => {
      feed.push(f);
      if (feed.bar !== bar) setHold(stage.current, bar = feed.bar);
      setLive((x) => (x.lower === feed.lower && x.signing === feed.signing ? x : { lower: feed.lower, signing: feed.signing }));
    }), engine.onResult((r) => {
      const item = currentItem(actor.getSnapshot().context);
      if (!item || !feed.result(tuning.advice ? r : { ...r, cause: null })) return;
      setHandAlert(r.handAlert);
      // con el modelo candidato no se guarda nada: ese intento contaría como si lo hubiera leído M2
      if (rt.runtime.current && !testing.current) void logWord(engine, rt.runtime.current, classes, classes.indexOf(item), r, (id) => byId.get(id)?.glosa ?? id).then((id) => setLogs((x) => ({ ...x, [r.attemptId]: id })));
    })];
    return () => { for (const off of offs) off(); setHold(stage.current, 0); };
  }, [engine, feed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!trying) engine?.cancel(); }, [engine, trying]);
  useEffect(() => { if (summary) setList(sessionItems(pool, WORDS, chosen)); }, [summary]); // eslint-disable-line react-hooks/exhaustive-deps

  const item = before || summary ? list[0] : currentItem(ctx) ?? list[0], sign = byId.get(item), nameOf = (id: string) => byId.get(id)?.glosa ?? id, name = nameOf(item);
  // las cinco a la vez: al cambiar de palabra, el avatar ya la tiene
  const words = running || phase === "paused" ? ctx.queue.slice(0, ctx.asked) : list;
  const templates = useQueries({ queries: words.map((id) => templateQuery(byId.get(id), cat.index.package)) }), tpl = templates[words.indexOf(item)], frames = tpl?.data;
  const clips = useMemo(() => (frames && sign ? [{ label: sign.glosa, kind: "sign" as const, frames, id: sign.sign_id }] : []), [frames, sign]);
  const mirrored = useSettings((s) => s.dominantHand) === "left";

  if (portrait) return <LaptopOnly />;
  const last = results.at(-1), verdict = last && feed.verdict(last), otherOf = (k?: number | null) => (k != null ? byId.get(classes[k]) : undefined);
  const score = summary ? tally(results) : null, again = ctx.index >= ctx.asked, limitation = lim?.find((l) => l.sign_id === item && l.ui_warning);
  const reports = results.flatMap((r) => { const id = logs[r.attemptId]; return id ? [{ id, label: r.again ? `${nameOf(r.item)} (${t("practice.session.secondTry")})` : nameOf(r.item) }] : []; });
  const report = <ReportProblem key={reports.at(-1)?.id ?? "none"} attemptId={reports.at(-1)?.id ?? null} choices={reports} which={t("practice.word.which")} />;
  const how = <HowItWorks steps={[t("practice.session.howStart"), t("practice.word.how"), t("practice.word.pause"), t("practice.word.round", { n: WORDS })]} signer={chosen ? undefined : t("practice.word.signer")} />;
  return (
    <PracticeLayout tabs={false} title={<WordTitle />} gate={<>{notice}{import.meta.env.DEV && rt.candidate && <CandidateNotice of={rt.candidate} />}<RuntimeGate state={rt.state} retry={rt.retry} /></>}
      stage={
        <CameraStage video={video} stageRef={stage} tele={rt.tele} itemTestId="target-word"
          state={go ? wordStage({ phase, item: name, ...live, last: ctx.index + 1 >= ctx.queue.length }, seen) : null}
          count={phase === "countdown" ? ctx.count : null} item={score ? `${score.signed.length}/${score.total}` : name} itemKey={running ? ctx.attemptId : undefined} bar={go && (
            <SessionBar above={phase === "paused"} progress={before || summary ? null : again ? t("practice.session.second", { n: ctx.index - ctx.asked + 1, total: ctx.queue.length - ctx.asked }) : t("practice.bar.of", { n: ctx.index + 1, total: ctx.asked })}
              last={last && !summary && t(last.ok ? "practice.bar.lastRight" : "practice.bar.lastMissed", { item: nameOf(last.item) })}>
              {phase === "paused" && <Button variant="ghost" className="ml-auto" onClick={() => send({ type: "STOP" })} data-testid="end">{t("practice.session.end")}</Button>}
              {/* uno solo, que cambia de nombre: así el foco del teclado no se pierde */}
              <Button size="lg" className={cn("@max-md:px-5", (before || summary) && "ml-auto")} variant={running ? "outline" : "primary"} disabled={phase === "idle" || !(running || ctx.ready)} onClick={() => act("button")} data-testid={running ? "pause" : "start"}>
                {running && <Pause aria-hidden className="h-5 w-5" />} {t(running ? "practice.bar.pause" : phase === "paused" ? "practice.bar.resume" : summary ? "practice.session.again" : "practice.start")}
              </Button>
            </SessionBar>
          )} />
      }
      reference={!summary && (
        <div className="space-y-2" data-testid="reference">
          {clips.length > 0 ? <SignPlayer clips={clips} mirrored={mirrored} compact practice handZoom /> : <p className="text-sm text-muted">{tpl?.isError ? t("practice.word.noReference") : "Loading the signer…"}</p>}
          <Badge tone="amber">{t("practice.referenceNote")}</Badge>
        </div>
      )}
      cover={before && !chosen && how}>
      {!summary && <h2 className="sr-only">{t("practice.targetWord")}: {name}</h2>}
      {score && <WordSummary results={results} name={nameOf} why={(r) => { const d = feed.verdict(r); return { ...d, other: otherOf(d.parecida)?.glosa }; }}>{report}</WordSummary>}
      {room && !running && <Notice tone="amber" data-testid="room-advice">{t(`practice.room.${room}`)}</Notice>}
      {rt.muted && <Notice tone="coral">{t("practice.cameraMuted")}</Notice>}
      {phase === "paused" && ctx.pausedBy === "hidden" && <Notice>{t("practice.session.hidden")}</Notice>}
      {last && verdict && (phase === "success" || phase === "miss" || (phase === "paused" && !last.ok)) && (
        <div className="space-y-1">
          {phase === "paused" && <p className="font-semibold leading-tight">{t("practice.bar.lastMissed", { item: nameOf(last.item) })}</p>}
          <WordFeedback d={verdict} signId={last.item} other={otherOf(verdict.parecida)} />
        </div>
      )}
      {phase === "paused" && report}
      {limitation && !summary && <Notice tone="amber">{t("practice.limitation", { reason: limitation.reason })}</Notice>}
      <HandAlert show={handAlert} />
      {before && chosen && how}
      <p className="text-sm text-muted">{t("practice.privacyShort")}</p>
    </PracticeLayout>
  );
}
