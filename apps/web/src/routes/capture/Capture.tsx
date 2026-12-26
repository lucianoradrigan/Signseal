/**
 * /capture (no listada): sesión T3 con protocolo v1.1 y consentimiento bilingüe. Exige la clave de captura de la API.
 * Mismo extractor y pipeline que la práctica; solo se guardan landmarks (y vídeo con su casilla). Sesiones reanudables.
 */
import { useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { type CameraHandle, createVisionRuntime, type FramingIssue, keepAwake, openCamera } from "@signseal/vision";
import { CameraStage } from "@/components/CameraStage";
import { Button } from "@/components/ui/button";
import { Card, Notice, Progress } from "@/components/ui/card";
import { useSigns } from "@/lib/signs";
import { cn } from "@/lib/utils";
import { ConsentText } from "./Consent";
import { buildPlan, ciPlan, type Nivel, type PlanItem } from "./plan";
import { beep, ItemRecorder } from "./recorder";
import { type Consent, exportTar, type RecordedItem, sessionFiles, sessionJson, upload, UploadError } from "./session";

type Step = "key" | "consent" | "setup" | "loading" | "run" | "upload" | "done" | "error";
const PROGRESS = "signseal.capture.progress.v1";
interface Progress_ { pseudonym: string; consent: Consent; nivel: Nivel; seed: number; dominant: "left" | "right"; level: string | null;
  done: string[]; last_session_id: string | null; parte: number }
const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 24);
const GET_READY_S = 1.5;

export default function Capture() {
  const search = useSearch({ strict: false }) as { plan?: string };
  const [step, setStep] = useState<Step>("key");
  const [key, setKey] = useState(() => sessionStorage.getItem("signseal.capture.key") ?? "");
  const [keyErr, setKeyErr] = useState("");
  const saved = useMemo(() => { try { return JSON.parse(localStorage.getItem(PROGRESS) ?? "null") as Progress_ | null; } catch { return null; } }, []);
  const [consent, setConsent] = useState<Consent>({ landmarks: false, cara: false, video: false, publicar: false, edad_adulta: false, reposo_entre_items: false });
  const [lang, setLang] = useState<"en" | "es">("en");
  const [pseudonym, setPseudonym] = useState(saved?.pseudonym ?? "");
  const [dominant, setDominant] = useState<"left" | "right">(saved?.dominant ?? "right");
  const [level, setLevel] = useState<string>(saved?.level ?? "aprendiz");
  const [nivel, setNivel] = useState<Nivel>(saved?.nivel ?? "basico");
  const [resume, setResume] = useState<Progress_ | null>(null);
  const signs = useSigns().data;

  const checkKey = async () => {
    const r = await fetch("/api/v1/capture/check", { method: "POST", headers: { "X-Capture-Key": key } }).catch(() => null);
    if (r?.status === 204) { sessionStorage.setItem("signseal.capture.key", key); setKeyErr(""); setStep("consent"); }
    else setKeyErr(r ? "This capture key is not valid." : "The server is not reachable.");
  };
  const pseudoOk = /^[A-Za-z0-9_-]{3,64}$/.test(pseudonym);
  const consentOk = consent.landmarks && consent.edad_adulta;

  if (step === "key") return (
    <Wrap title="Research recording session">
      <Notice tone="amber">This page is for an invited research recording (T3). It is not part of practice.</Notice>
      <label className="block max-w-sm"><span className="mb-1 block font-medium">Capture key</span>
        <input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} className="min-h-12 w-full rounded-xl border border-black/15 px-3" /></label>
      {keyErr && <Notice role="alert" tone="rose">{keyErr}</Notice>}
      <Button onClick={checkKey} disabled={!key} data-testid="key-continue">Continue</Button>
    </Wrap>
  );

  if (step === "consent") return (
    <Wrap title="Consent / Consentimiento">
      <div role="group" aria-label="Language" className="flex gap-2">
        {(["en", "es"] as const).map((l) => <Button key={l} variant={lang === l ? "primary" : "outline"} aria-pressed={lang === l} onClick={() => setLang(l)}>{l === "en" ? "English" : "Español"}</Button>)}
      </div>
      <Card className="max-h-[50vh] overflow-y-auto" tabIndex={0} aria-label="Consent text"><ConsentText lang={lang} /></Card>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-lg font-semibold">{lang === "en" ? "Boxes" : "Casillas"}</legend>
        {([
          ["edad_adulta", "I am 18 or older. (required)", "Tengo 18 años o más. (obligatoria)"],
          ["landmarks", "I agree that my landmarks are stored to evaluate and improve the models. (required)", "Acepto que se guarden mis landmarks para evaluar y mejorar los modelos. (obligatoria)"],
          ["cara", "I agree that my face landmarks (lips, eyebrows) are stored too. (required for words, sentences and breaks)", "Acepto que se guarden también los puntos de la cara. (obligatoria para palabras, frases y pausa)"],
          ["video", "I agree that my video is stored (internal use only; never published). (optional)", "Acepto que se guarde mi vídeo (uso interno; nunca se publica). (opcional)"],
          ["reposo_entre_items", "I agree that the breaks between items are stored as \"not signing\" examples. (optional)", "Acepto que las pausas entre ítems se guarden como ejemplos de \"no señar\". (opcional)"],
          ["publicar", "I agree that my landmarks may be published in an open dataset (CC BY 4.0). (optional)", "Acepto que mis landmarks se publiquen en un conjunto abierto (CC BY 4.0). (opcional)"],
        ] as [keyof Consent, string, string][]).map(([k, en, es]) => (
          <label key={k} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl px-2 py-2 hover:bg-teal-100">
            <input type="checkbox" className="mt-1 h-5 w-5" checked={consent[k]} onChange={(e) => setConsent({ ...consent, [k]: e.target.checked })} data-testid={`consent-${k}`} />
            <span>{lang === "en" ? en : es}</span>
          </label>
        ))}
      </fieldset>
      {!consent.cara && consentOk && <Notice>Without face consent you will record letters and fingerspelling only (hands only).</Notice>}
      <Button disabled={!consentOk} onClick={() => setStep("setup")} data-testid="consent-continue">Continue</Button>
    </Wrap>
  );

  if (step === "setup") return (
    <Wrap title="About you">
      {saved && saved.done.length > 0 && !resume && (
        <Notice className="flex flex-wrap items-center gap-3">
          <span className="flex-1">You have an unfinished session as <strong>{saved.pseudonym}</strong> ({saved.done.length} items done).</span>
          <Button variant="outline" onClick={() => { setResume(saved); setPseudonym(saved.pseudonym); setDominant(saved.dominant); setNivel(saved.nivel); setLevel(saved.level ?? "aprendiz"); }}>Continue that session</Button>
        </Notice>
      )}
      <label className="block max-w-sm"><span className="mb-1 block font-medium">Pseudonym (not your name or e-mail)</span>
        <input value={pseudonym} onChange={(e) => setPseudonym(e.target.value.trim())} className="min-h-12 w-full rounded-xl border border-black/15 px-3" data-testid="pseudonym"
          aria-invalid={!!pseudonym && !pseudoOk} aria-describedby="pseudo-help" />
        <span id="pseudo-help" className="text-sm text-muted">3–64 letters, digits, "-" or "_".</span></label>
      <Radio legend="Dominant hand" value={dominant} set={setDominant} options={[["right", "Right"], ["left", "Left"]]} />
      <Radio legend="Signing level" value={level} set={setLevel} options={[["nativo", "Native"], ["fluido", "Fluent"], ["aprendiz", "Learner"]]} />
      <Radio legend="Session" value={nivel} set={setNivel} options={[["basico", "Basic (≈ 12 min, laptop)"],
        ...(level !== "aprendiz" ? [["completo", "Full (≈ 25 min, fluent signers)"] as [Nivel, string]] : []), ["celular", "Phone (≈ 8 min, upright)"]]} />
      <Button disabled={!pseudoOk} onClick={() => setStep("run")} data-testid="setup-continue">Start camera</Button>
    </Wrap>
  );

  return <Runner {...{ step, setStep, key_: key, consent: resume?.consent ?? consent, pseudonym, dominant, level, nivel, resume, ci: search.plan === "ci",
    signIdOf: (g: string) => signs?.find((s) => s.glosa.toLowerCase() === g.toLowerCase())?.sign_id }} />;
}

function Runner({ step, setStep, key_, consent, pseudonym, dominant, level, nivel, resume, ci, signIdOf }: {
  step: Step; setStep: (s: Step) => void; key_: string; consent: Consent; pseudonym: string; dominant: "left" | "right"; level: string;
  nivel: Nivel; resume: Progress_ | null; ci: boolean; signIdOf: (g: string) => string | undefined }) {
  const video = useRef<HTMLVideoElement>(null);
  const [seed] = useState(() => resume?.seed ?? Math.floor(Math.random() * 2 ** 31));
  const plan = useMemo(() => {
    const p = ci ? ciPlan(signIdOf) : buildPlan(nivel, consent.cara, seed, signIdOf);
    const done = new Set(resume?.done ?? []);
    return p.filter((x) => !done.has(x.item_id));
  }, [ci, nivel, consent.cara, seed, resume]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sessionId] = useState(newId);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<"idle" | "ready" | "rec" | "paused">("idle");
  const [framing, setFraming] = useState<FramingIssue | null>(null);
  const [msg, setMsg] = useState("");
  const [items, setItems] = useState<RecordedItem[]>([]);
  const [result, setResult] = useState<{ id: string; token_retiro: string } | null>(null);
  const [err, setErr] = useState("");
  const cam = useRef<CameraHandle | null>(null);
  const recs = useRef<Partial<Record<"hand" | "holistic", ItemRecorder>>>({});
  const models = useRef<Record<string, string>>({});
  const stopRef = useRef(false);

  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      try {
        setStep("loading");
        const c = await openCamera(video.current!, "hd", ac.signal);
        cam.current = c;
        await keepAwake(ac.signal);
        const need = new Set(plan.map((p) => p.extractor));
        for (const t of need) {
          if (ac.signal.aborted) return;
          const rt = await createVisionRuntime(t, undefined, ac.signal);
          if (ac.signal.aborted) { rt.close(); return; }
          const r = new ItemRecorder(rt, c, dominant, consent.cara);
          r.onFraming = setFraming;
          recs.current[t] = r;
          const e = rt.manifest.extractor;
          models.current = { tasks_vision: e.tasks_vision, holistic_task_sha256: e.holistic_task.sha256, hand_task_sha256: e.hand_task.sha256,
            package: rt.manifest.package, app_version: "0.1.0", delegate: "CPU" };
        }
        if (!ac.signal.aborted) setStep("run");
      } catch (e) { if (!ac.signal.aborted) { setErr(String(e)); setStep("error"); } }
    })();
    return () => { ac.abort(); for (const r of Object.values(recs.current)) r?.close(); recs.current = {}; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const active = plan[idx]?.extractor;
  useEffect(() => {
    for (const [t, r] of Object.entries(recs.current)) { if (t === active) r?.start(); else r?.stop(); }
  }, [active, step]);

  const saveProgress = (doneIds: string[], lastId: string | null, parte: number) => {
    const p: Progress_ = { pseudonym, consent, nivel, seed, dominant, level, done: [...(resume?.done ?? []), ...doneIds], last_session_id: lastId, parte };
    localStorage.setItem(PROGRESS, JSON.stringify(p));
  };

  const runFrom = async (start: number) => {
    stopRef.current = false;
    const out: RecordedItem[] = [...items];
    for (let i = start; i < plan.length; i++) {
      if (stopRef.current) { setPhase("paused"); return; }
      setIdx(i);
      const it: PlanItem = plan[i];
      const r = recs.current[it.extractor]!;
      for (const [t, x] of Object.entries(recs.current)) { if (t === it.extractor) x?.start(); else x?.stop(); }
      let attempt = 0, got;
      for (;;) {
        attempt++;
        setPhase("ready"); setMsg("Get ready");
        // R: el intervalo "get ready" como reposo natural (solo con su casilla y con Holistic)
        if (consent.reposo_entre_items && consent.cara && it.extractor === "holistic") {
          const rest = await r.record({ ...it, item_id: `R_${it.item_id}${attempt > 1 ? `_${attempt}` : ""}`, bloque: "R", task: "reposo",
            prompt: { text: "get ready" }, seconds: GET_READY_S, instruction: "Get ready", repeticion: 1 }, GET_READY_S, false, true);
          if (rest.frames.length > 1) out.push(rest);
        } else await new Promise((res) => setTimeout(res, GET_READY_S * 1000));
        setPhase("rec"); setMsg(it.instruction);
        got = await r.record({ ...it, repeticion: attempt }, it.seconds, consent.video);
        beep();
        const needsHand = it.task !== "reposo";
        if (!needsHand || got.handFrac >= 0.5 || attempt >= 3) break;
        setMsg("I couldn't see your hand well — let's repeat this one.");
        await new Promise((res) => setTimeout(res, 1200));
      }
      out.push(got);
      setItems([...out]);
    }
    setPhase("idle");
    setStep("upload");
  };

  const finishPart = async () => {
    const parte = (resume?.parte ?? 0) + 1;
    const sj = sessionJson({ session_id: sessionId, pseudonym, nivel, consent, dominant, level, continuacion_de: resume?.last_session_id ?? null, parte, seed,
      camera: { width: cam.current?.width ?? 0, height: cam.current?.height ?? 0, fps: cam.current?.fps ?? 30 }, models: models.current, items });
    const files = sessionFiles(items);
    setStep("upload"); setErr(""); setMsg("Uploading…");
    try {
      const r = await upload(sj, files, key_, (n) => setMsg(n > 1 ? `Uploading… (attempt ${n})` : "Uploading…"));
      const doneIds = items.filter((i) => !i.reposo).map((i) => i.plan.item_id);
      if (doneIds.length < plan.length) saveProgress(doneIds, sessionId, parte); else localStorage.removeItem(PROGRESS);
      setResult(r); setStep("done");
    } catch (e) {
      setErr(e instanceof UploadError ? `The server rejected the session: ${e.message}` : "The upload failed. You can export the session as a file instead.");
    }
  };
  const exportFile = async () => {
    const sj = sessionJson({ session_id: sessionId, pseudonym, nivel, consent, dominant, level, continuacion_de: resume?.last_session_id ?? null,
      parte: (resume?.parte ?? 0) + 1, seed, camera: { width: cam.current?.width ?? 0, height: cam.current?.height ?? 0, fps: cam.current?.fps ?? 30 }, models: models.current, items });
    const blob = await exportTar(sj, sessionFiles(items));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `${sessionId}.tar`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  const it = plan[idx];
  return (
    <Wrap title="Research recording session">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <CameraStage video={video} framing={framing} needs={it?.extractor === "hand" ? "hand" : "full"} />
        <section className="space-y-4" aria-live="polite">
          {step === "loading" && <p>Loading the hand tracker…</p>}
          {step === "error" && <Notice role="alert" tone="rose">Something went wrong: {err}</Notice>}
          {step === "run" && it && (
            <>
              <p className="text-sm text-muted">Item {idx + 1} of {plan.length} · block {it.bloque}</p>
              <Progress value={idx / plan.length} label="Session progress" />
              <p className={cn("rounded-2xl px-5 py-4 text-2xl font-semibold", phase === "rec" ? "bg-teal-900 text-paper" : "bg-teal-100")} data-testid="capture-prompt">
                {phase === "idle" || phase === "paused" ? it.instruction : msg}
              </p>
              {(phase === "idle" || phase === "paused") && (
                <div className="flex flex-wrap gap-3">
                  <Button size="lg" onClick={() => void runFrom(idx + (phase === "paused" && items.some((x) => x.plan.item_id === it.item_id) ? 1 : 0))} data-testid="capture-start">
                    {phase === "paused" ? "Resume" : "Start"}</Button>
                  {items.length > 0 && <Button variant="outline" onClick={() => void finishPart()}>Stop for today and upload</Button>}
                </div>
              )}
              {(phase === "ready" || phase === "rec") && <Button variant="outline" onClick={() => { stopRef.current = true; }}>Pause after this item</Button>}
            </>
          )}
          {step === "upload" && (
            <Card className="space-y-3">
              <p>{items.length} items recorded. Nothing has left this device yet.</p>
              {err ? <Notice role="alert" tone="rose">{err}</Notice> : <p>{msg}</p>}
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => void finishPart()} data-testid="capture-upload">Upload</Button>
                <Button variant="outline" onClick={() => void exportFile()}>Export as file</Button>
              </div>
            </Card>
          )}
          {step === "done" && result && (
            <Card className="space-y-3" data-testid="capture-done">
              <h2 className="text-2xl font-semibold">Thank you!</h2>
              <p>Your withdrawal code is shown <strong>only once</strong>. Keep it: it is the only way to delete your contribution.</p>
              <p className="break-all rounded-xl bg-teal-100 px-4 py-3 font-mono" data-testid="token">{result.token_retiro}</p>
              <p className="text-sm text-muted">Contribution id: <span className="font-mono" data-testid="contribution-id">{result.id}</span></p>
              <Button variant="outline" onClick={() => void navigator.clipboard?.writeText(`${result.id} ${result.token_retiro}`)}>Copy id and code</Button>
            </Card>
          )}
        </section>
      </div>
    </Wrap>
  );
}

function Wrap({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="max-w-5xl space-y-5"><h1 className="text-3xl font-semibold">{title}</h1>{children}</div>;
}
function Radio<T extends string>({ legend, value, set, options }: { legend: string; value: T; set: (v: T) => void; options: [T, string][] }) {
  return (
    <fieldset><legend className="mb-2 font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">{options.map(([v, l]) => (
        <label key={v} className={cn("flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border-2 px-4", value === v ? "border-teal-900 bg-teal-100" : "border-black/10")}>
          <input type="radio" className="sr-only" checked={value === v} onChange={() => set(v)} />{l}</label>))}</div>
    </fieldset>
  );
}
