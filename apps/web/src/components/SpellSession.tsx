/**
 * Practice words manos libres: 5 palabras letra por letra, a tu paso o con metrónomo. Las decide `lib/speller.ts`; el metrónomo es la rejilla de `lib/beats.ts`,
 * que aquí solo se mira en cada cuadro de la pantalla. Con `onDone` (la prueba guiada) es una palabra a la vez, la que se elija.
 */
import { Pause, SkipForward, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { CameraStage } from "@/components/CameraStage";
import { LetterAvatar } from "@/components/LetterAvatar";
import { PracticeLayout, SessionBar } from "@/components/PracticeLayout";
import { RuntimeGate } from "@/components/RuntimeGate";
import { SpellLetters } from "@/components/SpellLetters";
import { complete, SpellSummary } from "@/components/SpellSummary";
import { Button, CHOSEN } from "@/components/ui/button";
import { Notice } from "@/components/ui/card";
import { COUNT_IN, type Tempo, TEMPO } from "@/lib/beats";
import { Clicks } from "@/lib/clicks";
import { onScreen } from "@/lib/device";
import { canSpell, letterIndex, placed, sessionItems, SPELL_WORDS } from "@/lib/letters";
import { logHeld } from "@/lib/logBuilders";
import { type Spelled, SpellFeed } from "@/lib/speller";
import { setHold, spellStage } from "@/lib/stage";
import { saveTiming } from "@/lib/timings";
import { useHandBox } from "@/lib/useHandBox";
import { useLettersEngine } from "@/lib/useLetters";
import { useRuntime } from "@/lib/useRuntime";
import { isRunning, useSession } from "@/lib/useSession";
import { cn } from "@/lib/utils";
import { currentItem, type SessionOptions } from "@/machines/session";
import { useSettings } from "@/store/settings";

const WORDS = 5, GAP_MS = 2000;
const OPTIONS: Partial<SessionOptions> = { limitMs: null, successMs: GAP_MS, missMs: GAP_MS, retryMissed: false };
const RHYTHMS = [null, "slow", "medium", "fast"] as const;

export function SpellSession({ words = SPELL_WORDS, onDone }: { words?: string[]; onDone?: (word: string, letters: Spelled[]) => void }) {
  const { t } = useTranslation(), one = !!onDone, length = one ? 1 : WORDS;
  const video = useRef<HTMLVideoElement>(null), stage = useRef<HTMLDivElement>(null), blocked = useRef(false);
  const rt = useRuntime("letters", video, true);
  const { engine, seen } = useLettersEngine(rt);
  /** la palabra que eligió la persona abre todas las sesiones; las demás, y la primera si no eligió, son al azar */
  const [chosen, setChosen] = useState(one ? words[0] : undefined), [list, setList] = useState(() => sessionItems(words, length, chosen));
  const choose = (w: string) => { setChosen(w); setList(sessionItems(words, length, w)); };
  const [tempo, setTempo] = useState<Tempo | null>(null), [custom, setCustom] = useState("");
  const s = useSession({ ready: rt.state.status === "ready" && !!engine && !rt.muted, blocked, items: () => ({ items: list, options: { beats: !!tempo } }), options: OPTIONS });
  const { phase, send, actor, act, pause } = s, ctx = s.state.context;
  const box = useHandBox(true, video, rt, engine, { waiting: phase === "idle" || phase === "armed", pause: () => pause("box"), resume: () => send({ type: "RESUME" }) }), adjusting = !!box?.adjusting;
  blocked.current = adjusting;

  const clicks = useMemo(() => new Clicks(), []), sound = useSyncExternalStore(clicks.subscribe, () => clicks.state);
  useEffect(() => () => clicks.close(), [clicks]);
  const feed = useMemo(() => new SpellFeed(actor, () => act("hand"), clicks), [actor, act, clicks]), v = useSyncExternalStore(feed.subscribe, () => feed.view);
  feed.tempo = tempo;
  useEffect(() => feed.connect(), [feed]);
  useEffect(() => {
    if (!engine) return;
    feed.th = engine.th; let bar = 0;
    const off = engine.on((f) => { if (blocked.current) return; feed.push(f); if (feed.bar !== bar) setHold(stage.current, bar = feed.bar); });
    return () => { off(); setHold(stage.current, 0); };
  }, [engine, feed]);

  const trying = phase === "attempting", summary = phase === "summary", running = isRunning(phase), before = phase === "idle" || phase === "armed";
  useEffect(() => { if (trying) engine?.follow(ctx.attemptId); else engine?.attempt(-1); }, [engine, trying, ctx.attemptId]);
  const ticking = !!tempo && !before && !summary;
  useEffect(() => {
    if (!ticking) return;
    let id = requestAnimationFrame(function look() { feed.tick(); id = requestAnimationFrame(look); });
    return () => cancelAnimationFrame(id);
  }, [feed, ticking]);
  useEffect(() => { if (summary && !one) setList(sessionItems(words, length, chosen)); }, [summary]); // eslint-disable-line react-hooks/exhaustive-deps

  const help = useRef<HTMLDivElement>(null), helped = useRef(false), hand = useSettings((x) => x.dominantHand);
  useEffect(() => { if (trying) helped.current = onScreen(help.current); }, [trying, ctx.attemptId]);
  feed.onWord = (word, letters, whole) => {
    const avatar = helped.current || onScreen(help.current), now = Date.now();
    for (const x of letters) {
      const base = { letter: x.letter, mode: "spell", hand, avatar, at: new Date(now + x.k).toISOString() } as const;       // un ms aparte: conservan su orden
      if (!one) void saveTiming(x.ok ? { ...base, ok: true, latency_ms: x.timed && x.seconds !== null ? Math.round(x.seconds * 1000) : null } : { ...base, ok: false, latency_ms: null });
      if (engine && rt.runtime.current) void logHeld(engine, rt.runtime.current, word, x.k, { letra: letterIndex(x.letter), resultado: x.ok ? "aceptada" : x.d.resultado, parecida: x.d.parecida ?? null, t_s: x.seconds ?? undefined });
    }
    if (whole) onDone?.(word, letters);
  };

  const word = before || summary ? list[0] : currentItem(ctx) ?? list[0], states = v.word === word ? v.states : [], k = Math.max(0, v.letter), signed = states.filter((x) => x === "ok").length;
  const good = complete(v.words).length;
  /** el avatar deletrea la palabra hasta que se empieza; entonces se queda en la letra que toca. Es la misma secuencia: no se rehace con cada letra */
  const turn = useRef(0), seek = useMemo(() => (before || summary ? undefined : { i: k, n: ++turn.current }), [before || summary, word, k]); // eslint-disable-line react-hooks/exhaustive-deps
  const pulse = phase === "countdown" ? (tempo ? v.beat >= 0 && { beat: v.beat, count: ctx.count } : { beat: COUNT_IN - ctx.count, count: ctx.count }) : trying && tempo && { beat: v.beat, count: null };
  const own = custom.toUpperCase();
  /** cómo poner la mano en G, H, O y P; con metrónomo no, porque no da tiempo a leerla. Si la palabra tiene alguna, su sitio queda reservado y nada salta */
  const tips = running && !tempo && [...word].some(placed), tip = trying && placed(word[k]) ? word[k] : null;
  return (
    <PracticeLayout title={<h1 className="text-title">{t("practice.spell")}</h1>} gate={<RuntimeGate state={rt.state} retry={rt.retry} />}
      stage={
        <CameraStage video={video} stageRef={stage} box={box} seen={seen} tele={rt.tele} quiet={trying && !!tempo} pulse={pulse || null}
          state={spellStage({ phase, letter: word[k], ok: states[k] === "ok", release: v.release, last: ctx.index + 1 >= ctx.queue.length, signed: [signed, word.length] }, seen)}
          item={trying ? word[k] : summary && !one ? `${good}/${v.words.length}` : word} itemKey={trying ? `${ctx.index}-${k}` : undefined} bar={
            <SessionBar above rows progress={(!summary || one) && <SpellLetters word={word} states={states} current={trying ? k : -1} testId="spell-letters" />}
              last={!one && !summary && t("practice.spelling.of", { n: before ? 1 : ctx.index + 1, total: before ? length : ctx.asked })}>
              {phase === "paused" && <Button variant="ghost" className="ml-auto" disabled={adjusting} onClick={() => send({ type: "STOP" })} data-testid="end">{t("practice.session.end")}</Button>}
              {/* también en la cuenta y entre palabras, sin poder usarse: así la barra no cambia de forma */}
              {running && !tempo && <Button variant="ghost" className="ml-auto px-3.5" disabled={!trying} onClick={() => feed.skip()} data-testid="skip"><SkipForward aria-hidden className="h-5 w-5" /> <span className={word.length > 7 ? "sr-only" : undefined}>{t("practice.skip")}</span></Button>}
              <Button size="lg" className={cn("@max-md:px-5", phase !== "paused" && !(running && !tempo) && "ml-auto")} variant={running ? "outline" : "primary"} disabled={phase === "idle" || adjusting || !(running || ctx.ready)} onClick={() => act("button")} data-testid={running ? "pause" : "start"}>
                {running && <Pause aria-hidden className="h-5 w-5" />} {t(running ? "practice.bar.pause" : phase === "paused" ? "practice.bar.resume" : summary ? "practice.session.again" : "practice.start")}
              </Button>
            </SessionBar>} />
      }
      reference={!one && !summary && <div ref={help} data-testid="avatar-help"><LetterAvatar text={word} rate={tempo ? TEMPO[tempo] / 60 : 1} zoom seekClip={seek} /></div>}>
      {summary && !one && <SpellSummary words={v.words} />}
      {summary && one && <p role="status" className="text-heading tabular-nums" data-testid="session-score">{t("practice.spelling.letters", { n: signed, total: word.length })}</p>}
      {tips && <Notice data-testid="spell-tip" data-letter={tip ?? ""} className={cn("min-h-18", !tip && "invisible")}>{tip && <><strong>{tip}:</strong> {t(`practice.hint.${tip}`)}</>}</Notice>}
      {rt.muted && <Notice tone="coral">{t("practice.cameraMuted")}</Notice>}
      {phase === "paused" && ctx.pausedBy === "hidden" && <Notice>{t("practice.session.hidden")}</Notice>}
      <fieldset disabled={!(before || summary)} className="flex flex-wrap gap-x-6 gap-y-3">
        <label className="flex flex-col gap-1 text-sm font-medium">{t(one ? "practice.spelling.word" : "practice.spelling.first")}
          <select className="min-h-12 rounded-xl border border-field bg-white px-3 text-base" value={list[0]} onChange={(e) => choose(e.target.value)} data-testid="spell-first">
            {[...new Set([...words, list[0]])].map((w) => <option key={w}>{w}</option>)}
          </select>
          {!one && <span className="font-normal text-muted">{t("practice.spelling.firstHelp", { n: length })}</span>}
        </label>
        <form className="flex flex-col gap-1 text-sm font-medium" onSubmit={(e) => { e.preventDefault(); if (canSpell(own)) { choose(own); setCustom(""); } }}>
          <label htmlFor="spell-custom">{t("practice.spelling.own")}</label>
          <div className="flex gap-2">
            <input id="spell-custom" value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^a-zA-Z]/g, "").slice(0, 10))}
              className="min-h-12 w-36 rounded-xl border border-field bg-white px-3 text-base uppercase" data-testid="spell-custom" aria-describedby="spell-custom-help" />
            <Button type="submit" variant="outline" disabled={!canSpell(own)} data-testid="spell-use">{t("practice.spelling.use")}</Button>
          </div>
          <span id="spell-custom-help" className="font-normal text-muted">{t("practice.spelling.ownHelp")}</span>
        </form>
      </fieldset>
      <div className="space-y-2">
        <div className="flex flex-wrap items-end gap-3">
          <fieldset disabled={!(before || summary)} className="flex flex-col gap-1 text-sm font-medium">
            <legend className="mb-1">{t("practice.spelling.rhythm")}</legend>
            <div className="flex flex-wrap gap-2">
              {RHYTHMS.map((r) => (
                <label key={r ?? "free"} className={cn("flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-3 py-1", tempo === r ? `border-transparent ${CHOSEN}` : "border-field")}>
                  <input type="radio" name="rhythm" value={r ?? "free"} checked={tempo === r} onChange={() => setTempo(r)} />
                  {t(`practice.spelling.${r ?? "free"}`)}{r && <span className="tabular-nums" title={t("practice.spelling.perMinute", { n: TEMPO[r] })}>{TEMPO[r]}</span>}
                </label>
              ))}
            </div>
          </fieldset>
          {tempo && (
            <Button variant="outline" aria-pressed={sound !== "off"} className={cn("px-4", sound === "on" && `border-transparent ${CHOSEN}`)} onClick={() => (sound === "on" ? clicks.disable() : void clicks.enable())} data-testid="sound" data-sound={sound}>
              {sound === "on" ? <Volume2 aria-hidden className="h-5 w-5" /> : <VolumeX aria-hidden className="h-5 w-5" />} {t("practice.spelling.sound")}
            </Button>
          )}
        </div>
        <p className="text-sm text-muted">{tempo && `${t("practice.spelling.perMinute", { n: TEMPO[tempo] })}. `}{t(tempo ? "practice.spelling.beatHelp" : "practice.spelling.freeHelp")}</p>
        {tempo && sound === "blocked" && <Notice tone="coral" data-testid="sound-blocked">{t("practice.spelling.blocked")}</Notice>}
      </div>
      <p className="text-sm text-muted">{before && `${t("practice.session.howStart")} ${t("practice.session.howPause")} `}{t("practice.privacyShort")}</p>
    </PracticeLayout>
  );
}
