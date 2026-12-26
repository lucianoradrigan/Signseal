/**
 * Practice letters manos libres: 10 letras seguidas, que empiezan con un botón, la barra espaciadora o la mano abierta, y avanzan solas. La vista
 * letra a letra de la prueba guiada es `components/LetterPracticeView.tsx`.
 */
import { Link, useSearch } from "@tanstack/react-router";
import { Hand, Pause } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { LETTERS24 } from "@signseal/asl-core";
import { CameraStage } from "@/components/CameraStage";
import { Feedback } from "@/components/Feedback";
import { HandAlert } from "@/components/HandAlert";
import { LetterAvatar } from "@/components/LetterAvatar";
import { PracticeLayout, SessionBar } from "@/components/PracticeLayout";
import { ReportProblem } from "@/components/ReportProblem";
import { RuntimeGate } from "@/components/RuntimeGate";
import { SessionSummary, tally } from "@/components/SessionSummary";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { LetterFeed, RELEASE, SHORT } from "@/lib/letterFeed";
import { letterIndex, sessionLetters, watchHint, watchPairFor } from "@/lib/letters";
import { logLetter } from "@/lib/logBuilders";
import { sessionStage, setHold } from "@/lib/stage";
import { useHandBox } from "@/lib/useHandBox";
import { useLettersEngine } from "@/lib/useLetters";
import { useRuntime } from "@/lib/useRuntime";
import { cn } from "@/lib/utils";
import { isRunning, useSession } from "@/lib/useSession";
import type { Decision } from "@/machines/practice";
import { currentItem, type SessionResult } from "@/machines/session";

const LENGTH = 10;

export default function PracticeLetters() {
  const { letter } = useSearch({ strict: false }) as { letter?: string };
  const first = letter && letterIndex(letter) >= 0 ? letter.toUpperCase() : undefined;
  return <LettersSession key={first ?? ""} first={first} />;
}

/** `first`: la letra que eligió la persona; abre cada sesión y se ve desde antes de empezar */
function LettersSession({ first }: { first?: string }) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null), stage = useRef<HTMLDivElement>(null), blocked = useRef(false);
  const rt = useRuntime("letters", video, true);
  const { engine, seen } = useLettersEngine(rt);
  const [list, setList] = useState(() => sessionLetters(LENGTH, first));
  const s = useSession({ ready: rt.state.status === "ready" && !!engine && !rt.muted, blocked, items: (again) => ({ items: again ? sessionLetters(LENGTH, first) : list, known: !!first }) });
  const { phase, send, actor, act, pause } = s, ctx = s.state.context, { results } = ctx;
  const box = useHandBox(true, video, rt, engine, { pause: () => pause("box"), resume: () => send({ type: "RESUME" }) }), adjusting = !!box?.adjusting;
  blocked.current = adjusting;

  const feed = useMemo(() => new LetterFeed(actor, () => act("hand")), [actor, act]);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!engine) return;
    let bar = 0;
    const off = engine.on((f) => { if (blocked.current) return; feed.push(f); if (feed.bar !== bar) setHold(stage.current, bar = feed.bar); setNote(feed.note); });
    return () => { off(); setHold(stage.current, 0); };
  }, [engine, feed]);

  const trying = phase === "attempting", item = currentItem(ctx) ?? list[0], target = letterIndex(item);
  useEffect(() => { engine?.attempt(trying ? target : -1, trying ? ctx.attemptId : 0); }, [engine, trying, target, ctx.attemptId]);

  /** de cada intento, qué pasó y su registro (si está activado) */
  const [notes, setNotes] = useState<Record<number, { d: Decision; logId?: string | null }>>({});
  const [handAlert, setHandAlert] = useState(false);
  useEffect(() => {
    const r = results.at(-1);
    if (!r) { setNotes({}); return; }
    const d = feed.verdict(r), add = (x: { d: Decision; logId?: string | null }) => setNotes((n) => ({ ...n, [r.attemptId]: x }));
    add({ d });
    if (!engine || !rt.runtime.current) return;
    const h = engine.handSeen, alert = h.other >= 30 && h.other > 4 * h.declared;
    setHandAlert(alert);
    void logLetter(engine, rt.runtime.current, "letters", letterIndex(r.item), d, r.seconds, alert).then((logId) => add({ d, logId }));
  }, [results.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const other = (d?: Decision) => (d?.parecida != null ? LETTERS24[d.parecida] : undefined);
  const last = results.at(-1), lastD = last && notes[last.attemptId]?.d, lastOther = other(lastD);
  const hint = last && (lastD?.resultado === "casi" || lastD?.resultado === "se_parecio_a_otra") ? watchHint(last.item, lastOther) : null;
  const reports = results.flatMap((r) => { const id = notes[r.attemptId]?.logId; return id ? [{ id, label: r.again ? `${r.item} (${t("practice.session.secondTry")})` : r.item }] : []; });
  const report = <ReportProblem key={reports.at(-1)?.id ?? "none"} attemptId={reports.at(-1)?.id ?? null} choices={reports} />;

  const summary = phase === "summary", running = isRunning(phase), before = phase === "idle" || phase === "armed";
  /** la letra se ve cuando empieza su tiempo; antes, solo si ya se conocía */
  const shown = !summary && (before ? !!first : trying || phase === "success" || phase === "miss" || ctx.known);
  const score = summary ? tally(results) : null, pair = shown && phase !== "miss" ? watchPairFor(item) : null;
  const again = ctx.index >= ctx.asked;
  return (
    <PracticeLayout title={<h1 className="text-title">Practice letters</h1>} gate={<RuntimeGate state={rt.state} retry={rt.retry} />}
      stage={
        <CameraStage video={video} stageRef={stage} box={box} seen={seen} tele={rt.tele}
          state={sessionStage({ phase, holding: s.state.matches({ attempting: "holding" }), item, release: note === RELEASE, last: ctx.index + 1 >= ctx.queue.length }, seen)}
          count={phase === "countdown" ? ctx.count : null} item={score ? `${score.signed.length}/${score.total}` : shown ? item : null} bar={
            <SessionBar above={phase === "paused"} progress={before || summary ? null : again ? t("practice.session.second", { n: ctx.index - ctx.asked + 1, total: ctx.queue.length - ctx.asked }) : t("practice.bar.of", { n: ctx.index + 1, total: ctx.asked })}
              last={last && !summary && (last.ok ? t("practice.bar.last", { item: last.item, s: last.seconds?.toFixed(1) }) : t("practice.bar.lastMissed", { item: last.item }))}>
              {phase === "paused" && <Button variant="ghost" className="ml-auto" disabled={adjusting} onClick={() => { send({ type: "STOP" }); setList(sessionLetters(LENGTH, first)); }} data-testid="end">{t("practice.session.end")}</Button>}
              {/* uno solo, que cambia de nombre: así el foco del teclado no se pierde */}
              <Button size="lg" variant={running ? "outline" : "primary"} disabled={phase === "idle" || adjusting || !(running || ctx.ready)} onClick={() => act("button")} data-testid={running ? "pause" : "start"}>
                {running && <Pause aria-hidden className="h-5 w-5" />} {t(running ? "practice.bar.pause" : phase === "paused" ? "practice.bar.resume" : summary ? "practice.session.again" : "practice.start")}
              </Button>
            </SessionBar>} />
      }
      reference={!summary && <div data-testid="avatar-help"><LetterAvatar text={item} rate={1} zoom seekClip={{ i: 0, n: target }} /></div>}
      cover={!shown && <HowItWorks />}>
      {shown && <h2 className="sr-only">{t("practice.target")}: {item}</h2>}
      {score && (
        <SessionSummary results={results} why={(r: SessionResult) => { const d = notes[r.attemptId]?.d ?? feed.verdict(r); return { ...d, other: other(d) }; }}>{report}</SessionSummary>
      )}
      {rt.muted && <Notice tone="coral">{t("practice.cameraMuted")}</Notice>}
      {trying && note !== RELEASE && <Notice>{t(`practice.live.${note}`, { defaultValue: t("practice.hold") })}</Notice>}
      {phase === "paused" && ctx.pausedBy === "hidden" && <Notice>{t("practice.session.hidden")}</Notice>}
      {last && !last.ok && lastD && (phase === "miss" || phase === "paused") && (
        <div className={cn("space-y-1", phase === "paused" && "-mt-2")}>
          {phase === "paused" && <p className="font-semibold leading-tight">{t("practice.bar.lastMissed", { item: last.item })}</p>}
          <Feedback d={lastD} otherLabel={lastOther} hint={hint ? t(`practice.hint.${hint}`) : null}
            otherLink={lastOther && <Link to="/learn/letters/$letter" params={{ letter: lastOther }} className="inline-flex min-h-12 items-center underline underline-offset-2">{t("practice.seeOther", { other: lastOther })}</Link>}>
            {lastD.motivo === SHORT && <p>{t(`practice.session.why.${SHORT}`)}</p>}
          </Feedback>
        </div>
      )}
      {phase === "paused" && report}
      {pair && <Notice tone="amber" data-testid="watch-pair">{t("practice.watch", { hint: t(`practice.hint.${pair}`) })}</Notice>}
      <HandAlert show={handAlert} />
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        {shown && <Link to="/learn/letters/$letter" params={{ letter: item }} className="text-ink underline underline-offset-2">{t("learn.title")}: {item}</Link>}
        <span>{t("practice.privacyShort")}</span>
      </p>
    </PracticeLayout>
  );
}

function HowItWorks() {
  const { t } = useTranslation();
  return (
    <Card className="h-full space-y-4 bg-surface" data-testid="how-it-works">
      <h2 className="flex items-center gap-2 text-heading"><Hand aria-hidden className="h-6 w-6 text-active-line" /> {t("practice.session.how")}</h2>
      <ul className="list-disc space-y-2 pl-5">
        {["howStart", "howLetter", "howPause", "howMissed"].map((k) => <li key={k}>{t(`practice.session.${k}`, { n: LENGTH })}</li>)}
      </ul>
      <p className="text-muted">{t("practice.session.signer")}</p>
    </Card>
  );
}
