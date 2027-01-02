/** Una letra o palabra: el avatar, las tres respuestas y lo que ya se dijo de ella. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, CircleHelp, PenLine } from "lucide-react";
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { ReviewContext } from "@signseal/contracts";
import { type PlayerSeen, SignPlayer } from "@/components/SignPlayer";
import { Button, GROUP, segment } from "@/components/ui/button";
import { Badge, Notice } from "@/components/ui/card";
import { spellTiming } from "@/lib/clips";
import type { AlphaEntry } from "@/lib/clips";
import { wantsRealism } from "@/lib/aslModels";
import { ASL_ACTIVE, ASL_ARMS, type ClipLib, isStillLetter } from "@/lib/playerPoses";
import { useSettings } from "@/store/settings";
import { ApiError, type AvatarId, type Card, type Overview, type ReviewApi, savedPlace, savePlace, type Session, type Signers } from "./api";
import { CorrectionForm } from "./CorrectionForm";
import { Draft, type Fields, keptFor } from "./draft";
import { AVATAR_LABEL, keyOf, nameOf, STATE_LABEL, type Target } from "./queue";
import { type CardActions, ReviewCard } from "./ReviewCard";
import { avatarOf, context, glbSha, isServed, load, signerOf } from "./seen";

/** aquí se aprueba el avatar que mide el banco y cuya huella conoce la API: los activos, los mismos que enseña la app (D-I8-92) */
const ACTIVE = wantsRealism() ? ASL_ACTIVE : undefined;

export interface ItemHandle { correct: () => void; correction: () => void; notSure: () => void; other: () => void }
const SIGNERS = [["active", "App signers"], ["previous", "Previous signers"]] as const;
const NAME: Record<AvatarId, string> = { woman: "Woman", man: "Man" }, EMPTY = { part: null, hand: null, severity: null } as const;
interface Props { target: Target; session: Session; api: ReviewApi; overview: Overview; alpha: AlphaEntry[]; lib: ClipLib; pkg: string; onNext?: () => void; onPrevious?: () => void; onLocked: () => void; ref: React.Ref<ItemHandle> }

export function ItemReview({ target, session, api, overview, alpha, lib, pkg, onNext, onPrevious, onLocked, ref }: Props) {
  const qc = useQueryClient(), key = keyOf(target), served = overview.items.find((x) => keyOf(x) === key);
  const mirrored = useSettings((s) => s.dominantHand) === "left", setView = useSettings((s) => s.setAvatarView);
  const clip = useQuery({ queryKey: ["review", "clip", key], queryFn: () => load(target, { alpha, lib, pkg }), staleTime: Infinity, retry: false });
  const cards = useQuery({ queryKey: ["review", "cards", key], queryFn: () => api.of(target), retry: false });
  const [seen, setSeen] = useState<PlayerSeen | null>(null), [glb, setGlb] = useState<{ url: string; sha: string } | null>(null), [message, setMessage] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  // los de antes se pueden mirar y corregir, pero una aprobación es de los que enseña la app: las fichas ya guardadas no cambian (D-I8-89 y D-I8-92)
  const [signers, setSigners] = useState<Signers>(() => (ACTIVE && savedPlace().signers === "previous" ? "previous" : "active")), previous = signers === "previous", look = (s: Signers) => { if (s === signers) return; setSigners(s); setSeen(null); setMessage(""); savePlace({ signers: s }); };
  const correctionButton = useRef<HTMLButtonElement>(null), title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    setGlb(null); const url = seen?.glb; if (!url) return;
    let live = true; glbSha(url).then((sha) => { if (live) setGlb({ url, sha }); }).catch(() => { if (live) setError("The signer's file could not be checked. Reload the page."); });
    return () => { live = false; };
  }, [seen?.glb]);

  const refresh = useCallback(() => { void qc.invalidateQueries({ queryKey: ["review", "items"] }); void qc.invalidateQueries({ queryKey: ["review", "cards", key] }); }, [qc, key]);
  const failed = useCallback((e: unknown) => { if (e instanceof ApiError && e.status === 403 && /key/.test(e.message)) onLocked(); return e instanceof Error ? e.message : String(e); }, [onLocked]);

  // el estado de la seña se vuelve a pedir cada minuto: si cambió, sus fichas también
  const first = useRef(served), again = cards.refetch; useEffect(() => { if (first.current !== served) { first.current = served; void again(); } }, [served, again]);
  useEffect(() => { if (cards.error) failed(cards.error); }, [cards.error, failed]);

  // ---- lo que se está viendo
  const avatar = avatarOf(seen), ctx = (): ReviewContext | null => (seen && glb && clip.data && avatar ? context(seen, clip.data, glb.sha) : null), ready = !!(seen?.glb && glb && clip.data && avatar);
  const current = ready && isServed(context(seen, clip.data, glb!.sha, null), served, overview.avatars);
  const outdated = ready && !current && !!served && !previous, shown = seen?.glb ? signerOf(seen.glb) : null;
  const mine = cards.data ?? [], blocking = mine.filter((r) => r.verdict === "needs_correction" && r.status !== "resolved" && (r.context.avatar === avatar || r.context.avatar === null));

  // ---- la corrección abierta
  const [draft, setDraft] = useState<Draft | null>(null), saved = useRef(refresh); saved.current = refresh;
  const start = useCallback((fields: Fields, id: string | null = null) => { const d = new Draft(api, session.author, { kind: target.kind, id: target.id }, fields, id, () => saved.current()); setDraft(d); return d; }, [api, session.author, target.kind, target.id]);
  const restored = useRef(false);              // React repite los efectos en desarrollo: sin esto, el texto recuperado se guardaría dos veces
  useEffect(() => { if (restored.current) return; restored.current = true; const k = keptFor(session.author, target); if (k) { const d = start(k.fields, k.id); d.update({}); void d.flush(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!draft) return;
    const leave = () => void draft.flush();
    window.addEventListener("pagehide", leave); document.addEventListener("visibilitychange", leave);
    return () => { window.removeEventListener("pagehide", leave); document.removeEventListener("visibilitychange", leave); leave(); };
  }, [draft]);
  const close = () => { setDraft(null); refresh(); correctionButton.current?.focus(); };

  // ---- las tres respuestas
  const judge = async (verdict: "correct" | "not_sure") => {
    const c = ctx(); if (!c || busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      if (draft && !(await draft.flush()) && draft.valid) { setError("Save or discard your open correction first."); return; }
      if (verdict === "correct") {
        const now = await qc.fetchQuery({ queryKey: ["review", "items"], queryFn: api.items, staleTime: 0 });
        if (!isServed(c, now.items.find((x) => keyOf(x) === key), now.avatars)) return;      // el aviso ya sale arriba
      }
      const r: Card = await api.create({ item: { kind: target.kind, id: target.id }, verdict, text: "", ...EMPTY, fluent: verdict === "correct" ? session.fluent : null, context: c });
      setMessage(verdict === "correct" ? `Saved: correct with ${NAME[c.avatar!]}.` : `Saved: not sure, with ${NAME[c.avatar!]}.`);
      if (verdict === "not_sure") start({ verdict, text: "", ...EMPTY, fluent: null, context: r.context }, r.id); else setDraft(null);
      refresh();
    } catch (e) { setError(`Not saved. ${failed(e)}`); } finally { setBusy(false); }
  };
  const approved = !!avatar && served?.avatars[avatar] === "approved" && mine.some((r) => r.verdict === "correct" && r.current && r.context.avatar === avatar && (r.fluent || !session.fluent));
  const why = !ready ? "Wait until the signer has loaded." : outdated ? "" : previous ? "You can ask for corrections here. To approve, switch to the app signers." : !served ? "The review server does not know this sign." : blocking.length ? "A correction is still open, so it cannot be approved yet." : "";
  const canApprove = current && !blocking.length && !approved && !busy;
  const correct = () => { if (canApprove) void judge("correct"); };
  const correction = () => { const c = ctx(); if (!c) return; setMessage(""); setError(""); if (draft?.fields.verdict === "needs_correction") return; void draft?.flush(); start({ verdict: "needs_correction", text: "", ...EMPTY, fluent: null, context: c }); };
  const notSure = () => { if (ready && !busy && !previous) void judge("not_sure"); };
  const other = () => setView(avatar === "man" ? "woman" : "man");
  useImperativeHandle(ref, () => ({ correct, correction, notSure, other }));

  const on: CardActions = {
    act: async (r, action, text) => { try { await api.act(r.id, { action, text, context: action === "answer" ? null : ctx() }); setMessage(action === "resolve" ? "Fixed. Now judge the whole sign: is it correct?" : action === "reopen" ? "Reopened. It goes back to be corrected." : "Answer sent."); refresh(); if (action === "resolve") title.current?.focus(); return null; } catch (e) { refresh(); return failed(e); } },
    remove: async (r) => { try { if (draft?.id === r.id) setDraft(null); await api.remove(r.id); setMessage("Deleted."); refresh(); title.current?.focus(); return null; } catch (e) { return failed(e); } },
    edit: (r) => { void draft?.flush(); setMessage(""); start({ verdict: r.verdict, text: r.text, part: r.part, hand: r.hand, severity: r.severity, fluent: r.fluent, context: r.context }, r.id); },
  };
  // primero lo que espera a la persona; la ficha que se está editando sale en el formulario
  const order = useMemo(() => { const w = (r: Card) => (r.status === "question" || r.status === "ready_for_re_review" ? 0 : r.status && r.status !== "resolved" ? 1 : 2); return [...(cards.data ?? [])].sort((a, b) => w(a) - w(b) || (a.created_at < b.created_at ? 1 : -1)); }, [cards.data]);
  const waiting = order.filter((r) => r.status === "question" || r.status === "ready_for_re_review"), rest = order.filter((r) => !waiting.includes(r) && r.id !== draft?.id);
  const stale = !ready ? "Wait until the signer has loaded." : outdated ? "Reload the page first: the sign on screen is not the latest one." : previous ? "Switch to the app signers first." : null;
  const otherAvatar: AvatarId = avatar === "man" ? "woman" : "man", half = served && served.avatars[otherAvatar] !== "approved" && avatar && served.avatars[avatar] === "approved";
  const card = (r: Card) => <ReviewCard key={r.id} r={r} author={session.author} stale={stale} on={on} />;
  return (
    <section className="min-w-0 space-y-4" aria-labelledby="review-title" data-testid="review-item" data-item={key} data-ready={ready ? "1" : "0"} data-current={current ? "1" : "0"} data-state={served?.state}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="review-title" ref={title} tabIndex={-1} className="mr-auto text-title text-brand-900 outline-offset-4">{nameOf(target)}</h2>
        <Button variant="outline" onClick={onPrevious} disabled={!onPrevious} data-testid="previous-item"><ArrowLeft aria-hidden className="h-5 w-5" />Previous</Button>
        <Button variant="outline" onClick={onNext} disabled={!onNext} data-testid="next-item">Next<ArrowRight aria-hidden className="h-5 w-5" /></Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm" data-testid="item-state">
        <Badge tone={served?.state === "approved" ? "moss" : served?.state === "waiting_for_reviewer" || served?.state === "expired" ? "coral" : "teal"}>{STATE_LABEL[served?.state ?? "not_reviewed"]}</Badge>
        {served && (["woman", "man"] as const).map((a) => <span key={a} className="text-muted">{NAME[a]}: {AVATAR_LABEL[served.avatars[a]]}</span>)}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm" data-testid="review-signers">
        {ACTIVE && <div role="group" aria-label="Which signers to look at" className={GROUP}>{SIGNERS.map(([k, l]) => <button key={k} type="button" aria-pressed={signers === k} onClick={() => look(k)} className={segment(signers === k)} data-testid={`signers-${k}`}>{l}</button>)}</div>}
        <p role="status" data-testid="signer-shown" data-set={shown?.set}>{shown && avatar ? <>You are looking at <strong>{NAME[avatar]}, {shown.set}</strong> <span className="text-muted">({shown.file})</span></> : "Loading the signer…"}</p>
      </div>
      {outdated && <Notice role="alert" tone="amber" className="flex flex-wrap items-center gap-3" data-testid="outdated"><span className="flex-1">What you see is not the version being served now, so it cannot be approved. It may have changed since you opened this page.</span><Button variant="outline" onClick={() => location.reload()}>Reload</Button></Notice>}
      {waiting.length > 0 && <section aria-label="Waiting for you" className="space-y-3"><h3 className="text-heading">Waiting for you</h3>{waiting.map(card)}</section>}
      <div className="space-y-2" role="group" aria-label={`Is ${nameOf(target)} correct${avatar ? ` with ${NAME[avatar]}` : ""}?`}>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={correct} disabled={!canApprove} aria-describedby="verdict-why" data-testid="verdict-correct"><Check aria-hidden className="h-5 w-5" />{approved ? "Approved" : "Correct"}</Button>
          <Button variant="outline" ref={correctionButton} onClick={correction} disabled={!ready} aria-expanded={draft?.fields.verdict === "needs_correction"} data-testid="verdict-correction"><PenLine aria-hidden className="h-5 w-5" />Needs correction</Button>
          <Button variant="outline" onClick={notSure} disabled={!ready || busy || previous} data-testid="verdict-not-sure"><CircleHelp aria-hidden className="h-5 w-5" />Not sure</Button>
          <p id="verdict-why" className="text-sm text-muted" data-testid="verdict-why">{why || (avatar ? `Your answer is about ${NAME[avatar]}.` : "")}</p>
        </div>
        <p role="status" className="font-medium text-ok-700" data-testid="review-message">{message}</p>
        {error && <p role="alert" className="font-medium text-bad-700" data-testid="review-error">{error}</p>}
        {half && <Button variant="secondary" onClick={() => { setMessage(""); other(); title.current?.focus(); }} data-testid="check-other">Now check it with {NAME[otherAvatar]}</Button>}
      </div>
      {draft && <CorrectionForm draft={draft} now={ctx} onClose={close} onDiscard={() => { const d = draft; void d.discard().then(close).catch(() => {}); }} />}
      {clip.isError ? <Notice role="alert" tone="rose">This sign could not be loaded: {String(clip.error)}</Notice>
        : clip.data ? <SignPlayer key={signers} clips={clip.data.clips} mirrored={mirrored} quiet handZoom handOnly={target.kind === "letter"} rest={!isStillLetter(clip.data.clips[0])} transFrames={target.kind === "letter" ? spellTiming(1).trans : undefined} onSeen={setSeen} flags={false} signers={previous ? ASL_ARMS : ACTIVE} />
          : <p role="status">Loading the sign…</p>}
      {cards.isError && <Notice role="alert" tone="rose">The reviews of this sign could not be loaded. {String(cards.error.message)}</Notice>}
      {rest.length > 0 && <section aria-label="Reviews of this sign" className="space-y-3"><h3 className="text-heading">Reviews of this sign</h3>{rest.map(card)}</section>}
    </section>
  );
}
