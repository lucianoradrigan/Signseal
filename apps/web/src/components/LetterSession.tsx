/**
 * Sesión de letras manos libres: empieza con un botón, la barra espaciadora o la mano abierta, y avanza sola. La usan Practice letters (10 letras, que
 * se sostienen), Letter speed (5, cada una contra el reloj) y, con otro `subject`, los números (`NumberSession.tsx`). La vista letra a letra de la prueba guiada es `LetterPracticeView.tsx`, y su ronda de
 * 30 s, `SpeedRoundView.tsx`.
 */
import { Link } from "@tanstack/react-router";
import { Pause } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { LETTERS24 } from "@signseal/asl-core";
import { CHECKED_NUMBERS, type HandReader, type LettersEngine, MOTIVO_FUERA, type Runtime } from "@signseal/vision";
import { CameraStage } from "@/components/CameraStage";
import { Feedback } from "@/components/Feedback";
import { HandAlert } from "@/components/HandAlert";
import { HowItWorks } from "@/components/HowItWorks";
import { LetterAvatar } from "@/components/LetterAvatar";
import { PracticeLayout, SessionBar } from "@/components/PracticeLayout";
import { ReportProblem } from "@/components/ReportProblem";
import { RuntimeGate } from "@/components/RuntimeGate";
import { type Compared, LetterLink, SessionSummary, tally, useTexts } from "@/components/SessionSummary";
import { Button, GROUP, segment } from "@/components/ui/button";
import { Badge, Notice } from "@/components/ui/card";
import { onScreen } from "@/lib/device";
import { bestMark, change, type Hit, improvement, standing, type Timing } from "@/lib/improvement";
import { type FeedItems, LetterFeed, RELEASE, SHORT } from "@/lib/letterFeed";
import { letterIndex, placed, sessionLetters, watchHint, watchPairFor } from "@/lib/letters";
import { logLetter } from "@/lib/logBuilders";
import { sessionStage, setHold } from "@/lib/stage";
import { useTimingLog } from "@/lib/timings";
import { useHandBox } from "@/lib/useHandBox";
import { useLettersEngine } from "@/lib/useLetters";
import { useRuntime } from "@/lib/useRuntime";
import { cn } from "@/lib/utils";
import { isRunning, useSession } from "@/lib/useSession";
import type { Decision } from "@/machines/practice";
import { currentItem, type SessionOptions, type SessionResult } from "@/machines/session";
import { useSettings } from "@/store/settings";

/** lo más que se espera al avatar para dejar empezar */
const SIGNER_MS = 8000;
/** Lo que cambia entre practicar letras y practicar números. La cámara, el recuadro, el sostén, los tiempos y el resumen son los mismos. */
export interface Subject {
  /** quién lee la mano; sin él, M1 */
  read?: HandReader;
  items: FeedItems;
  /** nombre de una salida del modelo */
  name: (i: number) => string | undefined;
  /** los de una sesión, al azar; `first` va el primero */
  pick: (n: number, first?: string) => string[];
  /** sus textos, donde no valen los de las letras: `practice.<texts>.…` */
  texts?: string;
  tabs?: ReactNode;
  /** quien lo enseña. `n` cambia con cada elemento */
  signer: (p: { item: string; n: number; onBusy: (b: boolean) => void }) => ReactNode;
  /** enlace a donde se ve con calma */
  link: typeof LetterLink;
  /** guarda el intento en el registro, si está activado */
  log?: (e: LettersEngine, rt: Runtime, mode: keyof typeof MODES, target: number, d: Decision, seconds: number | null, alert: boolean) => Promise<string | null>;
  /** cómo poner la mano: antes de hacerlo, durante el intento (en lugar del aviso general) y después de un fallo */
  tip: (item: string, t: (key: string) => string) => { watch: string | null; live: string | null; missed: (other?: string) => string | null };
  /** qué se verá donde está la explicación, si no es lo de siempre */
  shows?: ReactNode;
  /** debajo de todo, antes de empezar */
  scope?: ReactNode;
}
const LETTERS: Subject = {
  items: { index: letterIndex }, name: (i) => LETTERS24[i], pick: sessionLetters, link: LetterLink,
  signer: ({ item, n, onBusy }) => <LetterAvatar text={item} rate={1} zoom seekClip={{ i: 0, n }} onBusy={onBusy} />,
  log: (e, rt, mode, target, d, seconds, alert) => logLetter(e, rt, mode as "letters" | "speed", target, d, seconds, alert),
  tip: (item, t) => {
    const pair = watchPairFor(item);
    return { watch: pair && t(`practice.hint.${pair}`), live: placed(item) ? t(`practice.hint.${item}`) : null, missed: (other) => { const h = watchHint(item, other); return h && t(`practice.hint.${h}`); } };
  },
};
interface Mode {
  title: string; length: number;
  /** cuadros que hay que sostener la letra; sin él, 0,4 s */
  hold?: number;
  options?: Partial<SessionOptions>;
  /** decimales de los tiempos */
  digits: number;
  /** claves de "How it works" que cambian */
  howLetter: string; howMissed: string;
}
const MODES: Record<"letters" | "speed" | "numbers", Mode> = {
  letters: { title: "Practice letters", length: 10, digits: 1, howLetter: "howLetter", howMissed: "howMissed" },
  speed: { title: "Practice letters", length: 5, hold: 0, options: { retryMissed: false }, digits: 2, howLetter: "howSpeed", howMissed: "howRound" },
  numbers: { title: "Practice numbers", length: CHECKED_NUMBERS.length, digits: 1, howLetter: "howLetter", howMissed: "howMissed" },
};

/** `first`: la letra (o el número) que eligió la persona; abre cada sesión y se ve desde antes de empezar */
export function LetterSession({ mode, first, subject = LETTERS }: { mode: keyof typeof MODES; first?: string; subject?: Subject }) {
  const { title, length, hold, options, digits, howLetter, howMissed } = MODES[mode];
  const { t } = useTranslation(), { texts, pick } = subject, tt = useTexts(texts);
  const video = useRef<HTMLVideoElement>(null), stage = useRef<HTMLDivElement>(null), blocked = useRef(false);
  const rt = useRuntime("letters", video, true);
  const { engine, seen } = useLettersEngine(rt, subject.read);
  const [list, setList] = useState(() => pick(length, first)), ready = useRef(false);
  if (!engine) ready.current = false;
  // hasta que la cámara da cuadros y el avatar cargó, la página se traba: la cuenta no se vería y la primera letra se perdería (D-ML-15)
  const [busy, setBusy] = useState(false), [late, setLate] = useState(false), warm = seen !== null;
  useEffect(() => { if (!warm) return; const id = setTimeout(() => setLate(true), SIGNER_MS); return () => { clearTimeout(id); setLate(false); }; }, [warm]);
  const s = useSession({ ready: rt.state.status === "ready" && !!engine && !rt.muted && (ready.current ||= warm && (!busy || late)), blocked, items: (again) => ({ items: again ? pick(length, first) : list, known: !!first }), options });
  const { phase, send, actor, act, pause } = s, ctx = s.state.context, { results } = ctx;
  const box = useHandBox(true, video, rt, engine, { waiting: phase === "idle" || phase === "armed", pause: () => pause("box"), resume: () => send({ type: "RESUME" }) }), adjusting = !!box?.adjusting;
  blocked.current = adjusting;

  const feed = useMemo(() => new LetterFeed(actor, () => act("hand"), hold, subject.items), [actor, act, hold, subject]);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!engine) return;
    let bar = 0;
    const off = engine.on((f) => { if (blocked.current) return; feed.push(f); if (feed.bar !== bar) setHold(stage.current, bar = feed.bar); setNote(feed.note); });
    return () => { off(); setHold(stage.current, 0); };
  }, [engine, feed]);

  const trying = phase === "attempting", item = currentItem(ctx) ?? list[0], target = subject.items.index(item);
  useEffect(() => { engine?.attempt(trying ? target : -1, trying ? ctx.attemptId : 0); }, [engine, trying, target, ctx.attemptId]);

  /** ¿se vio al avatar hacer la letra en algún momento del intento? Con él delante no hay que recordarla */
  const help = useRef<HTMLDivElement>(null), helped = useRef(false);
  useEffect(() => { if (trying) helped.current = onScreen(help.current); }, [trying, ctx.attemptId]);

  const hand = useSettings((x) => x.dominantHand), { history, add: save } = useTimingLog();
  const speedBest = useSettings((x) => x.speedBest), recordSpeed = useSettings((x) => x.recordSpeed);
  /** Guarda el tiempo y lo compara. Si la letra ya se conocía cuenta como acierto, pero sin tiempo: no mide lo mismo. */
  const time = (r: SessionResult): Compared | undefined => {
    const base = { letter: r.item, mode, hand, at: new Date().toISOString(), avatar: helped.current || onScreen(help.current) };
    if (!r.ok || r.seconds === null) { save({ ...base, ok: false, latency_ms: null }); return; }
    const x: Timing = { ...base, ok: true, latency_ms: r.known ? null : Math.round(r.seconds * 1000) };
    save(x);
    if (x.latency_ms === null) return { faster_ms: null, isBest: false, known: true };
    const { faster_ms, isBest } = improvement(history, x as Hit), before = mode === "speed" ? speedBest[r.item] : undefined;
    if (mode === "speed") recordSpeed(r.item, r.seconds);
    return { faster_ms, isBest: before === undefined ? isBest : r.seconds < before };
  };

  /** de cada intento, qué pasó, cómo fue su tiempo y su registro (si está activado) */
  const [notes, setNotes] = useState<Record<number, { d: Decision; vs?: Compared; logId?: string | null }>>({});
  const [handAlert, setHandAlert] = useState(false);
  useEffect(() => {
    const r = results.at(-1);
    if (!r) { setNotes({}); return; }
    // con los números, la red también puede decir "ninguno de estos": no hay otro que nombrar
    const v = feed.verdict(r), d: Decision = v.parecida != null && subject.name(v.parecida) === undefined ? { resultado: "necesita_ajuste" } : v, vs = time(r), add = (logId?: string | null) => setNotes((n) => ({ ...n, [r.attemptId]: { d, vs, logId } }));
    add();
    if (!engine || !rt.runtime.current) return;
    const h = engine.handSeen, alert = h.other >= 30 && h.other > 4 * h.declared;
    setHandAlert(alert);
    void subject.log?.(engine, rt.runtime.current, mode, subject.items.index(r.item), d, r.seconds, alert).then(add);
  }, [results.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const other = (d?: Decision) => (d?.parecida != null ? subject.name(d.parecida) : undefined);
  const last = results.at(-1), lastD = last && notes[last.attemptId]?.d, lastOther = other(lastD);
  const hint = last && (lastD?.resultado === "casi" || lastD?.resultado === "se_parecio_a_otra") ? subject.tip(last.item, t).missed(lastOther) : null;
  const reports = results.flatMap((r) => { const id = notes[r.attemptId]?.logId; return id ? [{ id, label: r.again ? `${r.item} (${t("practice.session.secondTry")})` : r.item }] : []; });
  const report = <ReportProblem key={reports.at(-1)?.id ?? "none"} attemptId={reports.at(-1)?.id ?? null} choices={reports} />;

  const summary = phase === "summary", running = isRunning(phase), before = phase === "idle" || phase === "armed";
  /** la letra se ve cuando empieza su tiempo; antes, solo si ya se conocía */
  const shown = !summary && (before ? !!first : trying || phase === "success" || phase === "miss" || ctx.known);
  const score = summary ? tally(results) : null, tip = subject.tip(item, t), watch = shown && phase !== "miss" ? tip.watch : null, See = subject.link;
  const again = ctx.index >= ctx.asked, lastVs = last && notes[last.attemptId]?.vs;
  const best_ms = bestMark(standing(history, { letter: item, mode, hand }).best_ms, mode === "speed" ? speedBest[item] : undefined);
  return (
    <PracticeLayout tabs={subject.tabs} title={mode === "numbers" ? <h1 className="text-title">{title}</h1> : <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><h1 className="text-title">{title}</h1><LetterModes mode={mode} /></div>} gate={<RuntimeGate state={rt.state} retry={rt.retry} />}
      stage={
        <CameraStage video={video} stageRef={stage} box={box} seen={seen} tele={rt.tele}
          state={sessionStage({ phase, holding: s.state.matches({ attempting: "holding" }), item, release: note === RELEASE && (texts ? "number" : true), last: ctx.index + 1 >= ctx.queue.length }, seen)}
          count={phase === "countdown" ? ctx.count : null} item={score ? `${score.signed.length}/${score.total}` : shown ? item : null}
          clock={mode === "speed" && (trying || phase === "success") ? { id: ctx.attemptId, stop: phase === "success" ? ctx.seconds : null } : null} bar={
            <SessionBar above={phase === "paused"} progress={before || summary ? null : again ? t("practice.session.second", { n: ctx.index - ctx.asked + 1, total: ctx.queue.length - ctx.asked }) : t("practice.bar.of", { n: ctx.index + 1, total: ctx.asked })}
              last={last && !summary && (last.ok ? t("practice.bar.last", { item: last.item, s: last.seconds?.toFixed(digits) }) : t("practice.bar.lastMissed", { item: last.item }))}
              note={!summary && lastVs && <Versus vs={lastVs} digits={digits} />}>
              {phase === "paused" && <Button variant="ghost" className="ml-auto" disabled={adjusting} onClick={() => { send({ type: "STOP" }); setList(pick(length, first)); }} data-testid="end">{t("practice.session.end")}</Button>}
              {/* uno solo, que cambia de nombre: así el foco del teclado no se pierde */}
              <Button size="lg" className="@max-md:px-5" variant={running ? "outline" : "primary"} disabled={phase === "idle" || adjusting || !(running || ctx.ready)} onClick={() => act("button")} data-testid={running ? "pause" : "start"}>
                {running && <Pause aria-hidden className="h-5 w-5" />} {t(running ? "practice.bar.pause" : phase === "paused" ? "practice.bar.resume" : summary ? "practice.session.again" : "practice.start")}
              </Button>
            </SessionBar>} />
      }
      reference={!summary && <div ref={help} data-testid="avatar-help">{subject.signer({ item, n: target, onBusy: setBusy })}</div>}
      cover={!shown && <HowItWorks steps={["howStart", howLetter, "howPause", howMissed].map((k) => tt(`session.${k}`, { n: length }))} signer={subject.shows ?? tt("session.signer")} />}>
      {shown && <h2 className="sr-only">{tt("target")}: {item}</h2>}
      {score && (
        <SessionSummary texts={texts} link={See} results={results} digits={digits} vs={(r) => notes[r.attemptId]?.vs} why={(r: SessionResult) => { const d = notes[r.attemptId]?.d ?? feed.verdict(r); return { ...d, other: other(d) }; }}>{report}</SessionSummary>
      )}
      {rt.muted && <Notice tone="coral">{t("practice.cameraMuted")}</Notice>}
      {trying && note !== RELEASE && <Notice data-testid="live-note">{tip.live && note !== MOTIVO_FUERA ? tip.live : tt(`live.${note}`, { defaultValue: tt(hold === 0 ? "session.noHold" : "hold") })}</Notice>}
      {shown && phase !== "paused" && (
        <p className="flex min-h-9 flex-wrap items-center gap-x-3 tabular-nums" data-testid="best-time">
          {t("practice.speedBest")} ({item}): {best_ms === null ? "—" : `${(best_ms / 1000).toFixed(digits)} ${t("common.seconds")}`}
          {phase === "success" && lastVs?.isBest && <Badge tone="moss">{t("practice.speedNew")}</Badge>}
        </p>
      )}
      {phase === "paused" && ctx.pausedBy === "hidden" && <Notice>{t("practice.session.hidden")}</Notice>}
      {last && !last.ok && lastD && (phase === "miss" || phase === "paused") && (
        <div className={cn("space-y-1", phase === "paused" && "-mt-2")}>
          {phase === "paused" && <p className="font-semibold leading-tight">{t("practice.bar.lastMissed", { item: last.item })}</p>}
          <Feedback d={lastD} otherLabel={lastOther} hint={hint}
            otherLink={lastOther && <See item={lastOther} className="inline-flex min-h-12 items-center underline underline-offset-2">{t("practice.seeOther", { other: lastOther })}</See>}>
            {lastD.motivo === SHORT && <p>{t(`practice.session.why.${SHORT}`)}</p>}
          </Feedback>
        </div>
      )}
      {phase === "paused" && report}
      {watch && !(trying && tip.live) && <Notice tone="amber" data-testid="watch-pair">{tt("watch", { hint: watch })}</Notice>}
      <HandAlert show={handAlert} />
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        {shown && <See item={item} className="text-ink underline underline-offset-2">{t("practice.session.see", { item: `the ${texts ? "number" : "letter"} ${item}` })}</See>}
        <span>{t("practice.privacyShort")}</span>
      </p>
      {before && subject.scope}
    </PracticeLayout>
  );
}

/** las dos maneras de practicar letras, en una sola pestaña: sosteniéndolas o contra el reloj. Son enlaces: cada una conserva su dirección y sus tiempos */
function LetterModes({ mode }: { mode: "letters" | "speed" }) {
  return (
    <nav aria-label="Way to practice" className={GROUP} data-testid="letter-modes">
      {([["letters", "/practice/letters", "Accuracy"], ["speed", "/practice/speed", "Speed"]] as const).map(([m, to, label]) => (
        <Link key={m} to={to} className={cn(segment(m === mode), "inline-flex items-center justify-center px-3")} aria-current={m === mode ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}

/** "0.4 s faster than usual", o por qué no se compara */
function Versus({ vs, digits }: { vs: Compared; digits: number }) {
  const { t } = useTranslation();
  if (vs.faster_ms === null) return t(vs.known ? "practice.time.known" : "practice.time.baseline");
  const { key, s } = change(vs.faster_ms, digits);
  // en la barra de un celular solo cabe la primera parte
  return <>{t(`practice.time.${key}`, { s })}<span className={key === "same" ? undefined : "@max-md:sr-only"}> {t(`practice.time.than.${key}`)}</span></>;
}
