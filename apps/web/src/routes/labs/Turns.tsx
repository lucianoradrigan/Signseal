/**
 * Labs: turnos libres (beta, NC). Apertura explícita (botón o Espacio), unico_v4 + ctc_deletreo_v5, rest_gate,
 * free_turn_decision_v6; el deletreo se muestra SIN AJUSTAR y AJUSTADO por el diccionario, y se confirma (SPEC §8).
 * Solo portátil (D3); descarga diferida (D2); compuerta de cara (D1).
 */
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CtcDictionary } from "@signseal/asl-core";
import { TurnsEngine, type TurnFrame, type TurnResult } from "@signseal/vision";
import { CameraStage } from "@/components/CameraStage";
import { NcBadge } from "@/components/NcBadge";
import { ReportProblem } from "@/components/ReportProblem";
import { logTurn } from "@/lib/logBuilders";
import { RuntimeGate } from "@/components/RuntimeGate";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { useCatalog } from "@/lib/catalog";
import { isPhoneLike, isPortraitCamera, meteredConnection } from "@/lib/device";
import { useSigns } from "@/lib/signs";
import { useRuntime } from "@/lib/useRuntime";
import { MB } from "@/lib/utils";
import { useSettings } from "@/store/settings";

export default function Turns({ onTurn }: { onTurn?: (tipo: string) => void } = {}) {
  const { t } = useTranslation();
  const { data: cat } = useCatalog();
  const phone = useMemo(() => isPhoneLike(), []);
  const head = <div className="flex flex-wrap items-center gap-3"><h1 className="text-3xl font-semibold">{t("labs.title")}</h1><NcBadge /></div>;
  if (cat && !cat.ncEnabled) return <div className="space-y-4">{head}<Notice>{t("nc.disabled")}</Notice></div>;
  if (phone) return <div className="space-y-4">{head}<LaptopOnly /></div>;
  if (!cat) return head;
  return <TurnsInner head={head} onTurn={onTurn} />;
}

function LaptopOnly() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4" data-testid="laptop-only">
      <Notice tone="amber">{t("practice.portrait")}</Notice>
      <Link to="/practice/letters" className={buttonVariants()}>{t("practice.tryLetters")}</Link>
    </div>
  );
}

function useDictionary(enabled: boolean) {
  return useQuery({ queryKey: ["api", "fs-dictionary"], enabled, retry: false, staleTime: Infinity,
    queryFn: async () => {
      const r = await fetch("/api/v1/fingerspelling/dictionary");
      if (!r.ok) throw new Error(String(r.status));
      return new CtcDictionary(((await r.json()) as { palabras: string[] }).palabras);
    } });
}

function TurnsInner({ head, onTurn }: { head: React.ReactNode; onTurn?: (tipo: string) => void }) {
  const { t } = useTranslation();
  const { data: cat } = useCatalog();
  const dominant = useSettings((s) => s.dominantHand);
  const signs = useSigns().data;
  const [accepted, setAccepted] = useState(false);
  const go = (cat?.modes.turns.cached ?? false) || accepted;
  const video = useRef<HTMLVideoElement>(null);
  const rt = useRuntime("turns", video, go);
  const dict = useDictionary(go);
  const [engine, setEngine] = useState<TurnsEngine | null>(null);
  const [frame, setFrame] = useState<TurnFrame | null>(null);
  const [result, setResult] = useState<TurnResult | null>(null);
  const [answer, setAnswer] = useState<"yes" | "no" | null>(null);
  const [portrait, setPortrait] = useState(false);
  const [logId, setLogId] = useState<string | null>(null);
  const [history, setHistory] = useState<{ text: string; kind: string; answer: "yes" | "no" | null }[]>([]);
  const size = cat?.modes.turns.size;
  const glossRef = useRef<(id: string) => string>((id) => id);
  const onTurnRef = useRef(onTurn); onTurnRef.current = onTurn;

  useEffect(() => { if (rt.state.status === "ready") setPortrait(isPortraitCamera(rt.camera.current?.track)); }, [rt.state.status, rt.camera]);
  useEffect(() => {
    if (rt.state.status !== "ready" || !rt.runtime.current || !rt.camera.current || dict.isPending) return;
    const e = new TurnsEngine(rt.runtime.current, rt.camera.current, { dominant, dict: dict.data ?? null });
    let last = 0;
    const offF = e.onFrame((f) => { const now = performance.now(); if (now - last > 120 || f.open !== e.isOpen) { last = now; setFrame(f); } });
    const offR = e.onResult((r) => {
      setResult(r); setFrame((f) => f && { ...f, open: false }); setLogId(null);
      const dd = r.decision;
      onTurnRef.current?.(dd.tipo);
      setHistory((h) => [...h.slice(-49), { text: dd.tipo === "palabra" ? glossRef.current(dd.contenido!) : dd.tipo === "deletreo" ? `${r.raw}${r.adjusted && r.adjusted !== r.raw ? ` → ${r.adjusted}?` : ""}` : "—",
        kind: dd.tipo === "palabra" ? "word" : dd.tipo === "deletreo" ? "fingerspelling" : "not understood", answer: null }]);
      if (rt.runtime.current) void logTurn(e, rt.runtime.current, r).then(setLogId);
    });
    e.start(); setEngine(e);
    return () => { offF(); offR(); e.close(); setEngine(null); };
  }, [rt.state.status, rt.runtime, rt.camera, dominant, dict.isPending, dict.data]);

  const open = !!frame?.open;
  const toggle = () => {
    if (!engine) return;
    if (engine.isOpen) engine.closeTurn();
    else { setResult(null); setAnswer(null); engine.openTurn(); setFrame((f) => (f ? { ...f, frames: 0, open: true } : f)); }
  };
  useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      if (ev.code !== "Space" || !engine || (ev.target as HTMLElement)?.closest("button, input, textarea, select, a")) return;
      ev.preventDefault(); toggle();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const gloss = (id: string) => signs?.find((s) => s.sign_id === id)?.glosa ?? id;
  glossRef.current = gloss;
  const answerTurn = (a: "yes" | "no") => { setAnswer(a); setHistory((h) => h.map((x, i) => (i === h.length - 1 ? { ...x, answer: a } : x))); };
  const d = result?.decision;
  if (portrait) return <div className="space-y-4">{head}<LaptopOnly /></div>;
  return (
    <div className="space-y-6">
      {head}
      <p className="max-w-prose">{t("labs.lead")}</p>
      <Notice tone="amber">{t("labs.limits")}</Notice>
      {!go && size && (
        <Notice tone={meteredConnection() ? "amber" : "teal"} className="space-y-3" data-testid="turns-download">
          <p>{meteredConnection() ? t("labs.downloadCellular", { mb: MB(size.br) }) : t("labs.download", { mb: MB(size.br) })}</p>
          <Button onClick={() => setAccepted(true)}>{t("practice.download")}</Button>
        </Notice>
      )}
      <RuntimeGate state={rt.state} retry={rt.retry} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <CameraStage video={video} framing={go ? frame?.framing ?? null : null} needs="full" tele={rt.tele} />
        <section className="space-y-4" aria-live="polite">
          {go && (
            <>
              <p className="text-muted">{t("labs.turnHelp")}</p>
              <Button size="lg" disabled={!engine} onClick={toggle} aria-pressed={open} data-testid="turn-toggle"
                variant={open ? "outline" : "primary"}>{open ? t("labs.close") : t("labs.open")}</Button>
              {open && <Notice data-testid="turn-open">{t("labs.signing")}</Notice>}
            </>
          )}
          {d && !open && (
            <Card className="space-y-3" data-testid="turn-result" data-tipo={d.tipo} data-motivo={d.motivo}>
              {d.tipo === "palabra" && (
                <>
                  <p className="text-sm text-muted">{t("labs.word")}</p>
                  <p className="font-display text-4xl font-semibold text-teal-900">{gloss(d.contenido!)}</p>
                </>
              )}
              {d.tipo === "deletreo" && (
                <>
                  <p className="text-sm text-muted">{t("labs.spelled")}</p>
                  <dl className="space-y-2">
                    <div><dt className="text-sm text-muted">{t("labs.raw")} <span className="sr-only">— {t("labs.rawHelp")}</span></dt>
                      <dd className="font-mono text-3xl" data-testid="ctc-raw">{result!.raw}</dd></div>
                    {result!.adjusted && result!.adjusted !== result!.raw && (
                      <div><dt className="text-sm text-muted">{t("labs.adjusted")}? <span className="sr-only">— {t("labs.adjustedHelp")}</span></dt>
                        <dd className="font-mono text-3xl text-teal-900" data-testid="ctc-adjusted">{result!.adjusted}</dd></div>
                    )}
                  </dl>
                  {answer === null ? (
                    <div className="flex gap-3">
                      <Button onClick={() => answerTurn("yes")} data-testid="confirm-yes">{t("labs.confirm")}</Button>
                      <Button variant="outline" onClick={() => answerTurn("no")}>{t("labs.reject")}</Button>
                    </div>
                  ) : (
                    <p className="font-semibold">{answer === "yes" ? t("labs.confirmed", { text: result!.adjusted ?? result!.raw }) : t("labs.rejected")}</p>
                  )}
                </>
              )}
              {d.tipo === "no_entendido" && (
                <p className="text-xl font-semibold">{
                  d.motivo === "palabra_baja" ? t("labs.lowWord") : d.motivo === "deletreo_bajo" ? t("labs.lowSpelling")
                    : d.motivo === "sin_senal" ? t("labs.noSign") : d.motivo /* compuerta de cara: "Keep your face in view" */}</p>
              )}
              <ReportProblem key={logId ?? "none"} attemptId={logId} />
            </Card>
          )}
          {history.length > 0 && (
            <Card className="space-y-2" data-testid="turn-history">
              <h2 className="text-lg font-semibold">This session</h2>
              <ol className="space-y-1" reversed>
                {[...history].reverse().map((h, i) => (
                  <li key={history.length - i} className="flex items-baseline justify-between gap-3 border-t border-black/5 pt-1">
                    <span className="font-mono">{h.text}</span>
                    <span className="text-sm text-muted">{h.kind}{h.answer ? ` · ${h.answer === "yes" ? "confirmed" : "rejected"}` : ""}</span>
                  </li>
                ))}
              </ol>
              <p className="text-xs text-muted">Kept only while this page is open.</p>
            </Card>
          )}
          <p className="text-sm text-muted">{t("practice.privacyShort")}</p>
        </section>
      </div>
    </div>
  );
}
