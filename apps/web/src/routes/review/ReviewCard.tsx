/** Una ficha ya escrita: qué dijo la persona, qué contestó quien corrige, y los pasos que le tocan a la persona. */
import { useState } from "react";
import type { ReviewAction, ReviewEvent } from "@signseal/contracts";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import type { Card as Review } from "./api";
import { describe, HAND, PART } from "./CorrectionForm";
import { clean, LIMIT } from "./draft";
import { BOX } from "./Gate";

const STATUS = { open: ["Open", "amber"], question: ["Question for you", "coral"], in_progress: ["Being worked on", "teal"], ready_for_re_review: ["Ready for you to look again", "coral"], resolved: ["Fixed", "moss"], reopened: ["Reopened", "amber"] } as const;
const VERDICT = { correct: "Correct", needs_correction: "Needs correction", not_sure: "Not sure" } as const;
const DID = { created: "wrote this", edited: "edited it", answer: "answered", resolve: "said it is fixed", reopen: "reopened it", ask: "asked", start: "started, and understood it like this", ready: "made a change" } as const;
const day = (s: string) => new Date(s).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" }), short = (h: string | null) => h?.slice(0, 12) ?? "not known";
const Said = ({ children }: { children: string }) => <p className="whitespace-pre-wrap break-words border-l-4 border-brand-200 pl-3">{children}</p>;

/** los archivos de antes y de ahora: dicen si de verdad cambió algo */
function Change({ e }: { e: ReviewEvent }) {
  if (!e.change) return null;
  const { before: b, after: a } = e.change, rows = ([["Movement", b.clip_sha256, a.clip_sha256], ["Playback", b.playback_sha256, a.playback_sha256], ["Woman", b.woman_glb_sha256, a.woman_glb_sha256], ["Man", b.man_glb_sha256, a.man_glb_sha256]] as const).filter(([, x, y]) => x || y);
  return (
    <details className="text-sm"><summary className="min-h-11 cursor-pointer py-2 font-medium text-brand-900">Files before and after</summary><table className="text-left text-sm"><caption className="sr-only">Files before and after the change</caption>
      <thead><tr><th scope="col" className="pr-4 font-medium">File</th><th scope="col" className="pr-4 font-medium">Before</th><th scope="col" className="font-medium">After</th></tr></thead>
      <tbody>{rows.map(([n, x, y]) => <tr key={n}><th scope="row" className="pr-4 font-normal">{n}</th><td className="pr-4">{short(x)}</td><td>{x === y ? "the same" : short(y)}</td></tr>)}</tbody>
    </table></details>
  );
}

export interface CardActions { act: (r: Review, action: ReviewAction["action"], text: string) => Promise<string | null>; edit: (r: Review) => void; remove: (r: Review) => Promise<string | null> }
export function ReviewCard({ r, author, stale, on }: { r: Review; author: string; /** por qué no se puede dar por arreglada ahora, o null */ stale: string | null; on: CardActions }) {
  const slot = `signseal.review.reply ${r.id}`;
  const [reply, setReply_] = useState(() => sessionStorage.getItem(slot) ?? ""), [open, setOpen] = useState(!!reply), [asked, setAsked] = useState(false), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const setReply = (x: string) => { const t = clean(x); setReply_(t); if (t) sessionStorage.setItem(slot, t); else sessionStorage.removeItem(slot); };
  const last = r.history[r.history.length - 1], ready = r.status === "ready_for_re_review", question = r.status === "question", mine = r.author === author;
  const editable = mine && (r.status === null || r.status === "open" || r.status === "question" || r.status === "reopened");
  const run = async (f: () => Promise<string | null>) => { setBusy(true); setError(""); const e = await f(); setBusy(false); if (e) setError(e); return !e; };
  const send = async (action: "answer" | "reopen") => {
    if (!/\S/.test(reply)) { setError(action === "answer" ? "Write an answer first." : "Write what is still wrong."); return; }
    if (await run(() => on.act(r, action, reply))) { setReply(""); setOpen(false); }
  };
  const [label, tone] = r.status ? STATUS[r.status] : [VERDICT[r.verdict], r.verdict === "correct" ? "moss" : "teal"] as const;
  const box = (action: "answer" | "reopen", title: string, button: string) => (
    <div className="space-y-2">
      <label className="block font-medium">{title}<textarea value={reply} rows={2} maxLength={LIMIT} onChange={(e) => setReply(e.target.value)} className={`${BOX} mt-1 py-2 font-normal`} data-testid={`${action}-text`} autoFocus={action === "reopen"} /></label>
      <Button onClick={() => void send(action)} disabled={busy} data-testid={`${action}-send`}>{button}</Button>
      {action === "reopen" && <Button variant="ghost" onClick={() => { setOpen(false); setError(""); }}>Cancel</Button>}
    </div>
  );
  return (
    <Card className="space-y-3" role="article" aria-label={`${VERDICT[r.verdict]}, ${label}, by ${r.author}`} data-testid="review-card" data-status={r.status ?? r.verdict} data-id={r.id}>
      <div className="flex flex-wrap items-center gap-2"><Badge tone={tone}>{label}</Badge><p className="text-sm text-muted">{mine ? "You" : r.author} · {day(r.created_at)} · {describe(r.context)}</p></div>
      {r.text && <Said>{r.text}</Said>}
      {(r.part || r.hand || r.severity) && <p className="text-sm text-muted">{[r.part && PART[r.part], r.hand && HAND[r.hand], r.severity && `${r.severity} seriousness`].filter(Boolean).join(" · ")}</p>}
      {r.verdict === "correct" && !r.current && <p className="text-sm font-medium text-retry-ink" data-testid="review-expired">This sign changed after it was approved, so this approval no longer counts. Please look at it again.</p>}
      {(question || ready || r.status === "in_progress") && last.text && <div className="space-y-1 rounded-xl bg-surface p-3" data-testid="maker-says"><p className="text-sm font-medium">{question ? "Question about your correction" : ready ? "What was changed" : "How it was understood"}</p><Said>{last.text}</Said>{ready && <Change e={last} />}</div>}
      {question && box("answer", "Your answer", "Send answer")}
      {ready && !open && <div className="space-y-2">
        <p className="text-sm">Watch the sign again. Is this correction fixed?</p>
        <div className="flex flex-wrap gap-2"><Button disabled={busy || !!stale} onClick={() => void run(() => on.act(r, "resolve", ""))} data-testid="resolve">Yes, it is fixed</Button><Button variant="outline" onClick={() => setOpen(true)} data-testid="reopen">No, still wrong</Button></div>
        {stale && <p className="text-sm text-muted">{stale}</p>}
      </div>}
      {(ready || r.status === "resolved") && open && box("reopen", "What is still wrong?", "Reopen")}
      {error && <p role="alert" className="font-medium text-bad-700">{error}</p>}
      {(r.status === "resolved" || mine) && <div className="flex flex-wrap items-center gap-2">
        {r.status === "resolved" && !open && <Button variant="ghost" className="min-h-11 px-3 text-sm" onClick={() => setOpen(true)} data-testid="reopen">Reopen</Button>}
        {editable && r.verdict !== "correct" && <Button variant="ghost" className="min-h-11 px-3 text-sm" onClick={() => on.edit(r)} data-testid="review-edit">Edit</Button>}
        {mine && !asked && <Button variant="ghost" className="min-h-11 px-3 text-sm" onClick={() => setAsked(true)} data-testid="review-delete">{r.verdict === "correct" ? "Undo this approval" : "Delete"}</Button>}
        {asked && <span role="group" aria-label="Delete this review?" className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium">Delete it for good?</span><Button variant="danger" autoFocus className="min-h-11 px-3 text-sm" disabled={busy} onClick={() => void run(() => on.remove(r))} data-testid="review-delete-yes">Delete</Button><Button variant="ghost" className="min-h-11 px-3 text-sm" onClick={() => setAsked(false)}>Keep it</Button></span>}
      </div>}
      {r.history.length > 1 && <details className="text-sm"><summary className="min-h-11 cursor-pointer py-2 font-medium text-brand-900">History ({r.history.length} steps)</summary>
        <ol className="mt-2 space-y-3">{r.history.map((e, i) => (
          <li key={i} className="space-y-1"><p className="text-muted">{day(e.at)} · {e.by === "maker" ? "The person correcting" : e.author === author ? "You" : e.author ?? "Reviewer"} {DID[e.action]}</p>
            {e.text && <Said>{e.text}</Said>}{e.before?.text && <><p className="text-muted">Before, it said:</p><Said>{e.before.text}</Said></>}<Change e={e} /></li>
        ))}</ol></details>}
    </Card>
  );
}
